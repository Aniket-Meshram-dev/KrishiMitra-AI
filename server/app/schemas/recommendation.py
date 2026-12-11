from pydantic import BaseModel, Field
from typing import Any, List, Dict, Optional


class CropRecommendationRequest(BaseModel):
    nitrogen: float = Field(..., ge=0, le=300)
    phosphorus: float = Field(..., ge=0, le=300)
    potassium: float = Field(..., ge=0, le=300)
    temperature: float = Field(..., ge=0, le=60)
    humidity: float = Field(..., ge=0, le=100)
    ph: float = Field(..., ge=2.0, le=12.0)
    rainfall: float = Field(..., ge=0, le=3000)
    season: Optional[str] = Field(None)      # all | kharif | rabi | summer
    irrigation: Optional[str] = Field(None)  # all | irrigated | rainfed
    district: Optional[str] = Field(None)    # Optional Maharashtra district for Agro-Climatic Zone matching


class CropRanking(BaseModel):
    crop: str
    displayName: str
    probability: float
    season: Optional[str] = None
    duration: Optional[str] = None
    ideal_soil: Optional[str] = None
    major_districts: Optional[str] = None
    regional_tier: Optional[str] = None
    match_reason: Optional[str] = None
    mandi_price: Optional[Dict[str, Any]] = None


class CropRecommendationResponse(BaseModel):
    top_crop: str
    display_name: str
    confidence: float
    season: Optional[str] = None
    duration: Optional[str] = None
    ideal_soil: Optional[str] = None
    major_districts: Optional[str] = None
    district: Optional[str] = None
    agro_zone: Optional[str] = None
    dominant_soil: Optional[str] = None
    top_mandi_rate: Optional[Dict[str, Any]] = None
    rankings: List[CropRanking]
    agronomic_advice: str


class FertilizerRequest(BaseModel):
    crop: str = Field(...)
    growth_stage: str = Field(...)
    nitrogen: float = Field(..., ge=0, le=1000)
    phosphorus: float = Field(..., ge=0, le=1000)
    potassium: float = Field(..., ge=0, le=1000)
    soil_type: Optional[str] = Field("Black Soil")
    input_unit: Optional[str] = Field("index")  # "index" (0-200) or "kg_ha" (Soil Health Card)


class FertilizerDose(BaseModel):
    fertilizer: str
    quantity_kg_per_acre: float
    bags_label: Optional[str] = None
    timing: str
    nutrient_supplied: Optional[str] = None


class FertilizerResponse(BaseModel):
    crop: str
    growth_stage: str
    input_unit_used: Optional[str] = None
    deficit: Dict[str, str]
    nutrient_gap_kg_per_acre: Optional[Dict[str, float]] = None
    fertilizer_plan: List[FertilizerDose]
    notes: Optional[str] = None
