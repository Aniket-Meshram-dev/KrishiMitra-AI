from sqlalchemy import Column, Integer, String, DateTime, Text
from datetime import datetime, timezone
from server.app.core.database import Base

class MandiPriceCache(Base):
    __tablename__ = "mandi_price_cache"

    id = Column(Integer, primary_key=True, index=True)
    district = Column(String(80), unique=True, index=True, nullable=False)
    market = Column(String(120), nullable=True)
    raw_records_json = Column(Text, nullable=True)
    commodities_json = Column(Text, nullable=False, default="[]")
    record_count = Column(Integer, default=0)
    last_api_arrival_date = Column(String(40), nullable=True)
    cached_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
