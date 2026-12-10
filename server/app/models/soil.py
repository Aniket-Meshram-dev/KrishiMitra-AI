from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from server.app.core.database import Base


class SoilHealthRecord(Base):
    __tablename__ = "soil_health_records"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True)
    card_identifier = Column(String(100), nullable=True)
    nitrogen_kg_ha = Column(Float, nullable=True)
    phosphorus_kg_ha = Column(Float, nullable=True)
    potassium_kg_ha = Column(Float, nullable=True)
    ph_level = Column(Float, nullable=True)
    organic_carbon_pct = Column(Float, nullable=True)
    electrical_conductivity = Column(Float, nullable=True)
    sulphur_ppm = Column(Float, nullable=True)
    zinc_ppm = Column(Float, nullable=True)
    iron_ppm = Column(Float, nullable=True)
    boron_ppm = Column(Float, nullable=True)
    soil_health_score = Column(Integer, nullable=True)
    image_url = Column(String(500), nullable=True)
    recommendation_notes = Column(Text, nullable=True)
    recorded_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="soil_records")
