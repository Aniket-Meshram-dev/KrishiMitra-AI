from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Integer, String, Text
from server.app.core.database import Base


class SystemSetting(Base):
    __tablename__ = "system_settings"

    key = Column(String(80), primary_key=True, index=True)
    value = Column(Text, nullable=False, default="")
    updated_by = Column(Integer, nullable=True)
    updated_at = Column(
        DateTime,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
    )
