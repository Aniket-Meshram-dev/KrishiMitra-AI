from sqlalchemy import Column, Integer, String, DateTime, Text, Float, UniqueConstraint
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
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )


class MandiPriceHistory(Base):
    __tablename__ = "mandi_price_history"
    __table_args__ = (
        UniqueConstraint(
            "district",
            "market",
            "commodity",
            "variety",
            "arrival_date",
            name="uq_mandi_hist_record",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    district = Column(String(80), index=True, nullable=False)
    market = Column(String(120), index=True, nullable=False)
    commodity = Column(String(80), index=True, nullable=False)
    variety = Column(String(80), nullable=False, default="Standard")
    arrival_date = Column(String(30), index=True, nullable=False)
    min_price = Column(Float, nullable=True)
    max_price = Column(Float, nullable=True)
    modal_price = Column(Float, nullable=False)
    fetched_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
