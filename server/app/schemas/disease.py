from pydantic import BaseModel, Field
from typing import List, Optional


class TopPredictionItem(BaseModel):
    label: str
    crop: str
    disease_name: str
    confidence: float


class DiseaseDetectionResponse(BaseModel):
    status: str = Field(..., json_schema_extra={"example": "success"})
    crop: str = Field(..., json_schema_extra={"example": "Tomato"})
    disease_name: str = Field(..., json_schema_extra={"example": "Tomato Early Blight"})
    marathi_name: Optional[str] = Field(None)
    hindi_name: Optional[str] = Field(None)
    confidence: float = Field(..., json_schema_extra={"example": 0.945})
    is_uncertain: bool = Field(..., json_schema_extra={"example": False})
    threshold_applied: float = Field(0.90)
    severity: Optional[str] = Field("medium")
    affected_area_pct: Optional[float] = Field(None)
    symptoms: List[str] = []
    causes: List[str] = []
    organic_treatment: List[str] = []
    chemical_treatment: List[str] = []
    prevention: List[str] = []
    message: Optional[str] = None
    escalation_available: bool = True
    model_engine: Optional[str] = None
    second_opinion_used: bool = False
    dual_ai_verified: bool = False
    image_url: Optional[str] = None
    top_predictions: List[TopPredictionItem] = []
