from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone, timedelta
import math
import os
import threading
import time
import urllib.request
import urllib.parse
import json
from typing import Optional, List, Dict, Tuple
from fastapi import APIRouter, Query, Header, Depends
from sqlalchemy.orm import Session
from server.app.core.database import get_db, SessionLocal
from server.app.core.config import settings
from server.app.core.maharashtra_districts import (
    MAHARASHTRA_DISTRICTS,
    resolve_district_key,
    get_district_meta,
    list_all_districts,
)
from server.app.core.maharashtra_locations import (
    list_talukas_for_district,
    list_villages_for_taluka,
    geocode_maharashtra_place,
    reverse_geocode_maharashtra_gps,
)
from server.app.models.mandi import MandiPriceCache, MandiPriceHistory
from server.app.schemas.weather_mandi import (
    WeatherResponse,
    WeatherCurrent,
    DayForecast,
    HourlyForecastItem,
    AgroWeatherAlerts,
    MandiResponse,
    MandiCommodity,
    MandiHistoryPoint,
)

router = APIRouter(prefix="/weather-mandi", tags=["Weather & Mandi Advisory"])

# Bounded in-memory caches (short 3m TTL for live weather, 5m TTL for live mandi rates)
_WEATHER_CACHE: Dict[str, Dict] = {}
_MANDI_CACHE: Dict[str, Dict] = {}
_GEOCODE_CACHE: Dict[str, Tuple[float, str]] = {}
_TALUKA_GEO_CACHE: Dict[str, Tuple[float, float, str]] = {}
WEATHER_CACHE_TTL_SECONDS = 180
CACHE_TTL_SECONDS = 300
_MAX_CACHE_ENTRIES = 128


def _bounded_cache_set(cache: Dict, key: str, value: object, max_entries: int = _MAX_CACHE_ENTRIES) -> None:
    """Insert into cache while keeping size bounded to prevent unbounded memory growth."""
    if key in cache:
        del cache[key]
    while len(cache) >= max_entries:
        cache.pop(next(iter(cache)))
    cache[key] = value


def _resolve_lang(accept_language: Optional[str] = None, lang: Optional[str] = None) -> str:
    if lang in ("mr", "hi", "en"):
        return lang
    if accept_language:
        al = accept_language.lower().strip()
        if al.startswith("mr"):
            return "mr"
        if al.startswith("hi"):
            return "hi"
        if al.startswith("en"):
            return "en"
    return "en"


CROP_NAMES: Dict[str, Dict[str, str]] = {
    "Tomato": {"mr": "टोमॅटो", "hi": "टमाटर", "en": "Tomato"},
    "Grapes": {"mr": "द्राक्ष", "hi": "अंगूर", "en": "Grapes"},
    "Onion": {"mr": "कांदा", "hi": "प्याज", "en": "Onion"},
    "Maize": {"mr": "मका", "hi": "मक्का", "en": "Maize"},
    "Sugarcane": {"mr": "ऊस", "hi": "गन्ना", "en": "Sugarcane"},
    "Pomegranate": {"mr": "डाळिंब", "hi": "अनार", "en": "Pomegranate"},
    "Potato": {"mr": "बटाटा", "hi": "आलू", "en": "Potato"},
    "Soybean": {"mr": "सोयाबीन", "hi": "सोयाबीन", "en": "Soybean"},
    "Soyabean": {"mr": "सोयाबीन", "hi": "सोयाबीन", "en": "Soybean"},
    "Turmeric": {"mr": "हळद", "hi": "हल्दी", "en": "Turmeric"},
    "Chickpea": {"mr": "हरभरा", "hi": "चना", "en": "Chickpea"},
    "Bengal Gram(Gram)(Whole)": {"mr": "हरभरा", "hi": "चना", "en": "Bengal Gram (Chickpea)"},
    "Arhar (Tur/Red Gram)(Whole)": {"mr": "तूर", "hi": "अरहर (तूर)", "en": "Pigeonpea (Tur)"},
    "Green Gram (Moong)(Whole)": {"mr": "मूग", "hi": "मूंग", "en": "Green Gram (Moong)"},
    "Black Gram (Urd Beans)(Whole)": {"mr": "उडीद", "hi": "उड़द", "en": "Black Gram (Urad)"},
    "Orange": {"mr": "संत्रा", "hi": "संतरा", "en": "Orange"},
    "Cotton": {"mr": "कापूस", "hi": "कपास", "en": "Cotton"},
    "Wheat": {"mr": "गहू", "hi": "गेहूं", "en": "Wheat"},
    "Paddy(Dhan)(Common)": {"mr": "भात (धान)", "hi": "धान", "en": "Rice (Paddy)"},
    "Rice": {"mr": "तांदूळ", "hi": "चावल", "en": "Rice"},
    "Jowar(Sorghum)": {"mr": "ज्वारी", "hi": "ज्वार", "en": "Jowar (Sorghum)"},
    "Bajra(Pearl Millet/Cumbu)": {"mr": "बाजरी", "hi": "बाजरा", "en": "Bajra (Pearl Millet)"},
    "Groundnut": {"mr": "भुईमूग", "hi": "मूंगफली", "en": "Groundnut"},
    "Banana": {"mr": "केळी", "hi": "केला", "en": "Banana"},
    "Green Chilli": {"mr": "हिरवी मिरची", "hi": "हरी मिर्च", "en": "Green Chilli"},
    "Dry Chillies": {"mr": "सुक्या मिरच्या", "hi": "सूखी मिर्च", "en": "Dry Chillies"},
    "Garlic": {"mr": "लसूण", "hi": "लहसुन", "en": "Garlic"},
    "Ginger(Green)": {"mr": "आले", "hi": "अदरक", "en": "Ginger"},
    "Cabbage": {"mr": "कोबी", "hi": "पत्ता गोभी", "en": "Cabbage"},
    "Cauliflower": {"mr": "फ्लॉवर", "hi": "फूलगोभी", "en": "Cauliflower"},
    "Brinjal": {"mr": "वांगी", "hi": "बैंगन", "en": "Brinjal"},
    "Bhindi(Ladies Finger)": {"mr": "भेंडी", "hi": "भिंडी", "en": "Okra (Bhindi)"},
    "Lemon": {"mr": "लिंबू", "hi": "नींबू", "en": "Lemon"},
    "Lime": {"mr": "लिंबू", "hi": "नींबू", "en": "Lime"},
    "Mango": {"mr": "आंबा", "hi": "आम", "en": "Mango"},
    "Mousambi(Sweet Lime)": {"mr": "मोसंबी", "hi": "मौसंबी", "en": "Mosambi (Sweet Lime)"},
    "Sweet Lime": {"mr": "मोसंबी", "hi": "मौसंबी", "en": "Mosambi (Sweet Lime)"},
    "Guava": {"mr": "पेरू", "hi": "अमरूद", "en": "Guava"},
    "Papaya": {"mr": "पपई", "hi": "पपीता", "en": "Papaya"},
    "Chikoos(Sapota)": {"mr": "चिकू", "hi": "चीकू", "en": "Chikoo (Sapota)"},
    "Sapota": {"mr": "चिकू", "hi": "चीकू", "en": "Sapota (Chikoo)"},
    "Custard Apple": {"mr": "सीताफळ", "hi": "शरीफा (सीताफल)", "en": "Custard Apple"},
    "Water Melon": {"mr": "कलिंगड", "hi": "तरबूज", "en": "Watermelon"},
    "Karbuja(Musk Melon)": {"mr": "खरबूज", "hi": "खरबूजा", "en": "Muskmelon"},
    "Apple": {"mr": "सफरचंद", "hi": "सेब", "en": "Apple"},
    "Strawberry": {"mr": "स्ट्रॉबेरी", "hi": "स्ट्रॉबेरी", "en": "Strawberry"},
    "Red gram/Arhar/Tur(whole)": {"mr": "तूर", "hi": "अरहर (तूर)", "en": "Red Gram (Tur)"},
    "Sesamum(Sesame,Gingelly,Til)": {"mr": "तीळ", "hi": "तिल", "en": "Sesamum (Til)"},
    "Ginger(Dry)": {"mr": "सुंठ / आले", "hi": "सोंठ / अदरक", "en": "Dry Ginger"},
    "Coriander(Leaves)": {"mr": "कोथिंबीर", "hi": "धनिया", "en": "Coriander"},
    "Drumstick": {"mr": "शेवगा", "hi": "सहजन", "en": "Drumstick"},
}

DAY_NAMES = {
    "Today": {"mr": "आज", "hi": "आज", "en": "Today"},
    "Tomorrow": {"mr": "उद्या", "hi": "कल", "en": "Tomorrow"},
    "Mon": {"mr": "सोम", "hi": "सोम", "en": "Mon"},
    "Tue": {"mr": "मंगळ", "hi": "मंगल", "en": "Tue"},
    "Wed": {"mr": "बुध", "hi": "बुध", "en": "Wed"},
    "Thu": {"mr": "गुरू", "hi": "गुरु", "en": "Thu"},
    "Fri": {"mr": "शुक्र", "hi": "शुक्र", "en": "Fri"},
    "Sat": {"mr": "शनि", "hi": "शनि", "en": "Sat"},
    "Sun": {"mr": "रवि", "hi": "रवि", "en": "Sun"},
}

CONDITION_NAMES = {
    "Clear": {"mr": "निरभ्र आकाश", "hi": "साफ मौसम", "en": "Clear"},
    "Sunny": {"mr": "सूर्यप्रकाश / निरभ्र", "hi": "धूप / साफ", "en": "Sunny"},
    "Clouds": {"mr": "ढगाळ", "hi": "बादल", "en": "Cloudy"},
    "Partly Cloudy": {"mr": "अंशतः ढगाळ", "hi": "आंशिक बादल", "en": "Partly Cloudy"},
    "Overcast": {"mr": "पूर्ण ढगाळ", "hi": "घने बादल", "en": "Overcast"},
    "Rain": {"mr": "पाऊस", "hi": "बारिश", "en": "Rain"},
    "Light Rain": {"mr": "हलका पाऊस", "hi": "हल्की बारिश", "en": "Light Rain"},
    "Heavy Rain": {"mr": "मुसळधार पाऊस", "hi": "तेज बारिश", "en": "Heavy Rain"},
    "Showers": {"mr": "पावसाच्या सरी", "hi": "बौछारें", "en": "Rain Showers"},
    "Thunderstorm": {"mr": "वादळी पाऊस", "hi": "गरज के साथ बारिश", "en": "Thunderstorm"},
    "Drizzle": {"mr": "रिमझिम पाऊस", "hi": "बूंदाबांदी", "en": "Drizzle"},
    "Mist": {"mr": "धुके", "hi": "कोहरा", "en": "Mist / Fog"},
    "Haze": {"mr": "धुरकट", "hi": "धुंध", "en": "Haze"},
}


def _map_wmo_weather_code(code: Optional[int], is_day: bool = True) -> Tuple[str, str]:
    """Maps Open-Meteo WMO weather interpretation code -> (canonical condition, icon key)."""
    if code is None:
        return ("Clear" if is_day else "Clear"), ("sun" if is_day else "moon")
    c = int(code)
    if c == 0:
        return "Sunny" if is_day else "Clear", "sun" if is_day else "moon"
    if c in (1, 2):
        return "Partly Cloudy", "cloud-sun" if is_day else "cloud-moon"
    if c == 3:
        return "Overcast", "cloud"
    if c in (45, 48):
        return "Mist", "cloud-fog"
    if c in (51, 53, 55, 56, 57):
        return "Drizzle", "cloud-drizzle"
    if c in (61, 63, 80):
        return "Light Rain", "cloud-rain"
    if c in (65, 66, 67, 81, 82):
        return "Heavy Rain", "cloud-rain"
    if c in (95, 96, 99):
        return "Thunderstorm", "cloud-lightning"
    return "Partly Cloudy", "cloud-sun"


def _build_agro_alerts(
    max_rain_prob: int,
    rain_mm: float,
    wind: float,
    humidity: int,
    temp: float,
    et0_mm: Optional[float],
    dist_loc: str,
    lang: str,
) -> AgroWeatherAlerts:
    # 1. Spray window & status
    if max_rain_prob >= 45 or rain_mm >= 2.0 or wind >= 22.0:
        spray_status = "avoid"
    elif max_rain_prob >= 25 or wind >= 15.0 or temp >= 36.0:
        spray_status = "caution"
    else:
        spray_status = "favorable"

    # 2. Fungal / blight disease risk (high humidity + moderate temp)
    if humidity >= 80 and 16.0 <= temp <= 29.0:
        disease_risk_level = "high"
    elif humidity >= 68 and 15.0 <= temp <= 32.0:
        disease_risk_level = "moderate"
    else:
        disease_risk_level = "low"

    if lang == "mr":
        if spray_status == "avoid":
            spray_adv = f"{dist_loc} मध्ये पावसाची शक्यता ({max_rain_prob}%) किंवा जास्त वारा ({wind:.1f} किमी/तास) असल्याने फवारणी टाळावी."
        elif spray_status == "caution":
            spray_adv = f"{dist_loc} मध्ये सकाळी लवकर किंवा संध्याकाळी कमी वाऱ्यात (वारा {wind:.1f} किमी/तास) काळजीपूर्वक फवारणी करावी."
        else:
            spray_adv = f"{dist_loc} मध्ये हवामान फवारणी व शेती कामांसाठी अत्यंत अनुकूल आहे (वारा {wind:.1f} किमी/तास, पाऊस {max_rain_prob}%)."

        if disease_risk_level == "high":
            dis_adv = f"उच्च आर्द्रता ({humidity}%) व तापमान ({temp:.1f}°C) यामुळे करपा व डाऊनी मिल्ड्यू रोगाचा धोका जास्त आहे."
        elif disease_risk_level == "moderate":
            dis_adv = f"मध्यम आर्द्रता ({humidity}%) असल्याने पिकांच्या पानांची नियमित तपासणी करा."
        else:
            dis_adv = f"सध्या बुरशीजन्य रोगांचा हवामानजन्य धोका कमी आहे."

        if rain_mm >= 8.0 or max_rain_prob >= 65:
            irr_adv = f"पुढील २४ तासांत पावसाची शक्यता ({rain_mm:.1f} मिमी) असल्याने सिंचन तात्पुरते थांबवा."
        elif et0_mm is not None and et0_mm >= 5.0:
            irr_adv = f"बाष्पीभवन दर जास्त ({et0_mm:.1f} मिमी/दिवस) असल्याने ठिबक सिंचनाचे नियोजन करा."
        else:
            irr_adv = f"पिकाच्या गरजेनुसार सकाळी किंवा संध्याकाळी हलके सिंचन द्या."
    elif lang == "hi":
        if spray_status == "avoid":
            spray_adv = f"{dist_loc} में बारिश की संभावना ({max_rain_prob}%) या तेज हवा ({wind:.1f} किमी/घंटा) के कारण छिड़काव स्थगित करें।"
        elif spray_status == "caution":
            spray_adv = f"{dist_loc} में सुबह या शाम शांत हवा ({wind:.1f} किमी/घंटा) में सावधानी से छिड़काव करें।"
        else:
            spray_adv = f"{dist_loc} में मौसम छिड़काव और कृषि कार्यों के लिए अनुकूल है (हवा {wind:.1f} किमी/घंटा, बारिश {max_rain_prob}%)।"

        if disease_risk_level == "high":
            dis_adv = f"अधिक नमी ({humidity}%) और तापमान ({temp:.1f}°C) से झुलसा और फफूंद रोगों का जोखिम अधिक है।"
        elif disease_risk_level == "moderate":
            dis_adv = f"मध्यम नमी ({humidity}%) के कारण फसल की पत्तियों का नियमित निरीक्षण करें।"
        else:
            dis_adv = f"वर्तमान में मौसम जनित फफूंद रोग का जोखिम कम है।"

        if rain_mm >= 8.0 or max_rain_prob >= 65:
            irr_adv = f"बारिश की संभावना ({rain_mm:.1f} मिमी) को देखते हुए सिंचाई अभी रोक दें।"
        elif et0_mm is not None and et0_mm >= 5.0:
            irr_adv = f"वाष्पीकरण दर अधिक ({et0_mm:.1f} मिमी/दिन) होने से ड्रिप सिंचाई बनाए रखें।"
        else:
            irr_adv = f"फसल की आवश्यकता के अनुसार सुबह या शाम को सिंचाई करें।"
    else:
        if spray_status == "avoid":
            spray_adv = f"Avoid foliar spraying in {dist_loc}: rain probability {max_rain_prob}% or high wind ({wind:.1f} km/h)."
        elif spray_status == "caution":
            spray_adv = f"Spray with caution in {dist_loc} during calm morning/evening hours (wind {wind:.1f} km/h)."
        else:
            spray_adv = f"Favorable spray window in {dist_loc} (wind {wind:.1f} km/h, rain prob {max_rain_prob}%)."

        if disease_risk_level == "high":
            dis_adv = f"High fungal blight risk due to humidity ({humidity}%) and temperature ({temp:.1f}°C). Inspect lower foliage."
        elif disease_risk_level == "moderate":
            dis_adv = f"Moderate humidity ({humidity}%). Monitor crops for early leaf spots."
        else:
            dis_adv = "Low weather-driven fungal disease risk today."

        if rain_mm >= 8.0 or max_rain_prob >= 65:
            irr_adv = f"Hold irrigation — rainfall expected ({rain_mm:.1f} mm / {max_rain_prob}% chance)."
        elif et0_mm is not None and et0_mm >= 5.0:
            irr_adv = f"High crop evapotranspiration ({et0_mm:.1f} mm/day). Schedule drip irrigation."
        else:
            irr_adv = "Apply normal crop-stage irrigation in early morning or evening."

    return AgroWeatherAlerts(
        spray_status=spray_status,
        spray_advisory=spray_adv,
        disease_risk_level=disease_risk_level,
        disease_risk_advisory=dis_adv,
        irrigation_advisory=irr_adv,
        et0_mm=round(et0_mm, 2) if et0_mm is not None else None,
    )


def _fetch_open_meteo_live(
    lat: float,
    lon: float,
    dist_loc: str,
    lang: str = "en",
    canonical_district: Optional[str] = None,
    location_label: Optional[str] = None,
) -> Optional[WeatherResponse]:
    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={lat}&longitude={lon}&"
        f"models=best_match&"
        f"current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,"
        f"precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m&"
        f"hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m,uv_index&"
        f"daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,"
        f"precipitation_probability_max,uv_index_max,wind_speed_10m_max,et0_fao_evapotranspiration&"
        f"forecast_days=7&timezone=Asia%2FKolkata"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
    with urllib.request.urlopen(req, timeout=4.5) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    current = data.get("current", {})
    daily = data.get("daily", {})
    hourly = data.get("hourly", {})

    temp = float(current.get("temperature_2m", 28.0))
    feels_like = float(current.get("apparent_temperature", temp))
    humidity = int(current.get("relative_humidity_2m", 60))
    wind = float(current.get("wind_speed_10m", 10.0))
    is_day = bool(current.get("is_day", 1))
    wmo_code = current.get("weather_code")
    pressure = current.get("pressure_msl")
    precip_mm = float(current.get("precipitation", 0.0) or 0.0)
    cloud_cover = current.get("cloud_cover")

    cond_canon, icon = _map_wmo_weather_code(wmo_code, is_day=is_day)
    cond_loc = CONDITION_NAMES.get(cond_canon, {}).get(lang, cond_canon)

    # Daily 7-day forecast
    forecast_list: List[DayForecast] = []
    days_times = daily.get("time", [])
    max_temps = daily.get("temperature_2m_max", [])
    min_temps = daily.get("temperature_2m_min", [])
    rain_probs = daily.get("precipitation_probability_max", [])
    rain_sums = daily.get("precipitation_sum", [])
    uv_maxes = daily.get("uv_index_max", [])
    wind_maxes = daily.get("wind_speed_10m_max", [])
    daily_codes = daily.get("weather_code", [])
    et0_list = daily.get("et0_fao_evapotranspiration", [])

    for i in range(min(len(days_times), 7)):
        base_label = (
            "Today"
            if i == 0
            else (
                "Tomorrow"
                if i == 1
                else datetime.strptime(days_times[i], "%Y-%m-%d").strftime("%a")
            )
        )
        loc_label = DAY_NAMES.get(base_label, {}).get(lang, base_label)
        d_code = daily_codes[i] if i < len(daily_codes) else wmo_code
        d_canon, d_icon = _map_wmo_weather_code(d_code, is_day=True)
        d_cond_loc = CONDITION_NAMES.get(d_canon, {}).get(lang, d_canon)

        forecast_list.append(
            DayForecast(
                day=loc_label,
                date=days_times[i],
                max_temp=round(float(max_temps[i]), 1) if i < len(max_temps) else round(temp + 3, 1),
                min_temp=round(float(min_temps[i]), 1) if i < len(min_temps) else round(temp - 7, 1),
                rain_prob=int(rain_probs[i]) if i < len(rain_probs) and rain_probs[i] is not None else 0,
                rain_mm=round(float(rain_sums[i]), 1) if i < len(rain_sums) and rain_sums[i] is not None else 0.0,
                uv_index_max=round(float(uv_maxes[i]), 1) if i < len(uv_maxes) and uv_maxes[i] is not None else None,
                wind_max_kmh=round(float(wind_maxes[i]), 1) if i < len(wind_maxes) and wind_maxes[i] is not None else None,
                condition=d_cond_loc,
                icon=d_icon,
            )
        )

    # Next 24h hourly slices (every 3 hours = 8 points)
    hourly_items: List[HourlyForecastItem] = []
    h_times = hourly.get("time", [])
    h_temps = hourly.get("temperature_2m", [])
    h_rain = hourly.get("precipitation_probability", [])
    h_hum = hourly.get("relative_humidity_2m", [])
    h_wind = hourly.get("wind_speed_10m", [])
    h_codes = hourly.get("weather_code", [])
    h_uv = hourly.get("uv_index", [])
    now_hour_idx = 0
    current_time_str = current.get("time", "")
    if current_time_str and current_time_str[:13] in [t[:13] for t in h_times]:
        now_hour_idx = [t[:13] for t in h_times].index(current_time_str[:13])

    for idx in range(now_hour_idx, min(now_hour_idx + 24, len(h_times)), 3):
        t_iso = h_times[idx]
        hh_mm = t_iso.split("T")[1][:5] if "T" in t_iso else t_iso
        h_code = h_codes[idx] if idx < len(h_codes) else wmo_code
        hr_num = int(hh_mm.split(":")[0]) if ":" in hh_mm else 12
        _, h_icon = _map_wmo_weather_code(h_code, is_day=(6 <= hr_num <= 18))
        hourly_items.append(
            HourlyForecastItem(
                time=hh_mm,
                temp=round(float(h_temps[idx]), 1) if idx < len(h_temps) else round(temp, 1),
                rain_prob=int(h_rain[idx]) if idx < len(h_rain) and h_rain[idx] is not None else 0,
                humidity=int(h_hum[idx]) if idx < len(h_hum) and h_hum[idx] is not None else None,
                wind_kmh=round(float(h_wind[idx]), 1) if idx < len(h_wind) and h_wind[idx] is not None else None,
                icon=h_icon,
            )
        )

    current_hour_uv = (
        round(float(h_uv[now_hour_idx]), 1)
        if now_hour_idx < len(h_uv) and h_uv[now_hour_idx] is not None
        else None
    )
    today_uv = current_hour_uv if current_hour_uv is not None else (forecast_list[0].uv_index_max if forecast_list else None)
    today_rain_prob = forecast_list[0].rain_prob if forecast_list else 0
    today_rain_mm = forecast_list[0].rain_mm or 0.0 if forecast_list else precip_mm
    today_et0 = float(et0_list[0]) if et0_list and et0_list[0] is not None else None

    alerts = _build_agro_alerts(
        max_rain_prob=today_rain_prob,
        rain_mm=today_rain_mm,
        wind=wind,
        humidity=humidity,
        temp=temp,
        et0_mm=today_et0,
        dist_loc=dist_loc,
        lang=lang,
    )

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return WeatherResponse(
        district=dist_loc,
        canonical_district=canonical_district,
        location_label=location_label or dist_loc,
        latitude=lat,
        longitude=lon,
        current=WeatherCurrent(
            temp=round(temp, 1),
            feels_like=round(feels_like, 1),
            humidity=humidity,
            wind_speed_kmh=round(wind, 1),
            condition=cond_loc,
            icon=icon,
            uv_index=today_uv,
            pressure_hpa=round(float(pressure), 1) if pressure is not None else None,
            precipitation_mm=round(precip_mm, 1),
            cloud_cover=int(cloud_cover) if cloud_cover is not None else None,
        ),
        spray_advisory=alerts.spray_advisory,
        agro_alerts=alerts,
        forecast_7day=forecast_list,
        hourly_24h=hourly_items,
        data_source="Live (Open-Meteo ECMWF/Best-Match)",
        last_updated=now_iso,
        is_live=True,
    )


def _map_met_no_symbol(symbol_code: str) -> Tuple[str, str]:
    sc = (symbol_code or "").lower()
    is_night = "_night" in sc
    if "thunder" in sc:
        return "Thunderstorm", "cloud-lightning"
    if "heavyrain" in sc:
        return "Heavy Rain", "cloud-rain"
    if "rainshowers" in sc:
        return "Showers", "cloud-rain"
    if "lightrain" in sc or "drizzle" in sc:
        return "Light Rain", "cloud-drizzle"
    if "rain" in sc or "sleet" in sc:
        return "Rain", "cloud-rain"
    if "fog" in sc:
        return "Fog", "cloud-fog"
    if "cloudy" == sc or "overcast" in sc:
        return "Clouds", "cloud"
    if "partlycloudy" in sc or "fair" in sc:
        return "Partly Cloudy", ("cloud-moon" if is_night else "cloud-sun")
    return ("Clear" if is_night else "Sunny"), ("moon" if is_night else "sun")


def _fetch_met_no_live(
    lat: float,
    lon: float,
    dist_loc: str,
    lang: str = "en",
    canonical_district: Optional[str] = None,
    location_label: Optional[str] = None,
) -> Optional[WeatherResponse]:
    """Free zero-key secondary meteorological backup from MET Norway (ECMWF-backed)."""
    url = f"https://api.met.no/weatherapi/locationforecast/2.0/compact?lat={round(lat, 4)}&lon={round(lon, 4)}"
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "KrishiMitra-AI/2.0 github.com/krishi-mitra-ai"},
    )
    with urllib.request.urlopen(req, timeout=4.5) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    series = (data.get("properties") or {}).get("timeseries") or []
    if not series:
        return None

    ist_offset = timedelta(hours=5, minutes=30)
    first = series[0]
    inst = (first.get("data") or {}).get("instant", {}).get("details", {})
    n1 = (first.get("data") or {}).get("next_1_hours") or (first.get("data") or {}).get("next_6_hours") or {}
    sym = (n1.get("summary") or {}).get("symbol_code", "clearsky_day")
    cond_canon, icon = _map_met_no_symbol(sym)
    cond_loc = CONDITION_NAMES.get(cond_canon, {}).get(lang, cond_canon)

    temp = float(inst.get("air_temperature", 28.0))
    humidity = int(round(float(inst.get("relative_humidity", 60))))
    wind = round(float(inst.get("wind_speed", 2.5)) * 3.6, 1)
    pressure = inst.get("air_pressure_at_sea_level")
    cloud_cover = inst.get("cloud_area_fraction")
    precip_1h = float((n1.get("details") or {}).get("precipitation_amount", 0.0) or 0.0)

    daily_buckets: Dict[str, Dict] = {}
    hourly_items: List[HourlyForecastItem] = []

    for idx, entry in enumerate(series):
        t_utc_raw = entry.get("time", "")
        if not t_utc_raw:
            continue
        dt_ist = datetime.fromisoformat(t_utc_raw.replace("Z", "+00:00")).astimezone(timezone(ist_offset))
        d_str = dt_ist.strftime("%Y-%m-%d")
        d_inst = (entry.get("data") or {}).get("instant", {}).get("details", {})
        nxt = (entry.get("data") or {}).get("next_1_hours") or (entry.get("data") or {}).get("next_6_hours") or {}
        e_temp = float(d_inst.get("air_temperature", temp))
        e_hum = int(round(float(d_inst.get("relative_humidity", humidity))))
        e_wind = round(float(d_inst.get("wind_speed", 2.5)) * 3.6, 1)
        e_precip = float((nxt.get("details") or {}).get("precipitation_amount", 0.0) or 0.0)
        e_sym = (nxt.get("summary") or {}).get("symbol_code", sym)
        e_cond, e_icon = _map_met_no_symbol(e_sym)
        r_prob = min(95, max(10, int(round(e_precip * 30)))) if e_precip > 0.1 else (20 if "rain" in e_sym else 0)

        if idx % 3 == 0 and len(hourly_items) < 8:
            hourly_items.append(
                HourlyForecastItem(
                    time=dt_ist.strftime("%H:%M"),
                    temp=round(e_temp, 1),
                    rain_prob=r_prob,
                    humidity=e_hum,
                    wind_kmh=e_wind,
                    icon=e_icon,
                )
            )

        b = daily_buckets.setdefault(
            d_str,
            {"temps": [], "rain_mm": 0.0, "rain_prob": 0, "winds": [], "cond": e_cond, "icon": e_icon},
        )
        b["temps"].append(e_temp)
        b["winds"].append(e_wind)
        b["rain_mm"] += e_precip
        if r_prob > b["rain_prob"]:
            b["rain_prob"] = r_prob
            b["cond"] = e_cond
            b["icon"] = e_icon

    forecast_list: List[DayForecast] = []
    for idx, d_key in enumerate(sorted(daily_buckets.keys())[:7]):
        b = daily_buckets[d_key]
        base_label = (
            "Today"
            if idx == 0
            else ("Tomorrow" if idx == 1 else datetime.strptime(d_key, "%Y-%m-%d").strftime("%a"))
        )
        forecast_list.append(
            DayForecast(
                day=DAY_NAMES.get(base_label, {}).get(lang, base_label),
                date=d_key,
                max_temp=round(max(b["temps"]), 1),
                min_temp=round(min(b["temps"]), 1),
                rain_prob=b["rain_prob"],
                rain_mm=round(b["rain_mm"], 1),
                wind_max_kmh=round(max(b["winds"]), 1) if b["winds"] else None,
                condition=CONDITION_NAMES.get(b["cond"], {}).get(lang, b["cond"]),
                icon=b["icon"],
            )
        )

    today_rain_prob = forecast_list[0].rain_prob if forecast_list else 0
    today_rain_mm = forecast_list[0].rain_mm or 0.0 if forecast_list else precip_1h
    alerts = _build_agro_alerts(
        max_rain_prob=today_rain_prob,
        rain_mm=today_rain_mm,
        wind=wind,
        humidity=humidity,
        temp=temp,
        et0_mm=None,
        dist_loc=dist_loc,
        lang=lang,
    )
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return WeatherResponse(
        district=dist_loc,
        canonical_district=canonical_district,
        location_label=location_label or dist_loc,
        latitude=lat,
        longitude=lon,
        current=WeatherCurrent(
            temp=round(temp, 1),
            feels_like=round(temp, 1),
            humidity=humidity,
            wind_speed_kmh=wind,
            condition=cond_loc,
            icon=icon,
            pressure_hpa=round(float(pressure), 1) if pressure is not None else None,
            precipitation_mm=round(precip_1h, 1),
            cloud_cover=int(round(float(cloud_cover))) if cloud_cover is not None else None,
        ),
        spray_advisory=alerts.spray_advisory,
        agro_alerts=alerts,
        forecast_7day=forecast_list,
        hourly_24h=hourly_items,
        data_source="Live (MET Norway ECMWF Forecast)",
        last_updated=now_iso,
        is_live=True,
    )


def _fetch_openweather_fallback(
    lat: float,
    lon: float,
    dist_loc: str,
    lang: str = "en",
    canonical_district: Optional[str] = None,
    location_label: Optional[str] = None,
) -> Optional[WeatherResponse]:
    api_key = settings.OPENWEATHER_API_KEY
    if not api_key:
        return None

    cur_url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={api_key}&units=metric"
    req_cur = urllib.request.Request(cur_url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
    with urllib.request.urlopen(req_cur, timeout=5.0) as resp:
        cur_data = json.loads(resp.read().decode("utf-8"))

    temp = float(cur_data.get("main", {}).get("temp", 28.0))
    feels_like = float(cur_data.get("main", {}).get("feels_like", temp))
    humidity = int(cur_data.get("main", {}).get("humidity", 60))
    pressure = cur_data.get("main", {}).get("pressure")
    wind = float(cur_data.get("wind", {}).get("speed", 3.0)) * 3.6
    cond_main = cur_data.get("weather", [{}])[0].get("main", "Clear")
    icon_code = cur_data.get("weather", [{}])[0].get("icon", "01d")
    cloud_cover = cur_data.get("clouds", {}).get("all")

    icon_map = {
        "01d": "sun", "01n": "moon", "02d": "cloud-sun", "02n": "cloud-moon",
        "03d": "cloud", "03n": "cloud", "04d": "cloud", "04n": "cloud",
        "09d": "cloud-drizzle", "10d": "cloud-rain", "11d": "cloud-lightning",
        "13d": "cloud", "50d": "cloud-fog",
    }
    icon = icon_map.get(icon_code, "sun")
    cond_loc = CONDITION_NAMES.get(cond_main, {}).get(lang, cond_main)

    f_url = f"https://api.openweathermap.org/data/2.5/forecast?lat={lat}&lon={lon}&appid={api_key}&units=metric"
    req_f = urllib.request.Request(f_url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
    with urllib.request.urlopen(req_f, timeout=5.0) as resp_f:
        f_data = json.loads(resp_f.read().decode("utf-8"))

    daily_buckets: Dict[str, Dict] = {}
    for item in f_data.get("list", []):
        dt_txt = item.get("dt_txt", "")
        if not dt_txt:
            continue
        day_str = dt_txt.split(" ")[0]
        t_val = item.get("main", {}).get("temp", temp)
        pop = int(float(item.get("pop", 0.0)) * 100)
        c_item = item.get("weather", [{}])[0].get("main", "Clear")
        i_item = icon_map.get(item.get("weather", [{}])[0].get("icon", "01d"), "sun")
        if day_str not in daily_buckets:
            daily_buckets[day_str] = {"temps": [t_val], "rain_prob": pop, "cond": c_item, "icon": i_item}
        else:
            daily_buckets[day_str]["temps"].append(t_val)
            if pop > daily_buckets[day_str]["rain_prob"]:
                daily_buckets[day_str]["rain_prob"] = pop
                daily_buckets[day_str]["cond"] = c_item
                daily_buckets[day_str]["icon"] = i_item

    forecast_items: List[DayForecast] = []
    for idx, d_key in enumerate(sorted(daily_buckets.keys())[:7]):
        b = daily_buckets[d_key]
        base_label = (
            "Today"
            if idx == 0
            else ("Tomorrow" if idx == 1 else datetime.strptime(d_key, "%Y-%m-%d").strftime("%a"))
        )
        forecast_items.append(
            DayForecast(
                day=DAY_NAMES.get(base_label, {}).get(lang, base_label),
                date=d_key,
                max_temp=round(max(b["temps"]), 1),
                min_temp=round(min(b["temps"]), 1),
                rain_prob=b["rain_prob"],
                condition=CONDITION_NAMES.get(b["cond"], {}).get(lang, b["cond"]),
                icon=b["icon"],
            )
        )

    alerts = _build_agro_alerts(
        max_rain_prob=forecast_items[0].rain_prob if forecast_items else 0,
        rain_mm=0.0,
        wind=wind,
        humidity=humidity,
        temp=temp,
        et0_mm=None,
        dist_loc=dist_loc,
        lang=lang,
    )

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return WeatherResponse(
        district=dist_loc,
        canonical_district=canonical_district,
        location_label=location_label or dist_loc,
        latitude=lat,
        longitude=lon,
        current=WeatherCurrent(
            temp=round(temp, 1),
            feels_like=round(feels_like, 1),
            humidity=humidity,
            wind_speed_kmh=round(wind, 1),
            condition=cond_loc,
            icon=icon,
            pressure_hpa=round(float(pressure), 1) if pressure is not None else None,
            cloud_cover=int(cloud_cover) if cloud_cover is not None else None,
        ),
        spray_advisory=alerts.spray_advisory,
        agro_alerts=alerts,
        forecast_7day=forecast_items,
        data_source="Live (OpenWeatherMap Fallback)",
        last_updated=now_iso,
        is_live=True,
    )


def _localize_crop(raw_crop: str, lang: str) -> str:
    if raw_crop in CROP_NAMES:
        return CROP_NAMES[raw_crop].get(lang, raw_crop)
    # Fuzzy prefix match for Agmarknet names like "Onion", "Tomato", "Soyabean"
    low = raw_crop.lower()
    for key, trans in CROP_NAMES.items():
        if key.lower() == low or key.lower().split("(")[0].strip() == low.split("(")[0].strip():
            return trans.get(lang, raw_crop)
    return raw_crop


def _parse_date_sortable(date_str: str) -> str:
    """Converts DD/MM/YYYY or YYYY-MM-DD into YYYY-MM-DD for chronological sorting."""
    if not date_str:
        return ""
    for fmt in ("%d/%m/%Y", "%Y-%m-%d", "%d-%m-%Y"):
        try:
            return datetime.strptime(date_str.strip(), fmt).strftime("%Y-%m-%d")
        except ValueError:
            continue
    return date_str


def _is_recent_mandi_date(date_str: str) -> bool:
    """Rejects legacy pre-2025 Agmarknet archive rows (e.g., 2006/2010)."""
    iso = _parse_date_sortable(date_str)
    return len(iso) == 10 and iso[:4].isdigit() and iso >= "2025-01-01"


def _compute_trend_from_rows(
    hist_by_key: Dict[Tuple[str, str, str], List[MandiPriceHistory]],
    hist_by_crop: Dict[str, List[MandiPriceHistory]],
    market: str,
    raw_crop: str,
    variety: str,
    current_date: str,
    current_modal: int,
) -> Tuple[Optional[int], str, float]:
    """O(1) in-memory comparison against prior arrival dates pre-fetched from DB history."""
    try:
        cur_sort = _parse_date_sortable(current_date)
        rows = hist_by_key.get((market, raw_crop, variety), [])
        prior_rows = [
            r for r in rows if r.arrival_date != current_date and _parse_date_sortable(r.arrival_date) < cur_sort
        ]
        if not prior_rows:
            rows_dist = hist_by_crop.get(raw_crop, [])
            prior_rows = [
                r for r in rows_dist if r.arrival_date != current_date and _parse_date_sortable(r.arrival_date) < cur_sort
            ]
        if not prior_rows:
            return None, "stable", 0.0

        prior_rows.sort(key=lambda r: _parse_date_sortable(r.arrival_date), reverse=True)
        prev_modal = int(round(prior_rows[0].modal_price))
        if prev_modal <= 0:
            return None, "stable", 0.0
        pct = round(((current_modal - prev_modal) / prev_modal) * 100.0, 1)
        trend = "up" if pct > 0.5 else ("down" if pct < -0.5 else "stable")
        return prev_modal, trend, pct
    except Exception:
        return None, "stable", 0.0


def _build_history_indices(
    hist_rows: List[MandiPriceHistory],
) -> Tuple[
    Dict[Tuple[str, str, str, str], MandiPriceHistory],
    Dict[Tuple[str, str, str], List[MandiPriceHistory]],
    Dict[str, List[MandiPriceHistory]],
]:
    by_exact: Dict[Tuple[str, str, str, str], MandiPriceHistory] = {}
    by_key: Dict[Tuple[str, str, str], List[MandiPriceHistory]] = {}
    by_crop: Dict[str, List[MandiPriceHistory]] = {}
    for r in hist_rows:
        by_exact[(r.market, r.commodity, r.variety, r.arrival_date)] = r
        by_key.setdefault((r.market, r.commodity, r.variety), []).append(r)
        by_crop.setdefault(r.commodity, []).append(r)
    return by_exact, by_key, by_crop


def _series_from_history_rows(hist_rows: List[MandiPriceHistory], lang: str) -> List[MandiHistoryPoint]:
    try:
        rows = sorted(
            hist_rows,
            key=lambda r: _parse_date_sortable(r.arrival_date),
        )
        return [
            MandiHistoryPoint(
                date=r.arrival_date,
                commodity=_localize_crop(r.commodity, lang),
                market=r.market,
                min_price=int(round(r.min_price)) if r.min_price is not None else None,
                modal_price=int(round(r.modal_price)),
                max_price=int(round(r.max_price)) if r.max_price is not None else None,
            )
            for r in rows[-240:]
        ]
    except Exception:
        return []


def _rec_val(r: Dict, *keys: str) -> str:
    """Case-tolerant extractor for data.gov.in Agmarknet record fields."""
    for k in keys:
        v = r.get(k)
        if v is not None and str(v).strip():
            return str(v).strip()
    return ""


def _query_agmarknet_resource(
    resource_id: str,
    aliases: List[str],
    api_key: str,
    limit: int = 250,
    timeout: float = 8.0,
    title_case_filters: bool = False,
) -> Tuple[bool, List[Dict]]:
    """Queries data.gov.in Agmarknet resource across district spelling aliases in parallel."""
    state_key = "filters[State]" if title_case_filters else "filters[state]"
    dist_key = "filters[District]" if title_case_filters else "filters[district]"
    # Resource 35985678-... ("Variety-wise Daily Market Prices Data") is sorted oldest-first
    # (starting in 2006/2010 at offset=0). Seek to the tail (total - limit) for latest rows.
    is_oldest_first_stream = resource_id == "35985678-0d79-46b4-9ed6-6f13308a1d24"

    def _http_get_json(params: Dict) -> Optional[Dict]:
        url = f"https://api.data.gov.in/resource/{resource_id}?{urllib.parse.urlencode(params)}"
        req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            if resp.status == 200:
                return json.loads(resp.read().decode("utf-8"))
        return None

    def _fetch_alias(alias: str) -> Tuple[bool, List[Dict]]:
        base_params = {
            "api-key": api_key,
            "format": "json",
            state_key: "Maharashtra",
            dist_key: alias,
        }
        try:
            offset = 0
            if is_oldest_first_stream:
                probe = _http_get_json({**base_params, "offset": 0, "limit": 1})
                if probe is None:
                    return False, []
                total = int(probe.get("total") or 0)
                if total <= 0:
                    return True, []
                offset = max(0, total - limit)

            raw_payload = _http_get_json({**base_params, "offset": offset, "limit": limit})
            if raw_payload is None:
                return False, []
            recs = raw_payload.get("records", []) or []
            if is_oldest_first_stream and recs:
                recs = [
                    r
                    for r in recs
                    if _is_recent_mandi_date(_rec_val(r, "arrival_date", "Arrival_Date"))
                ]
            return True, recs
        except Exception:
            return False, []

    any_connected = False
    collected: List[Dict] = []
    with ThreadPoolExecutor(max_workers=min(4, max(1, len(aliases)))) as pool:
        futures = [pool.submit(_fetch_alias, a) for a in aliases]
        for fut in futures:
            try:
                ok, recs = fut.result()
                if ok:
                    any_connected = True
                if len(recs) > len(collected):
                    collected = recs
            except Exception:
                pass
    return any_connected, collected


def _fetch_agmarknet_mandi(
    district_input: str, db: Session, lang: str = "en", market_filter: Optional[str] = None
) -> MandiResponse:
    resolved_key = resolve_district_key(district_input)
    _, meta = get_district_meta(district_input)
    canonical_district = meta["name"] if resolved_key else district_input.strip().title()
    dist_loc = meta.get(lang, canonical_district)
    aliases = meta.get("agmarknet_aliases", [canonical_district])

    market_suffix = (
        "APMC बाजार समिती"
        if lang == "mr"
        else ("APMC कृषि मंडी" if lang == "hi" else "APMC Market")
    )
    market_name = f"{dist_loc} {market_suffix}"

    def _apply_market_filter(items: List[MandiCommodity]) -> Tuple[List[MandiCommodity], List[str]]:
        markets = sorted({(it.market or "").strip() for it in items if (it.market or "").strip()})
        if market_filter and market_filter.strip() and market_filter.strip().lower() != "all":
            mf = market_filter.strip().lower()
            filtered = [it for it in items if (it.market or "").strip().lower() == mf]
            return filtered, markets
        return items, markets

    def _load_district_history() -> List[MandiPriceHistory]:
        try:
            rows = (
                db.query(MandiPriceHistory)
                .filter(MandiPriceHistory.district == canonical_district)
                .order_by(MandiPriceHistory.id.desc())
                .limit(1200)
                .all()
            )
            recent = [r for r in rows if _is_recent_mandi_date(r.arrival_date or "")]
            recent.sort(key=lambda r: _parse_date_sortable(r.arrival_date or ""), reverse=True)
            return recent
        except Exception:
            return []

    def _get_cached_mandi_response() -> Optional[MandiResponse]:
        try:
            search_names = list(dict.fromkeys([canonical_district] + aliases + [district_input.strip()]))
            cached_entry = None
            for cand in search_names:
                cached_entry = (
                    db.query(MandiPriceCache)
                    .filter(MandiPriceCache.district.ilike(cand))
                    .first()
                )
                if (
                    cached_entry
                    and cached_entry.commodities_json
                    and cached_entry.record_count > 0
                    and (
                        not cached_entry.last_api_arrival_date
                        or _is_recent_mandi_date(cached_entry.last_api_arrival_date)
                    )
                ):
                    break
                cached_entry = None
            if not cached_entry or not cached_entry.commodities_json or cached_entry.record_count == 0:
                return None

            raw_list = json.loads(cached_entry.commodities_json)
            if not isinstance(raw_list, list) or len(raw_list) == 0:
                return None

            hist_rows = _load_district_history()
            _, hist_by_key, hist_by_crop = _build_history_indices(hist_rows)

            commodities_list: List[MandiCommodity] = []
            for item in raw_list:
                raw_crop = item.get("raw_crop") or item.get("crop", "Unknown")
                localized_crop = _localize_crop(raw_crop, lang)
                m_name = (item.get("market") or cached_entry.market or market_name).strip()
                var_name = (item.get("variety") or "Standard").strip()
                arr_date = item.get("arrival_date", cached_entry.last_api_arrival_date or "")
                modal_val = int(item.get("modal_price", 0))
                prev_modal, trend, change_pct = _compute_trend_from_rows(
                    hist_by_key, hist_by_crop, m_name, raw_crop, var_name, arr_date, modal_val
                )
                if prev_modal is None and item.get("prev_modal_price"):
                    prev_modal = item.get("prev_modal_price")
                    trend = item.get("trend", "stable")
                    change_pct = float(item.get("change_pct", 0.0))

                commodities_list.append(
                    MandiCommodity(
                        crop=localized_crop,
                        raw_crop=raw_crop,
                        variety=var_name,
                        market=m_name,
                        arrival_date=arr_date,
                        min_price=item.get("min_price"),
                        max_price=item.get("max_price"),
                        modal_price=modal_val,
                        prev_modal_price=prev_modal,
                        unit=item.get("unit", "₹ / Quintal"),
                        trend=trend,
                        change_pct=change_pct,
                    )
                )

            filtered_list, avail_markets = _apply_market_filter(commodities_list)
            cached_dt = cached_entry.updated_at or cached_entry.cached_at
            if cached_dt:
                date_str = cached_dt.strftime("%d %b %Y, %I:%M %p")
            elif cached_entry.last_api_arrival_date:
                date_str = cached_entry.last_api_arrival_date
            else:
                date_str = "Verified Record"

            last_updated_label = f"Last updated: {date_str}"
            msg = (
                f"{dist_loc} - थेट सर्व्हर अनुपलब्ध असल्याने कॅश केलेले बाजार भाव दाखवत आहोत ({last_updated_label})."
                if lang == "mr"
                else (
                    f"{dist_loc} - लाइव सर्वर अनुपलब्ध होने के कारण कैश्ड मंडी भाव दिखाए जा रहे हैं ({last_updated_label})।"
                    if lang == "hi"
                    else f"Live market server unreachable or closed today. Showing cached market prices ({last_updated_label})."
                )
            )

            return MandiResponse(
                district=dist_loc,
                market=cached_entry.market or market_name,
                selected_market=market_filter,
                available_markets=avail_markets,
                last_updated=last_updated_label,
                commodities=filtered_list,
                history_series=_series_from_history_rows(hist_rows, lang),
                data_source="data.gov.in (Agmarknet Live API - Cached)",
                is_live=False,
                message=msg,
            )
        except Exception:
            return None

    api_key = settings.DATA_GOV_API_KEY
    if not api_key:
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp
        msg_map = {
            "mr": "थेट APMC बाजार भाव डेटा सध्या अनुपलब्ध आहे. कृपया DATA_GOV_API_KEY सेट करा.",
            "hi": "लाइव APMC मंडी भाव डेटा वर्तमान में उपलब्ध नहीं है। कृपया DATA_GOV_API_KEY सेट करें।",
            "en": "Live APMC market data unavailable. Please configure DATA_GOV_API_KEY.",
        }
        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="Unavailable",
            commodities=[],
            history_series=[],
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=False,
            message=msg_map.get(lang, msg_map["en"]),
            instructions="Obtain a free API key at https://data.gov.in and set DATA_GOV_API_KEY in server/.env.",
        )

    # Query Agmarknet in parallel across district aliases:
    # 1) Primary live daily mandi arrivals (9ef84268-...)
    # 2) Secondary variety-wise official Agmarknet daily stream (35985678-...) tail for multi-day history & morning fallback
    primary_id = "9ef84268-d588-465a-a308-a864a43d0070"
    archive_id = "35985678-0d79-46b4-9ed6-6f13308a1d24"

    hist_rows = _load_district_history()

    with ThreadPoolExecutor(max_workers=2) as pool:
        fut_primary = pool.submit(
            _query_agmarknet_resource,
            primary_id,
            aliases,
            api_key,
            250,
            4.5,
            False,
        )
        fut_archive = pool.submit(
            _query_agmarknet_resource,
            archive_id,
            aliases,
            api_key,
            350,
            6.5,
            True,
        )
        try:
            connection_succeeded, records = fut_primary.result()
        except Exception:
            connection_succeeded, records = False, []
        try:
            archive_connected, archive_records = fut_archive.result()
        except Exception:
            archive_connected, archive_records = False, []

    if not archive_records:
        ok_tc, recs_tc = _query_agmarknet_resource(
            archive_id, aliases, api_key, limit=350, timeout=5.0, title_case_filters=True
        )
        archive_connected = archive_connected or ok_tc
        archive_records = recs_tc

    used_archive_as_live = False
    if not records and archive_records:
        records = archive_records
        connection_succeeded = connection_succeeded or archive_connected
        used_archive_as_live = True
    else:
        connection_succeeded = connection_succeeded or archive_connected

    if not connection_succeeded and not records:
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp
        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="Unavailable",
            commodities=[],
            history_series=_series_from_history_rows(hist_rows, lang),
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=False,
            message=(
                f"{dist_loc} - थेट APMC सर्व्हरशी संपर्क होऊ शकला नाही. कॅश डेटा उपलब्ध नाही."
                if lang == "mr"
                else (
                    f"{dist_loc} - लाइव APMC सर्वर से संपर्क नहीं हो सका। कोई कैश्ड डेटा उपलब्ध नहीं है।"
                    if lang == "hi"
                    else f"Live market server unreachable for {dist_loc}. No cached records available."
                )
            ),
            instructions="Ensure network connectivity and valid DATA_GOV_API_KEY.",
        )

    if not records:
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp
        msg_map = {
            "mr": f"{dist_loc} जिल्ह्यातील आजचे थेट बाजार भाव नोंदवले गेलेले नाहीत.",
            "hi": f"{dist_loc} जिले के आज के लाइव मंडी भाव दर्ज नहीं हैं।",
            "en": f"No live market arrivals recorded for {dist_loc} today.",
        }
        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="No records today",
            commodities=[],
            history_series=_series_from_history_rows(hist_rows, lang),
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=True,
            message=msg_map.get(lang, msg_map["en"]),
        )

    commodities_list: List[MandiCommodity] = []
    raw_to_cache: List[Dict] = []
    latest_date = ""

    now_utc = datetime.now(timezone.utc)
    hist_by_exact, hist_by_key, hist_by_crop = _build_history_indices(hist_rows)
    staged_hist_rows: List[Dict] = []

    # Stage multi-day historical auctions in-memory from Agmarknet variety-wise dataset before trend calculation
    for ar in archive_records:
        a_crop = _rec_val(ar, "commodity", "Commodity")
        a_mkt = _rec_val(ar, "market", "Market") or canonical_district
        a_var = _rec_val(ar, "variety", "Variety") or "Standard"
        a_date = _rec_val(ar, "arrival_date", "Arrival_Date")
        if a_date and not _is_recent_mandi_date(a_date):
            continue
        try:
            a_modal = int(float(_rec_val(ar, "modal_price", "Modal_Price") or 0))
            a_min = int(float(_rec_val(ar, "min_price", "Min_Price") or 0)) or None
            a_max = int(float(_rec_val(ar, "max_price", "Max_Price") or 0)) or None
        except (ValueError, TypeError):
            continue
        if not a_crop or not a_date or a_modal <= 0:
            continue
        ek = (a_mkt, a_crop, a_var, a_date)
        if ek not in hist_by_exact:
            new_h = MandiPriceHistory(
                district=canonical_district,
                market=a_mkt,
                commodity=a_crop,
                variety=a_var,
                arrival_date=a_date,
                min_price=a_min,
                max_price=a_max,
                modal_price=a_modal,
                fetched_at=now_utc,
            )
            hist_by_exact[ek] = new_h
            hist_rows.append(new_h)
            staged_hist_rows.append(
                {
                    "market": a_mkt,
                    "commodity": a_crop,
                    "variety": a_var,
                    "arrival_date": a_date,
                    "min_price": a_min,
                    "max_price": a_max,
                    "modal_price": a_modal,
                }
            )

    if archive_records:
        hist_by_exact, hist_by_key, hist_by_crop = _build_history_indices(hist_rows)

    # Sort descending by arrival_date so the freshest market records win on deduplication
    sorted_records = sorted(
        records,
        key=lambda rec: _parse_date_sortable(_rec_val(rec, "arrival_date", "Arrival_Date")),
        reverse=True,
    )
    seen_entries = set()

    for r in sorted_records:
        raw_crop = _rec_val(r, "commodity", "Commodity") or "Unknown"
        localized_crop = _localize_crop(raw_crop, lang)
        variety = _rec_val(r, "variety", "Variety") or "Standard"
        m_name = _rec_val(r, "market", "Market") or canonical_district
        arr_date = _rec_val(r, "arrival_date", "Arrival_Date")

        if arr_date and not _is_recent_mandi_date(arr_date):
            continue

        dedupe_key = (m_name.lower(), raw_crop.lower(), variety.lower())
        if dedupe_key in seen_entries:
            continue
        seen_entries.add(dedupe_key)

        if arr_date and _parse_date_sortable(arr_date) > _parse_date_sortable(latest_date):
            latest_date = arr_date

        try:
            modal = int(float(_rec_val(r, "modal_price", "Modal_Price") or 0))
            min_raw = _rec_val(r, "min_price", "Min_Price")
            max_raw = _rec_val(r, "max_price", "Max_Price")
            min_p = int(float(min_raw)) if min_raw else None
            max_p = int(float(max_raw)) if max_raw else None
        except (ValueError, TypeError):
            continue

        if modal <= 0:
            continue

        if arr_date:
            exact_key = (m_name, raw_crop, variety, arr_date)
            existing_hist = hist_by_exact.get(exact_key)
            if not existing_hist:
                new_hist = MandiPriceHistory(
                    district=canonical_district,
                    market=m_name,
                    commodity=raw_crop,
                    variety=variety,
                    arrival_date=arr_date,
                    min_price=min_p,
                    max_price=max_p,
                    modal_price=modal,
                    fetched_at=now_utc,
                )
                hist_by_exact[exact_key] = new_hist
                hist_rows.append(new_hist)
                staged_hist_rows.append(
                    {
                        "market": m_name,
                        "commodity": raw_crop,
                        "variety": variety,
                        "arrival_date": arr_date,
                        "min_price": min_p,
                        "max_price": max_p,
                        "modal_price": modal,
                    }
                )

        prev_modal, trend, change_pct = _compute_trend_from_rows(
            hist_by_key, hist_by_crop, m_name, raw_crop, variety, arr_date, modal
        )

        commodities_list.append(
            MandiCommodity(
                crop=localized_crop,
                raw_crop=raw_crop,
                variety=variety,
                market=m_name,
                arrival_date=arr_date,
                min_price=min_p,
                max_price=max_p,
                modal_price=modal,
                prev_modal_price=prev_modal,
                unit="₹ / Quintal",
                trend=trend,
                change_pct=change_pct,
            )
        )

        raw_to_cache.append(
            {
                "raw_crop": raw_crop,
                "crop": raw_crop,
                "variety": variety,
                "market": m_name,
                "arrival_date": arr_date,
                "min_price": min_p,
                "max_price": max_p,
                "modal_price": modal,
                "prev_modal_price": prev_modal,
                "unit": "₹ / Quintal",
                "trend": trend,
                "change_pct": change_pct,
            }
        )

    # Supplement missing district APMCs/commodities when today's primary feed only has partial market uploads
    # (e.g., when only 1 taluka APMC has uploaded today's morning/afternoon rates while 10+ district APMCs
    # have verified recent arrivals in Agmarknet's variety-wise archive or Postgres MandiPriceHistory).
    def _append_supplemental_lot(
        raw_crop: str,
        m_name: str,
        variety: str,
        arr_date: str,
        modal: int,
        min_p: Optional[int],
        max_p: Optional[int],
    ) -> None:
        if not raw_crop or modal <= 0 or (arr_date and not _is_recent_mandi_date(arr_date)):
            return
        dedupe_key = (m_name.lower(), raw_crop.lower(), variety.lower())
        if dedupe_key in seen_entries:
            return
        seen_entries.add(dedupe_key)
        localized_crop = _localize_crop(raw_crop, lang)
        prev_modal, trend, change_pct = _compute_trend_from_rows(
            hist_by_key, hist_by_crop, m_name, raw_crop, variety, arr_date, modal
        )
        commodities_list.append(
            MandiCommodity(
                crop=localized_crop,
                raw_crop=raw_crop,
                variety=variety,
                market=m_name,
                arrival_date=arr_date,
                min_price=min_p,
                max_price=max_p,
                modal_price=modal,
                prev_modal_price=prev_modal,
                unit="₹ / Quintal",
                trend=trend,
                change_pct=change_pct,
            )
        )
        raw_to_cache.append(
            {
                "raw_crop": raw_crop,
                "crop": raw_crop,
                "variety": variety,
                "market": m_name,
                "arrival_date": arr_date,
                "min_price": min_p,
                "max_price": max_p,
                "modal_price": modal,
                "prev_modal_price": prev_modal,
                "unit": "₹ / Quintal",
                "trend": trend,
                "change_pct": change_pct,
            }
        )

    if archive_records and not used_archive_as_live:
        sorted_arch = sorted(
            archive_records,
            key=lambda rec: _parse_date_sortable(_rec_val(rec, "arrival_date", "Arrival_Date")),
            reverse=True,
        )
        for ar in sorted_arch:
            try:
                modal_v = int(float(_rec_val(ar, "modal_price", "Modal_Price") or 0))
                min_r = _rec_val(ar, "min_price", "Min_Price")
                max_r = _rec_val(ar, "max_price", "Max_Price")
                min_v = int(float(min_r)) if min_r else None
                max_v = int(float(max_r)) if max_r else None
            except (ValueError, TypeError):
                continue
            _append_supplemental_lot(
                _rec_val(ar, "commodity", "Commodity") or "Unknown",
                _rec_val(ar, "market", "Market") or canonical_district,
                _rec_val(ar, "variety", "Variety") or "Standard",
                _rec_val(ar, "arrival_date", "Arrival_Date"),
                modal_v,
                min_v,
                max_v,
            )

    if hist_rows:
        # Restrict Postgres supplement to recent arrival window (within 14 days of newest lot)
        newest_iso = _parse_date_sortable(latest_date or (hist_rows[0].arrival_date or ""))
        cutoff_iso = ""
        if newest_iso:
            try:
                cutoff_iso = (datetime.strptime(newest_iso, "%Y-%m-%d") - timedelta(days=14)).strftime("%Y-%m-%d")
            except ValueError:
                cutoff_iso = ""
        for hr in hist_rows:
            arr_d = hr.arrival_date or ""
            iso_d = _parse_date_sortable(arr_d)
            if cutoff_iso and iso_d and iso_d < cutoff_iso:
                continue
            _append_supplemental_lot(
                hr.commodity or "Unknown",
                hr.market or canonical_district,
                hr.variety or "Standard",
                arr_d,
                int(hr.modal_price or 0),
                hr.min_price,
                hr.max_price,
            )

    def _persist_mandi_background(target_db: Session, close_db: bool = False) -> None:
        try:
            existing_rows = (
                target_db.query(
                    MandiPriceHistory.market,
                    MandiPriceHistory.commodity,
                    MandiPriceHistory.variety,
                    MandiPriceHistory.arrival_date,
                )
                .filter(MandiPriceHistory.district == canonical_district)
                .order_by(MandiPriceHistory.id.desc())
                .limit(600)
                .all()
            )
            existing_keys = {(r[0], r[1], r[2], r[3]) for r in existing_rows}
            for item in staged_hist_rows[:250]:
                k = (item["market"], item["commodity"], item["variety"], item["arrival_date"])
                if k not in existing_keys:
                    existing_keys.add(k)
                    target_db.add(
                        MandiPriceHistory(
                            district=canonical_district,
                            market=item["market"],
                            commodity=item["commodity"],
                            variety=item["variety"],
                            arrival_date=item["arrival_date"],
                            min_price=item["min_price"],
                            max_price=item["max_price"],
                            modal_price=item["modal_price"],
                            fetched_at=now_utc,
                        )
                    )

            cache_entry = (
                target_db.query(MandiPriceCache)
                .filter(MandiPriceCache.district.ilike(canonical_district))
                .first()
            )
            if not cache_entry:
                cache_entry = MandiPriceCache(district=canonical_district)
                target_db.add(cache_entry)
            cache_entry.district = canonical_district
            cache_entry.market = market_name
            cache_entry.record_count = len(raw_to_cache)
            cache_entry.last_api_arrival_date = latest_date
            cache_entry.commodities_json = json.dumps(raw_to_cache, ensure_ascii=False)
            cache_entry.updated_at = now_utc
            target_db.commit()
        except Exception:
            try:
                target_db.rollback()
            except Exception:
                pass
        finally:
            if close_db:
                try:
                    target_db.close()
                except Exception:
                    pass

    if raw_to_cache:
        if "PYTEST_CURRENT_TEST" in os.environ:
            _persist_mandi_background(db, close_db=False)
        else:
            threading.Thread(
                target=_persist_mandi_background,
                args=(SessionLocal(), True),
                daemon=True,
            ).start()

    filtered_list, avail_markets = _apply_market_filter(commodities_list)
    return MandiResponse(
        district=dist_loc,
        market=market_name,
        selected_market=market_filter,
        available_markets=avail_markets,
        last_updated=latest_date or now_utc.strftime("%d/%m/%Y"),
        commodities=filtered_list,
        history_series=_series_from_history_rows(hist_rows, lang),
        data_source=(
            "data.gov.in (Agmarknet Variety-wise Live API)"
            if used_archive_as_live
            else "data.gov.in (Agmarknet Live API)"
        ),
        is_live=True,
    )


def _nearest_district_from_coords(lat: float, lon: float) -> Tuple[str, Dict]:
    best_key = "nashik"
    best_meta = MAHARASHTRA_DISTRICTS["nashik"]
    best_d2 = float("inf")
    for k, meta in MAHARASHTRA_DISTRICTS.items():
        dlat = meta["lat"] - lat
        dlon = (meta["lon"] - lon) * math.cos(math.radians(lat))
        d2 = dlat * dlat + dlon * dlon
        if d2 < best_d2:
            best_d2 = d2
            best_key = k
            best_meta = meta
    return best_key, best_meta


def _reverse_geocode_locality(lat: float, lon: float, dist_loc: str, lang: str) -> str:
    """Resolve town/taluka/city label from exact GPS coordinates via BigDataCloud free endpoint."""
    cache_key = f"{round(lat, 3)}:{round(lon, 3)}:{lang}"
    now_ts = time.time()
    if cache_key in _GEOCODE_CACHE:
        ts, cached_label = _GEOCODE_CACHE[cache_key]
        if now_ts - ts < 86400:
            return cached_label
    try:
        url = (
            f"https://api.bigdatacloud.net/data/reverse-geocode-client"
            f"?latitude={lat}&longitude={lon}&localityLanguage={lang}"
        )
        req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
        with urllib.request.urlopen(req, timeout=2.2) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        locality = (data.get("locality") or data.get("city") or "").strip()
        city = (data.get("city") or "").strip()
        parts = [p for p in [locality, city if city and city != locality else "", dist_loc] if p]
        # Keep concise: "<Town/Area>, <District>" without duplicates
        clean_parts: List[str] = []
        for p in parts:
            if not any(p.lower() in existing.lower() or existing.lower() in p.lower() for existing in clean_parts):
                clean_parts.append(p)
        label = ", ".join(clean_parts[:2]) if clean_parts else dist_loc
        _bounded_cache_set(_GEOCODE_CACHE, cache_key, (now_ts, label))
        return label
    except Exception:
        return dist_loc


def _geocode_maharashtra_taluka(
    taluka: str, district_key: str, district_meta: Dict
) -> Optional[Tuple[float, float, str]]:
    """Resolve exact coordinates for a Maharashtra village/taluka/town within ~1.3 deg of its district HQ."""
    clean_taluka = (taluka or "").strip()
    if not clean_taluka or len(clean_taluka) < 2:
        return None
    cache_key = f"{district_key}:{clean_taluka.lower()}"
    if cache_key in _TALUKA_GEO_CACHE:
        return _TALUKA_GEO_CACHE[cache_key]

    parts = [p.strip() for p in clean_taluka.split(",") if p.strip()]
    search_candidates = [parts[0]] if parts else [clean_taluka]
    if len(parts) > 1:
        search_candidates.append(parts[-1])

    # 1. Try Open-Meteo Geocoding first for each candidate town/taluka name
    for cand_name in search_candidates:
        try:
            url = (
                f"https://geocoding-api.open-meteo.com/v1/search?"
                f"{urllib.parse.urlencode({'name': cand_name, 'count': 8, 'language': 'en', 'format': 'json'})}"
            )
            req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
            with urllib.request.urlopen(req, timeout=2.2) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            for item in data.get("results", []):
                if item.get("country_code") != "IN":
                    continue
                admin1 = (item.get("admin1") or "").lower()
                if "maharashtra" not in admin1:
                    continue
                cand_lat = float(item["latitude"])
                cand_lon = float(item["longitude"])
                if abs(cand_lat - district_meta["lat"]) <= 1.3 and abs(cand_lon - district_meta["lon"]) <= 1.3:
                    label = clean_taluka if cand_name == parts[0] else (item.get("name") or cand_name).strip()
                    resolved = (cand_lat, cand_lon, label)
                    _bounded_cache_set(_TALUKA_GEO_CACHE, cache_key, resolved)
                    return resolved
        except Exception:
            pass

    # 2. Fallback: OpenStreetMap Nominatim (resolves small Gram Panchayats/villages like Hiwarkhed, Morshi)
    queries = [f"{clean_taluka}, {district_meta['name']}, Maharashtra, India"]
    if len(parts) > 1:
        queries.append(f"{parts[0]}, {district_meta['name']}, Maharashtra, India")
    for q in queries:
        try:
            url = (
                f"https://nominatim.openstreetmap.org/search?"
                f"{urllib.parse.urlencode({'q': q, 'format': 'json', 'limit': 5, 'countrycodes': 'in'})}"
            )
            req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0 (agri-advisory)"})
            with urllib.request.urlopen(req, timeout=2.5) as resp:
                items = json.loads(resp.read().decode("utf-8"))
            for item in items:
                cand_lat = float(item["lat"])
                cand_lon = float(item["lon"])
                if abs(cand_lat - district_meta["lat"]) <= 1.3 and abs(cand_lon - district_meta["lon"]) <= 1.3:
                    resolved = (cand_lat, cand_lon, parts[0] if parts else clean_taluka)
                    _bounded_cache_set(_TALUKA_GEO_CACHE, cache_key, resolved)
                    return resolved
        except Exception:
            pass

    return None


@router.get("/districts")
def get_maharashtra_districts():
    """Returns all 36 Maharashtra districts with coordinates, rainfall baseline, and trilingual names."""
    return {"total": len(MAHARASHTRA_DISTRICTS), "districts": list_all_districts()}


@router.get("/talukas")
def get_district_talukas(district: str = Query(..., description="Maharashtra District Name")):
    """Returns all talukas (tehsils / sub-districts) within the requested Maharashtra district."""
    canonical_name, talukas = list_talukas_for_district(district)
    return {"district": canonical_name, "total": len(talukas), "talukas": talukas}


@router.get("/villages")
def get_taluka_villages(
    district: str = Query(..., description="Maharashtra District Name"),
    taluka: str = Query(..., description="Maharashtra Taluka / Sub-district Name"),
    q: Optional[str] = Query(None, description="Optional village filter query"),
):
    """Returns villages/towns within the requested Maharashtra district and taluka."""
    canonical_name, _ = list_talukas_for_district(district)
    villages = list_villages_for_taluka(district, taluka, query=q)
    return {
        "district": canonical_name,
        "taluka": taluka,
        "total": len(villages),
        "villages": villages,
    }


@router.get("/weather", response_model=WeatherResponse)
def get_district_weather(
    district: str = Query("Nashik", description="Maharashtra District Name"),
    taluka: Optional[str] = Query(None, description="Optional Taluka / Sub-district name"),
    village: Optional[str] = Query(None, description="Optional Village / Town name"),
    lat: Optional[float] = Query(None, description="Optional GPS latitude"),
    lon: Optional[float] = Query(None, description="Optional GPS longitude"),
    lang: Optional[str] = Query(None),
    force_refresh: bool = Query(False, description="Bypass 3m memory cache"),
    accept_language: Optional[str] = Header(None),
):
    resolved_lang = _resolve_lang(accept_language, lang)
    location_label: Optional[str] = None
    detected_taluka: Optional[str] = taluka.strip() if taluka and taluka.strip() else None
    detected_village: Optional[str] = village.strip() if village and village.strip() else None

    if lat is not None and lon is not None:
        key, meta = _nearest_district_from_coords(lat, lon)
        dist_loc = meta.get(resolved_lang, meta["name"])
        target_lat, target_lon = round(lat, 4), round(lon, 4)
        area_label = dist_loc
    else:
        key, meta = get_district_meta(district)
        dist_loc = meta.get(resolved_lang, meta["name"])
        target_lat = meta["lat"]
        target_lon = meta["lon"]
        area_label = dist_loc
        if detected_village or detected_taluka:
            place_match = geocode_maharashtra_place(
                meta,
                taluka=detected_taluka,
                village=detected_village,
            )
            if place_match:
                target_lat, target_lon, resolved_name = place_match
            else:
                resolved_name = detected_village or detected_taluka or ""
            label_parts = [p for p in [detected_village, detected_taluka, dist_loc] if p]
            dedup_parts: List[str] = []
            for p in label_parts:
                if not any(p.lower() == x.lower() for x in dedup_parts):
                    dedup_parts.append(p)
            area_label = ", ".join(dedup_parts) if dedup_parts else (resolved_name or dist_loc)

    canonical_district = meta["name"]
    cache_key = f"{key}:{round(target_lat, 3)}:{round(target_lon, 3)}:{resolved_lang}:{(detected_taluka or '').lower()}:{(detected_village or '').lower()}"
    now_ts = time.time()
    if not force_refresh and cache_key in _WEATHER_CACHE:
        entry = _WEATHER_CACHE[cache_key]
        if now_ts - entry["timestamp"] < WEATHER_CACHE_TTL_SECONDS:
            return entry["data"]

    location_label = area_label
    live_res: Optional[WeatherResponse] = None

    if lat is not None and lon is not None:
        # Run GPS reverse-geocoding and primary Open-Meteo fetch concurrently for sub-second response
        with ThreadPoolExecutor(max_workers=2) as pool:
            rev_fut = pool.submit(
                reverse_geocode_maharashtra_gps, target_lat, target_lon, dist_loc, resolved_lang, key
            )
            meteo_fut = pool.submit(
                _fetch_open_meteo_live,
                target_lat,
                target_lon,
                dist_loc,
                resolved_lang,
                canonical_district,
                None,
            )
            try:
                rev = rev_fut.result(timeout=2.8)
                location_label = rev["label"]
                detected_taluka = rev.get("taluka") or None
                detected_village = rev.get("village") or None
            except Exception:
                location_label = dist_loc
            try:
                live_res = meteo_fut.result(timeout=4.8)
                if live_res:
                    live_res.location_label = location_label
            except Exception:
                live_res = None
    else:
        # 1. Primary: Live Open-Meteo ECMWF/Best-Match API
        try:
            live_res = _fetch_open_meteo_live(
                target_lat,
                target_lon,
                dist_loc,
                lang=resolved_lang,
                canonical_district=canonical_district,
                location_label=location_label,
            )
        except Exception:
            live_res = None

    if live_res:
        live_res.detected_taluka = detected_taluka
        live_res.detected_village = detected_village
        _bounded_cache_set(_WEATHER_CACHE, cache_key, {"timestamp": now_ts, "data": live_res})
        return live_res

    # 2. Secondary: MET Norway ECMWF Live Forecast (zero API key)
    try:
        met_res = _fetch_met_no_live(
            target_lat,
            target_lon,
            dist_loc,
            lang=resolved_lang,
            canonical_district=canonical_district,
            location_label=location_label,
        )
        if met_res:
            met_res.detected_taluka = detected_taluka
            met_res.detected_village = detected_village
            _bounded_cache_set(_WEATHER_CACHE, cache_key, {"timestamp": now_ts, "data": met_res})
            return met_res
    except Exception:
        pass

    # 3. Tertiary: OpenWeatherMap Live API
    try:
        ow_res = _fetch_openweather_fallback(
            target_lat,
            target_lon,
            dist_loc,
            lang=resolved_lang,
            canonical_district=canonical_district,
            location_label=location_label,
        )
        if ow_res:
            ow_res.detected_taluka = detected_taluka
            ow_res.detected_village = detected_village
            _bounded_cache_set(_WEATHER_CACHE, cache_key, {"timestamp": now_ts, "data": ow_res})
            return ow_res
    except Exception:
        pass

    # 3. Strict Honest Offline Fallback — zero fabricated numbers!
    err_adv = (
        "थेट हवामान सेवा सध्या अनुपलब्ध आहे. कृपया काही वेळानंतर पुन्हा प्रयत्न करा."
        if resolved_lang == "mr"
        else (
            "लाइव मौसम सेवा वर्तमान में अनुपलब्ध है। कृपया थोड़ी देर बाद पुनः प्रयास करें।"
            if resolved_lang == "hi"
            else "Live weather service temporarily unavailable. Please retry shortly."
        )
    )
    return WeatherResponse(
        district=dist_loc,
        canonical_district=canonical_district,
        detected_taluka=detected_taluka,
        detected_village=detected_village,
        location_label=location_label or dist_loc,
        latitude=target_lat,
        longitude=target_lon,
        current=None,
        spray_advisory=err_adv,
        agro_alerts=None,
        forecast_7day=[],
        hourly_24h=[],
        data_source="Service Temporarily Offline",
        last_updated=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        is_live=False,
    )


@router.get("/mandi", response_model=MandiResponse)
def get_mandi_prices(
    district: str = Query("Nashik", description="Maharashtra APMC District"),
    market: Optional[str] = Query(None, description="Optional APMC Market / Taluka filter"),
    lang: Optional[str] = Query(None),
    force_refresh: bool = Query(False, description="Bypass 20m memory cache"),
    accept_language: Optional[str] = Header(None),
    db: Session = Depends(get_db),
):
    resolved_lang = _resolve_lang(accept_language, lang)
    d_key = resolve_district_key(district) or district.lower().strip()
    m_key = (market or "all").strip().lower()

    cache_key = f"{d_key}:{m_key}:{resolved_lang}"
    now_ts = time.time()
    if not force_refresh and cache_key in _MANDI_CACHE:
        entry = _MANDI_CACHE[cache_key]
        if now_ts - entry["timestamp"] < CACHE_TTL_SECONDS:
            return entry["data"]

    try:
        mandi_res = _fetch_agmarknet_mandi(district, db=db, lang=resolved_lang, market_filter=market)
        if mandi_res.is_live and len(mandi_res.commodities) > 0:
            _bounded_cache_set(_MANDI_CACHE, cache_key, {"timestamp": now_ts, "data": mandi_res})
        return mandi_res
    except Exception as e:
        _, meta = get_district_meta(district)
        dist_loc = meta.get(resolved_lang, meta["name"])
        market_suffix = (
            "APMC बाजार समिती"
            if resolved_lang == "mr"
            else ("APMC कृषि मंडी" if resolved_lang == "hi" else "APMC Market")
        )
        return MandiResponse(
            district=dist_loc,
            market=f"{dist_loc} {market_suffix}",
            selected_market=market,
            available_markets=[],
            last_updated="Unavailable",
            commodities=[],
            history_series=[],
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=False,
            message=f"Live market data unavailable for {dist_loc}. Connection error: {str(e)[:60]}",
            instructions="Ensure network connectivity and valid DATA_GOV_API_KEY.",
        )
