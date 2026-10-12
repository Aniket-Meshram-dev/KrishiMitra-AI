from pydantic import BaseModel
from typing import List, Optional

class WeatherCurrent(BaseModel):
    temp: float
    feels_like: float
    humidity: int
    wind_speed_kmh: float
    condition: str
    icon: Optional[str] = None

class DayForecast(BaseModel):
    day: str
    max_temp: float
    min_temp: float
    rain_prob: int
    condition: str

class WeatherResponse(BaseModel):
    district: str
    current: WeatherCurrent
    spray_advisory: str
    forecast_7day: List[DayForecast]
    data_source: str = "Live (OpenWeather API)"
    last_updated: Optional[str] = None
    is_live: bool = True

class MandiCommodity(BaseModel):
    crop: str
    variety: str
    market: Optional[str] = None
    arrival_date: Optional[str] = None
    min_price: Optional[int] = None
    max_price: Optional[int] = None
    modal_price: int
    unit: str = "₹ / Quintal"
    trend: str = "stable"  # up, down, stable
    change_pct: float = 0.0

class MandiResponse(BaseModel):
    district: str
    market: str
    last_updated: str
    commodities: List[MandiCommodity]
    data_source: str = "data.gov.in (Agmarknet Live API)"
    is_live: bool = False
    message: Optional[str] = None
    instructions: Optional[str] = None
