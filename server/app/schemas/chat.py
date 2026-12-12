from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any


class ChatQueryRequest(BaseModel):
    message: str = Field(..., json_schema_extra={"example": "टोमॅटो करप्यासाठी कोणती औषधे वापरावीत?"})
    language: Optional[str] = Field("mr", json_schema_extra={"example": "mr"})
    crop_context: Optional[str] = Field(None, json_schema_extra={"example": "Tomato"})


class SourceCitation(BaseModel):
    title: str
    section: Optional[str] = None
    url: Optional[str] = None


class ChatQueryResponse(BaseModel):
    reply: str
    sources: List[SourceCitation] = []
    confidence: float = 1.0
    refused: bool = False
    image_diagnosis: Optional[Dict[str, Any]] = None


class ChatHistoryMessageItem(BaseModel):
    id: int
    role: str
    content: str
    language: str
    sources: List[SourceCitation] = []
    created_at: Optional[str] = None


class ChatHistoryResponse(BaseModel):
    session_id: Optional[int] = None
    district: Optional[str] = None
    farmer_crops: List[str] = []
    messages: List[ChatHistoryMessageItem] = []

