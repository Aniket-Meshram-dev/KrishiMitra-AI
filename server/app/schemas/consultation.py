from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class ConsultationCreate(BaseModel):
    crop: str = Field(..., example="Grape")
    subject: str = Field(..., example="Uncertain leaf spots on Thompson Seedless")
    description: str = Field(..., example="Leaves show circular yellow halo, AI confidence was 68%. Need expert advice on spray.")
    district: Optional[str] = Field("Nashik", example="Nashik")

class ConsultationResponse(BaseModel):
    id: int
    farmer_id: int
    crop: str
    subject: str
    status: str
    image_url: Optional[str] = None
    description: str
    officer_response: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class ConsultationReview(BaseModel):
    ticket_id: int
    officer_response: str
    status: str = "resolved"  # reviewed, resolved
