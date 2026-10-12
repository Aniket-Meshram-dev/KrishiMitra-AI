from pydantic import BaseModel
from typing import Dict, List, Optional

class SoilNutrients(BaseModel):
    nitrogen_kg_ha: Optional[float] = None
    phosphorus_kg_ha: Optional[float] = None
    potassium_kg_ha: Optional[float] = None
    ph: Optional[float] = None
    ec: Optional[float] = None
    organic_carbon_percent: Optional[float] = None

class SoilCardParseResponse(BaseModel):
    status: str = "success"  # "success" or "unreadable"
    card_number: str = "Unreadable"
    message: Optional[str] = None
    manual_entry_required: bool = False
    ocr_available: Optional[bool] = False
    extracted_values: Optional[SoilNutrients] = None
    example_values: Optional[SoilNutrients] = None
    soil_rating: Optional[Dict[str, str]] = {}
    recommended_amendments: List[str] = []
    suggested_crops: List[str] = []

class SoilCardCalculateRequest(BaseModel):
    nitrogen_kg_ha: float
    phosphorus_kg_ha: float
    potassium_kg_ha: float
    ph: float
    ec: Optional[float] = None
    organic_carbon_percent: Optional[float] = None
