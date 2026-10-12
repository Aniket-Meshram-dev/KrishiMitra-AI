from pydantic import BaseModel, Field
from typing import List, Optional

class DiseaseDetectionResponse(BaseModel):
    status: str = Field(..., example="success")  # "success" or "uncertain"
    crop: str = Field(..., example="Tomato")
    disease_name: str = Field(..., example="Tomato Early Blight")
    marathi_name: Optional[str] = Field(None, example="टोमॅटोवरील करपा (अल्टरनेरिया)")
    hindi_name: Optional[str] = Field(None, example="टमाटर का अगेती झुलसा")
    confidence: float = Field(..., example=0.945)
    is_uncertain: bool = Field(..., example=False)
    threshold_applied: float = Field(0.90, example=0.90)
    severity: Optional[str] = Field("medium", example="medium")
    symptoms: List[str] = []
    causes: List[str] = []
    organic_treatment: List[str] = []
    chemical_treatment: List[str] = []
    prevention: List[str] = []
    message: Optional[str] = None
    escalation_available: bool = True
