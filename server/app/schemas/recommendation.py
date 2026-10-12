from pydantic import BaseModel, Field
from typing import List, Dict, Optional

class CropRecommendationRequest(BaseModel):
    nitrogen: float = Field(..., ge=0, le=300, example=85.0)
    phosphorus: float = Field(..., ge=0, le=300, example=45.0)
    potassium: float = Field(..., ge=0, le=300, example=40.0)
    temperature: float = Field(..., ge=0, le=60, example=28.0)
    humidity: float = Field(..., ge=0, le=100, example=70.0)
    ph: float = Field(..., ge=2.0, le=12.0, example=6.8)
    rainfall: float = Field(..., ge=0, le=3000, example=180.0)

class CropRanking(BaseModel):
    crop: str
    displayName: str
    probability: float

class CropRecommendationResponse(BaseModel):
    top_crop: str
    display_name: str
    confidence: float
    rankings: List[CropRanking]
    agronomic_advice: str

class FertilizerRequest(BaseModel):
    crop: str = Field(..., example="Grape")
    growth_stage: str = Field(..., example="flowering")
    nitrogen: float = Field(..., example=40.0)
    phosphorus: float = Field(..., example=20.0)
    potassium: float = Field(..., example=150.0)
    soil_type: Optional[str] = Field("Black Soil", example="Black Soil")

class FertilizerDose(BaseModel):
    fertilizer: str
    quantity_kg_per_acre: float
    timing: str

class FertilizerResponse(BaseModel):
    crop: str
    growth_stage: str
    deficit: Dict[str, str]
    fertilizer_plan: List[FertilizerDose]
