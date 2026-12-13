from sqlalchemy import Boolean, Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from server.app.core.database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    phone = Column(String(20), unique=True, index=True, nullable=False)
    email = Column(String(120), index=True, nullable=True)
    name = Column(String(100), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(String(20), default="farmer", index=True)  # farmer, officer, admin
    department_id = Column(String(64), nullable=True)
    is_active = Column(Boolean, default=True, nullable=True)
    must_change_password = Column(Boolean, default=False, nullable=True)
    district = Column(String(50), default="Pune")
    taluka = Column(String(50), default="Haveli")
    village = Column(String(80), nullable=True)
    preferred_language = Column(String(10), default="en")  # mr, hi, en
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    farms = relationship("Farm", back_populates="owner", cascade="all, delete-orphan")
    scans = relationship("DiseaseScan", back_populates="user", cascade="all, delete-orphan")
    soil_records = relationship("SoilHealthRecord", back_populates="user", cascade="all, delete-orphan")
    consultations = relationship("ConsultationTicket", back_populates="farmer", foreign_keys="ConsultationTicket.farmer_id")

class Farm(Base):
    __tablename__ = "farms"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    farm_name = Column(String(100), default="Main Farm")
    land_area_acres = Column(Float, default=2.0)
    soil_type = Column(String(50), default="Black Soil")
    irrigation_source = Column(String(50), default="Drip Irrigation")
    cropping_season = Column(String(40), nullable=True)
    preferred_apmc = Column(String(120), nullable=True)
    active_crops_json = Column(Text, default='["Grape", "Tomato"]')

    owner = relationship("User", back_populates="farms")
