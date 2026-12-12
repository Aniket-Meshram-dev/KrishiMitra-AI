from pydantic import BaseModel
from typing import List, Optional


class SchemeItem(BaseModel):
    id: str
    name: str
    marathi_name: str
    hindi_name: Optional[str] = None
    category: Optional[str] = "general"
    department: str
    benefits: str
    eligibility: str
    target_crops: List[str]
    required_documents: List[str] = []
    subsidy_amount: str
    application_portal: str
    source_url: Optional[str] = None
    source_authority: Optional[str] = "Govt. of Maharashtra / Govt. of India"
    last_verified: Optional[str] = "2026-12-12"


class SchemesResponse(BaseModel):
    total: int
    schemes: List[SchemeItem]

