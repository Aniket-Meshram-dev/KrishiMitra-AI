import time
import urllib.request
import urllib.parse
import json
from datetime import datetime, timezone
from typing import Optional, List, Dict
from fastapi import APIRouter, Query, Header, Depends
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.models.mandi import MandiPriceCache
from server.app.core.config import settings
from server.app.schemas.weather_mandi import (
    WeatherResponse, WeatherCurrent, DayForecast,
    MandiResponse, MandiCommodity
)

router = APIRouter(prefix="/weather-mandi", tags=["Weather & Mandi Advisory"])

# In-memory caches with 30-min (1800s) TTL
_WEATHER_CACHE: Dict[str, Dict] = {}
_MANDI_CACHE: Dict[str, Dict] = {}
CACHE_TTL_SECONDS = 1800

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

CROP_NAMES = {
    "Tomato": {"mr": "टोमॅटो", "hi": "टमाटर", "en": "Tomato"},
    "Grapes": {"mr": "द्राक्ष", "hi": "अंगूर", "en": "Grapes"},
    "Onion": {"mr": "कांदा", "hi": "प्याज", "en": "Onion"},
    "Maize": {"mr": "मका", "hi": "मक्का", "en": "Maize"},
    "Sugarcane": {"mr": "ऊस", "hi": "गन्ना", "en": "Sugarcane"},
    "Pomegranate": {"mr": "डाळिंब", "hi": "अनार", "en": "Pomegranate"},
    "Potato": {"mr": "बटाटा", "hi": "आलू", "en": "Potato"},
    "Soybean": {"mr": "सोयाबीन", "hi": "सोयाबीन", "en": "Soybean"},
    "Turmeric": {"mr": "हळद", "hi": "हल्दी", "en": "Turmeric"},
    "Chickpea": {"mr": "हरभरा", "hi": "चना", "en": "Chickpea"},
    "Orange": {"mr": "संत्रा", "hi": "संतरा", "en": "Orange"},
    "Cotton": {"mr": "कापूस", "hi": "कपास", "en": "Cotton"},
    "Wheat": {"mr": "गहू", "hi": "गेहूं", "en": "Wheat"},
}

DISTRICT_NAMES = {
    "Nashik": {"mr": "नाशिक", "hi": "नासिक", "en": "Nashik"},
    "Pune": {"mr": "पुणे", "hi": "पुणे", "en": "Pune"},
    "Kolhapur": {"mr": "कोल्हापूर", "hi": "कोल्हापुर", "en": "Kolhapur"},
    "Sangli": {"mr": "सांगली", "hi": "सांगली", "en": "Sangli"},
    "Solapur": {"mr": "सोलापूर", "hi": "सोलापुर", "en": "Solapur"},
    "Nagpur": {"mr": "नागपूर", "hi": "नागपुर", "en": "Nagpur"},
    "Chhatrapati Sambhajinagar": {"mr": "छत्रपती संभाजीनगर", "hi": "छत्रपति संभाजीनगर", "en": "Chhatrapati Sambhajinagar"},
    "Jalgaon": {"mr": "जळगाव", "hi": "जलगांव", "en": "Jalgaon"},
    "Amravati": {"mr": "अमरावती", "hi": "अमरावती", "en": "Amravati"},
    "Ahmednagar": {"mr": "अहमदनगर", "hi": "अहमदनगर", "en": "Ahmednagar"},
}

DISTRICT_COORDINATES = {
    "nashik": (19.9975, 73.7898),
    "pune": (18.5204, 73.8567),
    "kolhapur": (16.7050, 74.2433),
    "sangli": (16.8524, 74.5815),
    "solapur": (17.6599, 75.9064),
    "nagpur": (21.1458, 79.0882),
    "chhatrapati sambhajinagar": (19.8762, 75.3433),
    "jalgaon": (21.0077, 75.5626),
    "amravati": (20.9320, 77.7523),
    "ahmednagar": (19.0948, 74.7480),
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
    "Sun": {"mr": "रवि", "hi": "रवि", "en": "Sun"}
}

CONDITION_NAMES = {
    "Clear": {"mr": "निरभ्र आकाश", "hi": "साफ मौसम", "en": "Clear"},
    "Sunny": {"mr": "सूर्यप्रकाश / निरभ्र", "hi": "धूप / साफ", "en": "Sunny"},
    "Clouds": {"mr": "ढगाळ", "hi": "बादल", "en": "Cloudy"},
    "Partly Cloudy": {"mr": "अंशतः ढगाळ", "hi": "आंशिक बादल", "en": "Partly Cloudy"},
    "Rain": {"mr": "पाऊस", "hi": "बारिश", "en": "Rain"},
    "Light Rain": {"mr": "हलका पाऊस", "hi": "हल्की बारिश", "en": "Light Rain"},
    "Thunderstorm": {"mr": "वादळी पाऊस", "hi": "गरज के साथ बारिश", "en": "Thunderstorm"},
    "Drizzle": {"mr": "रिमझिम पाऊस", "hi": "बूंदाबांदी", "en": "Drizzle"},
    "Mist": {"mr": "धुके", "hi": "कोहरा", "en": "Mist"},
    "Haze": {"mr": "धुरकट", "hi": "धुंध", "en": "Haze"},
}

def _derive_spray_advisory(max_rain: int, wind: float, humidity: int, dist_loc: str, lang: str) -> str:
    if lang == "mr":
        if max_rain > 40:
            return f"{dist_loc} परिसरात पाऊस पडण्याची शक्यता ({max_rain}%) असल्याने कीटकनाशक फवारणी पुढे ढकलावी."
        elif wind > 18:
            return f"{dist_loc} परिसरात वाऱ्याचा वेग जास्त ({wind:.1f} किमी/तास) असल्याने शांत वातावरणात फवारणी करावी."
        elif humidity > 75:
            return f"हवेतील आर्द्रता जास्त ({humidity}%) असल्याने बुरशीजन्य रोगांचा प्रादुर्भाव होऊ शकतो; पिकांची पाहणी करावी."
        else:
            return f"{dist_loc} परिसरात हवामान अनुकूल असून कृषी कामे, सिंचन आणि फवारणी करता येईल."
    elif lang == "hi":
        if max_rain > 40:
            return f"{dist_loc} में वर्षा की संभावना ({max_rain}%) होने के कारण कीटनाशक छिड़काव स्थगित करें।"
        elif wind > 18:
            return f"{dist_loc} में हवा की गति तेज ({wind:.1f} किमी/घंटा) है। शांत मौसम में ही छिड़काव करें।"
        elif humidity > 75:
            return f"हवा में नमी अधिक ({humidity}%) है। फफूंद जनित रोगों की संभावना बढ़ सकती है।"
        else:
            return f"{dist_loc} में मौसम कृषि कार्यों, सिंचाई और छिड़काव के लिए अनुकूल है।"
    else:
        if max_rain > 40:
            return f"Rain likely in {dist_loc} ({max_rain}% probability). Delay foliar spray to avoid chemical wash-off."
        elif wind > 18:
            return f"Wind speed ({wind:.1f} km/h) is high in {dist_loc}. Wait for calm conditions before spraying."
        elif humidity > 75:
            return f"High relative humidity ({humidity}%). Monitor fields closely for potential fungal outbreaks."
        else:
            return f"Weather conditions in {dist_loc} are favorable for agricultural operations, irrigation, and foliar spray."

def _fetch_openweather_live(lat: float, lon: float, district_title: str, lang: str = "en") -> Optional[WeatherResponse]:
    api_key = settings.OPENWEATHER_API_KEY
    if not api_key:
        return None

    # 1. Fetch current weather
    cur_url = f"https://api.openweathermap.org/data/2.5/weather?lat={lat}&lon={lon}&appid={api_key}&units=metric"
    req_cur = urllib.request.Request(cur_url, headers={"User-Agent": "KrishiMitra-AI/1.0"})
    with urllib.request.urlopen(req_cur, timeout=4.0) as resp:
        cur_data = json.loads(resp.read().decode("utf-8"))

    temp = float(cur_data.get("main", {}).get("temp", 28.0))
    feels_like = float(cur_data.get("main", {}).get("feels_like", temp))
    humidity = int(cur_data.get("main", {}).get("humidity", 60))
    wind = float(cur_data.get("wind", {}).get("speed", 3.0)) * 3.6  # m/s to km/h
    cond_main = cur_data.get("weather", [{}])[0].get("main", "Clear")
    icon_code = cur_data.get("weather", [{}])[0].get("icon", "01d")

    # Map icon code to lucide icon string
    icon_map = {
        "01d": "sun", "01n": "moon", "02d": "cloud-sun", "02n": "cloud-moon",
        "03d": "cloud", "03n": "cloud", "04d": "cloud", "04n": "cloud",
        "09d": "cloud-rain", "10d": "cloud-rain", "11d": "cloud-lightning",
        "13d": "snowflake", "50d": "cloud"
    }
    icon = icon_map.get(icon_code, "sun")
    cond_loc = CONDITION_NAMES.get(cond_main, {}).get(lang, cond_main)

    # 2. Fetch 5-day / 3-hour forecast
    f_url = f"https://api.openweathermap.org/data/2.5/forecast?lat={lat}&lon={lon}&appid={api_key}&units=metric"
    req_f = urllib.request.Request(f_url, headers={"User-Agent": "KrishiMitra-AI/1.0"})
    with urllib.request.urlopen(req_f, timeout=4.0) as resp_f:
        f_data = json.loads(resp_f.read().decode("utf-8"))

    # Aggregate by day
    daily_buckets: Dict[str, Dict] = {}
    for item in f_data.get("list", []):
        dt_txt = item.get("dt_txt", "")
        if not dt_txt:
            continue
        day_str = dt_txt.split(" ")[0]
        t_val = item.get("main", {}).get("temp", temp)
        pop = int(float(item.get("pop", 0.0)) * 100)
        c_item = item.get("weather", [{}])[0].get("main", "Clear")

        if day_str not in daily_buckets:
            daily_buckets[day_str] = {
                "temps": [t_val],
                "rain_prob": pop,
                "cond": c_item
            }
        else:
            daily_buckets[day_str]["temps"].append(t_val)
            if pop > daily_buckets[day_str]["rain_prob"]:
                daily_buckets[day_str]["rain_prob"] = pop

    forecast_items: List[DayForecast] = []
    sorted_days = sorted(list(daily_buckets.keys()))[:7]
    for idx, d_key in enumerate(sorted_days):
        b = daily_buckets[d_key]
        high_t = max(b["temps"])
        low_t = min(b["temps"])
        base_label = "Today" if idx == 0 else ("Tomorrow" if idx == 1 else datetime.strptime(d_key, "%Y-%m-%d").strftime("%a"))
        loc_label = DAY_NAMES.get(base_label, {}).get(lang, base_label)
        loc_cond = CONDITION_NAMES.get(b["cond"], {}).get(lang, b["cond"])

        forecast_items.append(
            DayForecast(
                day=loc_label,
                max_temp=round(high_t, 1),
                min_temp=round(low_t, 1),
                rain_prob=b["rain_prob"],
                condition=loc_cond
            )
        )

    dist_loc = DISTRICT_NAMES.get(district_title, {}).get(lang, district_title)
    max_rain = forecast_items[0].rain_prob if forecast_items else 0
    spray_adv = _derive_spray_advisory(max_rain, wind, humidity, dist_loc, lang)

    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    return WeatherResponse(
        district=dist_loc,
        current=WeatherCurrent(
            temp=round(temp, 1),
            feels_like=round(feels_like, 1),
            humidity=humidity,
            wind_speed_kmh=round(wind, 1),
            condition=cond_loc,
            icon=icon
        ),
        spray_advisory=spray_adv,
        forecast_7day=forecast_items,
        data_source="Live OpenWeather API",
        last_updated=now_iso,
        is_live=True
    )

def _fetch_open_meteo_fallback(lat: float, lon: float, district_title: str, lang: str = "en") -> Optional[WeatherResponse]:
    url = (
        f"https://api.open-meteo.com/v1/forecast?"
        f"latitude={lat}&longitude={lon}&"
        f"current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code&"
        f"daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&"
        f"timezone=auto"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/1.0"})
    with urllib.request.urlopen(req, timeout=3.0) as resp:
        data = json.loads(resp.read().decode("utf-8"))

    current = data.get("current", {})
    daily = data.get("daily", {})

    temp = float(current.get("temperature_2m", 28.0))
    feels_like = float(current.get("apparent_temperature", temp))
    humidity = int(current.get("relative_humidity_2m", 60))
    wind = float(current.get("wind_speed_10m", 12.0))

    cond_loc = CONDITION_NAMES.get("Sunny", {}).get(lang, "Sunny")
    dist_loc = DISTRICT_NAMES.get(district_title, {}).get(lang, district_title)
    now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    forecast_list: List[DayForecast] = []
    days_times = daily.get("time", [])
    max_temps = daily.get("temperature_2m_max", [])
    min_temps = daily.get("temperature_2m_min", [])
    rain_probs = daily.get("precipitation_probability_max", [])

    for i in range(min(len(days_times), 7)):
        base_label = "Today" if i == 0 else ("Tomorrow" if i == 1 else datetime.strptime(days_times[i], "%Y-%m-%d").strftime("%a"))
        loc_label = DAY_NAMES.get(base_label, {}).get(lang, base_label)
        forecast_list.append(
            DayForecast(
                day=loc_label,
                max_temp=float(max_temps[i]) if i < len(max_temps) else temp + 3,
                min_temp=float(min_temps[i]) if i < len(min_temps) else temp - 7,
                rain_prob=int(rain_probs[i]) if i < len(rain_probs) and rain_probs[i] is not None else 5,
                condition=cond_loc
            )
        )

    spray_adv = _derive_spray_advisory(forecast_list[0].rain_prob if forecast_list else 0, wind, humidity, dist_loc, lang)
    return WeatherResponse(
        district=dist_loc,
        current=WeatherCurrent(
            temp=round(temp, 1),
            feels_like=round(feels_like, 1),
            humidity=humidity,
            wind_speed_kmh=round(wind, 1),
            condition=cond_loc,
            icon="sun"
        ),
        spray_advisory=spray_adv,
        forecast_7day=forecast_list,
        data_source="Live (Open-Meteo Gateway)",
        last_updated=now_iso,
        is_live=True
    )

def _fetch_agmarknet_mandi(district_title: str, db: Session, lang: str = "en") -> MandiResponse:
    dist_loc = DISTRICT_NAMES.get(district_title, {}).get(lang, district_title)
    market_suffix = "APMC बाजार समिती" if lang == "mr" else ("APMC कृषि मंडी" if lang == "hi" else "APMC Market")
    market_name = f"{dist_loc} {market_suffix}"
    d_clean = district_title.strip()

    def _get_cached_mandi_response() -> Optional[MandiResponse]:
        try:
            cached_entry = (
                db.query(MandiPriceCache)
                .filter(MandiPriceCache.district.ilike(d_clean))
                .first()
            )
            if not cached_entry or not cached_entry.commodities_json or cached_entry.record_count == 0:
                return None

            raw_list = json.loads(cached_entry.commodities_json)
            if not isinstance(raw_list, list) or len(raw_list) == 0:
                return None

            commodities_list: List[MandiCommodity] = []
            for item in raw_list:
                raw_crop = item.get("raw_crop") or item.get("crop", "Unknown")
                localized_crop = CROP_NAMES.get(raw_crop, {}).get(lang, raw_crop)
                commodities_list.append(
                    MandiCommodity(
                        crop=localized_crop,
                        variety=item.get("variety", "Standard"),
                        market=item.get("market", cached_entry.market or market_name),
                        arrival_date=item.get("arrival_date", cached_entry.last_api_arrival_date or ""),
                        min_price=item.get("min_price"),
                        max_price=item.get("max_price"),
                        modal_price=int(item.get("modal_price", 0)),
                        unit=item.get("unit", "₹ / Quintal"),
                        trend=item.get("trend", "stable"),
                        change_pct=float(item.get("change_pct", 0.0))
                    )
                )

            cached_dt = cached_entry.updated_at or cached_entry.cached_at
            if cached_dt:
                date_str = cached_dt.strftime("%d %b %Y, %I:%M %p")
            elif cached_entry.last_api_arrival_date:
                date_str = cached_entry.last_api_arrival_date
            else:
                date_str = "Verified Record"

            last_updated_label = f"Last updated: {date_str}"

            msg = (
                f"{dist_loc} - थेट सर्व्हर अनुपलब्ध असल्याने कॅश केलेले बाजार भाव दाखवत आहोत ({last_updated_label})." if lang == "mr"
                else f"{dist_loc} - लाइव सर्वर अनुपलब्ध होने के कारण कैश्ड मंडी भाव दिखाए जा रहे हैं ({last_updated_label})।" if lang == "hi"
                else f"Live market server unreachable. Showing cached market prices ({last_updated_label})."
            )

            return MandiResponse(
                district=dist_loc,
                market=cached_entry.market or market_name,
                last_updated=last_updated_label,
                commodities=commodities_list,
                data_source="data.gov.in (Agmarknet Live API - Cached)",
                is_live=False,
                message=msg
            )
        except Exception:
            return None

    api_key = settings.DATA_GOV_API_KEY
    if not api_key:
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp

        msg_map = {
            "mr": "थेट APMC बाजार भाव डेटा सध्या अनुपलब्ध आहे. कृपया DATA_GOV_API_KEY सेट करा किंवा पुन्हा प्रयत्न करा.",
            "hi": "लाइव APMC मंडी भाव डेटा वर्तमान में उपलब्ध नहीं है। कृपया DATA_GOV_API_KEY सेट करें या पुनः प्रयास करें।",
            "en": "Live APMC market data unavailable. Please configure DATA_GOV_API_KEY or retry."
        }
        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="Unavailable",
            commodities=[],
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=False,
            message=msg_map.get(lang, msg_map["en"]),
            instructions="To view live APMC prices, obtain a free API key at https://data.gov.in (My Account -> API Key) and set DATA_GOV_API_KEY in server/.env."
        )

    # Call real data.gov.in Agmarknet API resource with 10s timeout and 1 retry
    resource_id = "9ef84268-d588-465a-a308-a864a43d0070"
    params = {
        "api-key": api_key,
        "format": "json",
        "offset": 0,
        "limit": 50,
        "filters[state]": "Maharashtra",
        "filters[district]": district_title
    }
    encoded_params = urllib.parse.urlencode(params)
    url = f"https://api.data.gov.in/resource/{resource_id}?{encoded_params}"

    records = None
    call_error = None
    for attempt in range(2):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "KrishiMitra-AI/1.0"})
            with urllib.request.urlopen(req, timeout=10.0) as resp:
                if resp.status == 200:
                    raw_payload = json.loads(resp.read().decode("utf-8"))
                    records = raw_payload.get("records", [])
                    break
        except Exception as ex:
            call_error = ex
            if attempt == 0:
                time.sleep(0.5)

    if records is None:
        # Live API unreachable after timeout & retry -> fallback to DB cache
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp

        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="Unavailable",
            commodities=[],
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=False,
            message=(
                f"{dist_loc} - थेट APMC सर्व्हरशी संपर्क होऊ शकला नाही. कॅश डेटा उपलब्ध नाही." if lang == "mr"
                else f"{dist_loc} - लाइव APMC सर्वर से संपर्क नहीं हो सका। कोई कैश्ड डेटा उपलब्ध नहीं है।" if lang == "hi"
                else f"Live market server unreachable for {dist_loc}. No cached records available."
            ),
            instructions="Ensure network connectivity and valid DATA_GOV_API_KEY in server/.env."
        )

    if not records:
        # Live API connected but 0 records for today -> fallback to DB cache if available
        cached_resp = _get_cached_mandi_response()
        if cached_resp:
            return cached_resp

        msg_map = {
            "mr": f"{dist_loc} जिल्ह्यातील आजचे थेट बाजार भाव नोंदवले गेलेले नाहीत.",
            "hi": f"{dist_loc} जिले के आज के लाइव मंडी भाव दर्ज नहीं हैं।",
            "en": f"No live market arrivals recorded for {dist_loc} today."
        }
        return MandiResponse(
            district=dist_loc,
            market=market_name,
            last_updated="No records today",
            commodities=[],
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=True,
            message=msg_map.get(lang, msg_map["en"])
        )

    commodities_list: List[MandiCommodity] = []
    raw_to_cache: List[Dict] = []
    latest_date = ""

    for r in records:
        raw_crop = r.get("commodity", "Unknown")
        localized_crop = CROP_NAMES.get(raw_crop, {}).get(lang, raw_crop)
        variety = r.get("variety", "Standard")
        m_name = r.get("market", district_title)
        arr_date = r.get("arrival_date", "")
        if arr_date and not latest_date:
            latest_date = arr_date

        try:
            modal = int(float(r.get("modal_price", 0)))
            min_p = int(float(r.get("min_price", 0))) if r.get("min_price") else None
            max_p = int(float(r.get("max_price", 0))) if r.get("max_price") else None
        except (ValueError, TypeError):
            continue

        commodities_list.append(
            MandiCommodity(
                crop=localized_crop,
                variety=variety,
                market=m_name,
                arrival_date=arr_date,
                min_price=min_p,
                max_price=max_p,
                modal_price=modal,
                unit="₹ / Quintal",
                trend="stable",
                change_pct=0.0
            )
        )

        raw_to_cache.append({
            "raw_crop": raw_crop,
            "crop": raw_crop,
            "variety": variety,
            "market": m_name,
            "arrival_date": arr_date,
            "min_price": min_p,
            "max_price": max_p,
            "modal_price": modal,
            "unit": "₹ / Quintal",
            "trend": "stable",
            "change_pct": 0.0
        })

    # Save to database cache with timestamp
    if raw_to_cache:
        try:
            cache_entry = (
                db.query(MandiPriceCache)
                .filter(MandiPriceCache.district.ilike(d_clean))
                .first()
            )
            if not cache_entry:
                cache_entry = MandiPriceCache(district=district_title)
                db.add(cache_entry)
            cache_entry.district = district_title
            cache_entry.market = market_name
            cache_entry.record_count = len(raw_to_cache)
            cache_entry.last_api_arrival_date = latest_date
            cache_entry.commodities_json = json.dumps(raw_to_cache, ensure_ascii=False)
            cache_entry.updated_at = datetime.now(timezone.utc)
            db.commit()
        except Exception:
            db.rollback()

    return MandiResponse(
        district=dist_loc,
        market=market_name,
        last_updated=latest_date or datetime.now(timezone.utc).strftime("%d/%m/%Y"),
        commodities=commodities_list,
        data_source="data.gov.in (Agmarknet Live API)",
        is_live=True
    )


@router.get("/weather", response_model=WeatherResponse)
def get_district_weather(
    district: str = Query("Nashik", description="Maharashtra District Name"),
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None)
):
    resolved_lang = _resolve_lang(accept_language, lang)
    d_key = district.lower().strip()
    d_title = district.title()

    cache_key = f"{d_key}:{resolved_lang}"
    now_ts = time.time()
    if cache_key in _WEATHER_CACHE:
        entry = _WEATHER_CACHE[cache_key]
        if now_ts - entry["timestamp"] < CACHE_TTL_SECONDS:
            return entry["data"]

    coords = DISTRICT_COORDINATES.get(d_key, DISTRICT_COORDINATES["nashik"])

    # 1. Primary: Live OpenWeather API (Called on server side only)
    try:
        live_res = _fetch_openweather_live(coords[0], coords[1], d_title, lang=resolved_lang)
        if live_res:
            _WEATHER_CACHE[cache_key] = {"timestamp": now_ts, "data": live_res}
            return live_res
    except Exception as e:
        pass

    # 2. Secondary: Live Open-Meteo fallback
    try:
        fallback_res = _fetch_open_meteo_fallback(coords[0], coords[1], d_title, lang=resolved_lang)
        if fallback_res:
            _WEATHER_CACHE[cache_key] = {"timestamp": now_ts, "data": fallback_res}
            return fallback_res
    except Exception as e:
        pass

    # 3. Emergency offline structure
    dist_loc = DISTRICT_NAMES.get(d_title, {}).get(resolved_lang, d_title)
    err_adv = (
        "हवामान सेवा सध्या तात्पुरती अनुपलब्ध आहे. कृपया काही वेळानंतर पुन्हा तपासा." if resolved_lang == "mr"
        else ("मौसम सेवा वर्तमान में अनुपलब्ध है। कृपया थोड़ी देर बाद पुनः प्रयास करें।" if resolved_lang == "hi"
        else "Weather service temporarily unavailable. Please retry shortly.")
    )
    return WeatherResponse(
        district=dist_loc,
        current=WeatherCurrent(
            temp=28.0,
            feels_like=29.0,
            humidity=60,
            wind_speed_kmh=12.0,
            condition=CONDITION_NAMES.get("Sunny", {}).get(resolved_lang, "Sunny"),
            icon="sun"
        ),
        spray_advisory=err_adv,
        forecast_7day=[],
        data_source="Service Temporarily Offline",
        last_updated=datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC"),
        is_live=False
    )

@router.get("/mandi", response_model=MandiResponse)
def get_mandi_prices(
    district: str = Query("Nashik", description="Maharashtra APMC District"),
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None),
    db: Session = Depends(get_db)
):
    resolved_lang = _resolve_lang(accept_language, lang)
    d_key = district.lower().strip()
    d_title = district.title()

    cache_key = f"{d_key}:{resolved_lang}"
    now_ts = time.time()
    if cache_key in _MANDI_CACHE:
        entry = _MANDI_CACHE[cache_key]
        if now_ts - entry["timestamp"] < CACHE_TTL_SECONDS:
            return entry["data"]

    # Call real Agmarknet API (with DB cache fallback & 10s timeout + 1 retry)
    try:
        mandi_res = _fetch_agmarknet_mandi(d_title, db=db, lang=resolved_lang)
        _MANDI_CACHE[cache_key] = {"timestamp": now_ts, "data": mandi_res}
        return mandi_res
    except Exception as e:
        dist_loc = DISTRICT_NAMES.get(d_title, {}).get(resolved_lang, d_title)
        market_suffix = "APMC बाजार समिती" if resolved_lang == "mr" else ("APMC कृषि मंडी" if resolved_lang == "hi" else "APMC Market")
        return MandiResponse(
            district=dist_loc,
            market=f"{dist_loc} {market_suffix}",
            last_updated="Unavailable",
            commodities=[],
            data_source="data.gov.in (Agmarknet Live API)",
            is_live=False,
            message=f"Live market data unavailable for {dist_loc}. Connection error: {str(e)[:60]}",
            instructions="Ensure network connectivity and valid DATA_GOV_API_KEY in server/.env."
        )
