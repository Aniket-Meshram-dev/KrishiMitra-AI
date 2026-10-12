from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

class ChatQueryRequest(BaseModel):
    message: str = Field(..., example="टोमॅटो करप्यासाठी कोणती औषधे वापरावीत?")
    language: Optional[str] = Field("mr", example="mr")
    crop_context: Optional[str] = Field(None, example="Tomato")

class SourceCitation(BaseModel):
    title: str
    section: Optional[str] = None
    url: Optional[str] = None

class ChatQueryResponse(BaseModel):
    reply: str
    sources: List[SourceCitation] = []
    confidence: float = 1.0
    refused: bool = False
