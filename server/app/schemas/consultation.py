from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime


class ConsultationCreate(BaseModel):
    crop: str = Field(..., json_schema_extra={"example": "Orange"})
    subject: str = Field(..., json_schema_extra={"example": "Yellowing leaves and early fruit drop"})
    description: str = Field(
        ...,
        json_schema_extra={"example": "Observed symptoms after rainfall. Need extension officer dosage review."},
    )
    district: Optional[str] = Field("Nashik", json_schema_extra={"example": "Nashik"})
    image_url: Optional[str] = None


class ConsultationResponse(BaseModel):
    id: int
    farmer_id: int
    farmer_name: Optional[str] = None
    farmer_phone: Optional[str] = None
    assigned_officer_id: Optional[int] = None
    assigned_officer_name: Optional[str] = None
    crop: str
    subject: str
    status: str
    image_url: Optional[str] = None
    description: str
    district: Optional[str] = None
    officer_response: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None

    model_config = ConfigDict(from_attributes=True)


class ConsultationReview(BaseModel):
    ticket_id: int
    officer_response: str
    status: str = "resolved"  # reviewed, resolved


class ConsultationAssignRequest(BaseModel):
    officer_id: Optional[int] = None

