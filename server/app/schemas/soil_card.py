from pydantic import BaseModel
from typing import Dict, List, Optional, Any


class SoilNutrients(BaseModel):
    nitrogen_kg_ha: Optional[float] = None
    phosphorus_kg_ha: Optional[float] = None
    potassium_kg_ha: Optional[float] = None
    ph: Optional[float] = None
    ec: Optional[float] = None
    organic_carbon_percent: Optional[float] = None
    sulphur_ppm: Optional[float] = None
    zinc_ppm: Optional[float] = None
    iron_ppm: Optional[float] = None
    boron_ppm: Optional[float] = None


class SoilScoreItem(BaseModel):
    parameter: str
    value: str
    earned: float
    possible: float
    status: str  # optimal | moderate | deficient | missing


class SoilCardParseResponse(BaseModel):
    status: str = "success"  # "success" or "unreadable"
    card_number: str = "Unreadable"
    message: Optional[str] = None
    manual_entry_required: bool = False
    ocr_available: Optional[bool] = False
    ocr_engine: Optional[str] = None
    soil_health_score: Optional[int] = None
    health_grade: Optional[str] = None
    score_breakdown: Optional[List[SoilScoreItem]] = None
    image_url: Optional[str] = None
    extracted_values: Optional[SoilNutrients] = None
    example_values: Optional[SoilNutrients] = None
    soil_rating: Optional[Dict[str, str]] = {}
    micronutrient_status: Optional[Dict[str, str]] = {}
    recommended_amendments: List[str] = []
    suggested_crops: List[str] = []
    agro_zone: Optional[str] = None
    dominant_soil: Optional[str] = None
    crop_reco_prefill: Optional[Dict[str, Any]] = None


class SoilCardCalculateRequest(BaseModel):
    nitrogen_kg_ha: float
    phosphorus_kg_ha: float
    potassium_kg_ha: float
    ph: float
    ec: Optional[float] = None
    organic_carbon_percent: Optional[float] = None
    sulphur_ppm: Optional[float] = None
    zinc_ppm: Optional[float] = None
    iron_ppm: Optional[float] = None
    boron_ppm: Optional[float] = None
    district: Optional[str] = "Nashik"
