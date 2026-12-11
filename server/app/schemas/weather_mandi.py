from pydantic import BaseModel
from typing import List, Optional


class WeatherCurrent(BaseModel):
    temp: Optional[float] = None
    feels_like: Optional[float] = None
    humidity: Optional[int] = None
    wind_speed_kmh: Optional[float] = None
    condition: Optional[str] = None
    icon: Optional[str] = None
    uv_index: Optional[float] = None
    pressure_hpa: Optional[float] = None
    precipitation_mm: Optional[float] = None
    cloud_cover: Optional[int] = None


class DayForecast(BaseModel):
    day: str
    date: Optional[str] = None
    max_temp: float
    min_temp: float
    rain_prob: int
    rain_mm: Optional[float] = 0.0
    uv_index_max: Optional[float] = None
    wind_max_kmh: Optional[float] = None
    condition: str
    icon: Optional[str] = "sun"


class HourlyForecastItem(BaseModel):
    time: str
    temp: float
    rain_prob: int
    humidity: Optional[int] = None
    wind_kmh: Optional[float] = None
    icon: Optional[str] = "sun"


class AgroWeatherAlerts(BaseModel):
    spray_status: str = "favorable"  # favorable | caution | avoid
    spray_advisory: str
    disease_risk_level: str = "low"  # low | moderate | high
    disease_risk_advisory: str = ""
    irrigation_advisory: str = ""
    et0_mm: Optional[float] = None


class WeatherResponse(BaseModel):
    district: str
    canonical_district: Optional[str] = None
    detected_taluka: Optional[str] = None
    detected_village: Optional[str] = None
    location_label: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    current: Optional[WeatherCurrent] = None
    spray_advisory: str
    agro_alerts: Optional[AgroWeatherAlerts] = None
    forecast_7day: List[DayForecast]
    hourly_24h: List[HourlyForecastItem] = []
    data_source: str = "Live (Open-Meteo API)"
    last_updated: Optional[str] = None
    is_live: bool = True


class MandiCommodity(BaseModel):
    crop: str
    raw_crop: Optional[str] = None
    variety: str
    market: Optional[str] = None
    arrival_date: Optional[str] = None
    min_price: Optional[int] = None
    max_price: Optional[int] = None
    modal_price: int
    prev_modal_price: Optional[int] = None
    unit: str = "₹ / Quintal"
    trend: str = "stable"  # up, down, stable
    change_pct: float = 0.0


class MandiHistoryPoint(BaseModel):
    date: str
    commodity: str
    market: str
    min_price: Optional[int] = None
    modal_price: int
    max_price: Optional[int] = None


class MandiResponse(BaseModel):
    district: str
    market: str
    selected_market: Optional[str] = None
    available_markets: List[str] = []
    last_updated: str
    commodities: List[MandiCommodity]
    history_series: List[MandiHistoryPoint] = []
    data_source: str = "data.gov.in (Agmarknet Live API)"
    is_live: bool = False
    message: Optional[str] = None
    instructions: Optional[str] = None
