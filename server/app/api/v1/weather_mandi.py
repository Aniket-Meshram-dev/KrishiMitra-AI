import math
import time
import urllib.request
import urllib.parse
import json
from datetime import datetime, timezone
from typing import Optional, List, Dict, Tuple
from fastapi import APIRouter, Query, Header, Depends
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.core.config import settings
from server.app.core.maharashtra_districts import (
    MAHARASHTRA_DISTRICTS,
    resolve_district_key,
    get_district_meta,
    list_all_districts,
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

# In-memory caches with 20-min (1200s) TTL
_WEATHER_CACHE: Dict[str, Dict] = {}
_MANDI_CACHE: Dict[str, Dict] = {}
CACHE_TTL_SECONDS = 1200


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
    "Mango": {"mr": "आंबा", "hi": "आम", "en": "Mango"},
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
    lat: float, lon: float, dist_loc: str, lang: str = "en"
) -> Optional[WeatherResponse]:
    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={lat}&longitude={lon}&"
        f"current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,"
        f"precipitation,weather_code,cloud_cover,surface_pressure,wind_speed_10m&"
        f"hourly=temperature_2m,relative_humidity_2m,precipitation_probability,weather_code,wind_speed_10m&"
        f"daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,"
        f"precipitation_probability_max,uv_index_max,wind_speed_10m_max,et0_fao_evapotranspiration&"
        f"forecast_days=7&timezone=Asia%2FKolkata"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
    with urllib.request.urlopen(req, timeout=6.0) as resp:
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
    pressure = current.get("surface_pressure")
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

    today_uv = forecast_list[0].uv_index_max if forecast_list else None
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
        data_source="Live (Open-Meteo Weather API)",
        last_updated=now_iso,
        is_live=True,
    )


def _fetch_openweather_fallback(
    lat: float, lon: float, dist_loc: str, lang: str = "en"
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
            for r in rows[-60:]
        ]
    except Exception:
        return []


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
            return (
                db.query(MandiPriceHistory)
                .filter(MandiPriceHistory.district == canonical_district)
                .all()
            )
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
                if cached_entry and cached_entry.commodities_json and cached_entry.record_count > 0:
                    break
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

    # Query Agmarknet across district aliases (handles renamed Maharashtra districts)
    resource_id = "9ef84268-d588-465a-a308-a864a43d0070"
    records = None
    connection_succeeded = False

    for alias in aliases:
        params = {
            "api-key": api_key,
            "format": "json",
            "offset": 0,
            "limit": 200,
            "filters[state]": "Maharashtra",
            "filters[district]": alias,
        }
        url = f"https://api.data.gov.in/resource/{resource_id}?{urllib.parse.urlencode(params)}"
        for attempt in range(2):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/2.0"})
                with urllib.request.urlopen(req, timeout=8.0) as resp:
                    if resp.status == 200:
                        connection_succeeded = True
                        raw_payload = json.loads(resp.read().decode("utf-8"))
                        fetched = raw_payload.get("records", [])
                        if fetched:
                            records = fetched
                            break
            except Exception:
                if attempt == 0:
                    time.sleep(0.3)
        if records:
            break

    if not connection_succeeded and records is None:
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp
        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="Unavailable",
            commodities=[],
            history_series=_series_from_history_rows(_load_district_history(), lang),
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
            history_series=_series_from_history_rows(_load_district_history(), lang),
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=True,
            message=msg_map.get(lang, msg_map["en"]),
        )

    commodities_list: List[MandiCommodity] = []
    raw_to_cache: List[Dict] = []
    latest_date = ""

    # Single bulk SQL query for this district's history instead of N+1 round-trips
    hist_rows = _load_district_history()
    hist_by_exact, hist_by_key, hist_by_crop = _build_history_indices(hist_rows)

    # Sort descending by arrival_date so the freshest market records win on deduplication
    sorted_records = sorted(
        records,
        key=lambda rec: _parse_date_sortable((rec.get("arrival_date") or "").strip()),
        reverse=True,
    )
    seen_entries = set()
    now_utc = datetime.now(timezone.utc)

    for r in sorted_records:
        raw_crop = (r.get("commodity") or "Unknown").strip()
        localized_crop = _localize_crop(raw_crop, lang)
        variety = (r.get("variety") or "Standard").strip()
        m_name = (r.get("market") or canonical_district).strip()
        arr_date = (r.get("arrival_date") or "").strip()

        dedupe_key = (m_name.lower(), raw_crop.lower(), variety.lower())
        if dedupe_key in seen_entries:
            continue
        seen_entries.add(dedupe_key)

        if arr_date and _parse_date_sortable(arr_date) > _parse_date_sortable(latest_date):
            latest_date = arr_date

        try:
            modal = int(float(r.get("modal_price", 0)))
            min_p = int(float(r.get("min_price", 0))) if r.get("min_price") else None
            max_p = int(float(r.get("max_price", 0))) if r.get("max_price") else None
        except (ValueError, TypeError):
            continue

        if modal <= 0:
            continue

        # In-memory staged upsert into MandiPriceHistory (single commit after loop)
        if arr_date:
            exact_key = (m_name, raw_crop, variety, arr_date)
            existing_hist = hist_by_exact.get(exact_key)
            if existing_hist:
                existing_hist.min_price = min_p
                existing_hist.max_price = max_p
                existing_hist.modal_price = modal
                existing_hist.fetched_at = now_utc
            else:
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
                db.add(new_hist)
                hist_by_exact[exact_key] = new_hist
                hist_rows.append(new_hist)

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

    # Single bulk DB commit for both MandiPriceHistory and MandiPriceCache
    if raw_to_cache:
        try:
            cache_entry = (
                db.query(MandiPriceCache)
                .filter(MandiPriceCache.district.ilike(canonical_district))
                .first()
            )
            if not cache_entry:
                cache_entry = MandiPriceCache(district=canonical_district)
                db.add(cache_entry)
            cache_entry.district = canonical_district
            cache_entry.market = market_name
            cache_entry.record_count = len(raw_to_cache)
            cache_entry.last_api_arrival_date = latest_date
            cache_entry.commodities_json = json.dumps(raw_to_cache, ensure_ascii=False)
            cache_entry.updated_at = now_utc
            db.commit()
        except Exception:
            db.rollback()

    filtered_list, avail_markets = _apply_market_filter(commodities_list)
    return MandiResponse(
        district=dist_loc,
        market=market_name,
        selected_market=market_filter,
        available_markets=avail_markets,
        last_updated=latest_date or now_utc.strftime("%d/%m/%Y"),
        commodities=filtered_list,
        history_series=_series_from_history_rows(hist_rows, lang),
        data_source="data.gov.in (Agmarknet Live API)",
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


@router.get("/districts")
def get_maharashtra_districts():
    """Returns all 36 Maharashtra districts with coordinates, rainfall baseline, and trilingual names."""
    return {"total": len(MAHARASHTRA_DISTRICTS), "districts": list_all_districts()}


@router.get("/weather", response_model=WeatherResponse)
def get_district_weather(
    district: str = Query("Nashik", description="Maharashtra District Name"),
    lat: Optional[float] = Query(None, description="Optional GPS latitude"),
    lon: Optional[float] = Query(None, description="Optional GPS longitude"),
    lang: Optional[str] = Query(None),
    force_refresh: bool = Query(False, description="Bypass 20m memory cache"),
    accept_language: Optional[str] = Header(None),
):
    resolved_lang = _resolve_lang(accept_language, lang)
    if lat is not None and lon is not None:
        key, meta = _nearest_district_from_coords(lat, lon)
        dist_loc = meta.get(resolved_lang, meta["name"])
        target_lat, target_lon = lat, lon
    else:
        key, meta = get_district_meta(district)
        dist_loc = meta.get(resolved_lang, meta["name"])
        target_lat = meta["lat"]
        target_lon = meta["lon"]

    cache_key = f"{key}:{round(target_lat, 2)}:{round(target_lon, 2)}:{resolved_lang}"
    now_ts = time.time()
    if not force_refresh and cache_key in _WEATHER_CACHE:
        entry = _WEATHER_CACHE[cache_key]
        if now_ts - entry["timestamp"] < CACHE_TTL_SECONDS:
            return entry["data"]

    # 1. Primary: Live Open-Meteo API (Real 7-day, hourly, UV, pressure, ET0, WMO weather codes)
    try:
        live_res = _fetch_open_meteo_live(target_lat, target_lon, dist_loc, lang=resolved_lang)
        if live_res:
            _WEATHER_CACHE[cache_key] = {"timestamp": now_ts, "data": live_res}
            return live_res
    except Exception:
        pass

    # 2. Secondary: OpenWeatherMap Live API
    try:
        ow_res = _fetch_openweather_fallback(target_lat, target_lon, dist_loc, lang=resolved_lang)
        if ow_res:
            _WEATHER_CACHE[cache_key] = {"timestamp": now_ts, "data": ow_res}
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
        _MANDI_CACHE[cache_key] = {"timestamp": now_ts, "data": mandi_res}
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
