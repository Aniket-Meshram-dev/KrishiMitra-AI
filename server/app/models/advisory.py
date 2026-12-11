from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey
from server.app.core.database import Base


class OfficialAdvisory(Base):
    __tablename__ = "official_advisories"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(255), nullable=False)
    district = Column(String(120), nullable=False, default="All Maharashtra", index=True)
    crop = Column(String(120), nullable=False, default="All Crops")
    content = Column(Text, nullable=True)
    advisory_type = Column(String(64), default="Official Broadcast")
    is_active = Column(Boolean, default=True, index=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), index=True)
