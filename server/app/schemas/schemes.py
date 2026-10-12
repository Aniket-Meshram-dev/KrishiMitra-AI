from pydantic import BaseModel
from typing import List, Optional

class SchemeItem(BaseModel):
    id: str
    name: str
    marathi_name: str
    hindi_name: Optional[str] = None
    department: str
    benefits: str
    eligibility: str
    target_crops: List[str]
    subsidy_amount: str
    application_portal: str
    source_url: Optional[str] = None
    source_authority: Optional[str] = "Govt. of Maharashtra / Govt. of India"
    last_verified: Optional[str] = "2026-03-31"

class SchemesResponse(BaseModel):
    total: int
    schemes: List[SchemeItem]
