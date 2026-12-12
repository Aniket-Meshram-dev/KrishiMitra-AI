from pydantic import BaseModel, Field, ConfigDict
from typing import Optional, List
from datetime import datetime


class UserRegister(BaseModel):
    phone: str = Field(..., json_schema_extra={"example": "7000000000"})
    name: str = Field(..., json_schema_extra={"example": "Farmer Name"})
    password: str = Field(..., min_length=6, json_schema_extra={"example": "SecurePass123!"})
    role: Optional[str] = Field("farmer", json_schema_extra={"example": "farmer"})
    district: Optional[str] = Field("Nashik", json_schema_extra={"example": "Nashik"})
    taluka: Optional[str] = Field("Niphad", json_schema_extra={"example": "Niphad"})
    village: Optional[str] = Field(None, max_length=80)
    preferred_language: Optional[str] = Field("mr", json_schema_extra={"example": "mr"})
    crops: Optional[List[str]] = Field(["Grape", "Tomato"], json_schema_extra={"example": ["Grape", "Tomato"]})


class UserLogin(BaseModel):
    identifier: Optional[str] = Field(None, json_schema_extra={"example": "officer@krishimitra.in"})
    phone: Optional[str] = Field(None, json_schema_extra={"example": "7000000000"})
    password: str = Field(..., json_schema_extra={"example": "SecurePass123!"})
    expected_role: Optional[str] = Field(None, pattern="^(farmer|officer|admin)$")


class UserResponse(BaseModel):
    id: int
    phone: str
    email: Optional[str] = None
    name: str
    role: str
    department_id: Optional[str] = None
    is_active: bool = True
    must_change_password: bool = False
    district: Optional[str]
    taluka: Optional[str]
    village: Optional[str] = None
    preferred_language: Optional[str]
    crops: List[str] = []
    created_at: Optional[datetime]

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    district: Optional[str] = Field(None, max_length=100)
    taluka: Optional[str] = Field(None, max_length=100)
    village: Optional[str] = Field(None, max_length=100)
    preferred_language: Optional[str] = Field(None, pattern="^(mr|hi|en)$")
    crops: Optional[List[str]] = None
    farm_name: Optional[str] = Field(None, max_length=120)
    land_area_acres: Optional[float] = Field(None, gt=0, le=500)
    soil_type: Optional[str] = Field(None, max_length=80)
    irrigation_source: Optional[str] = Field(None, max_length=80)
    cropping_season: Optional[str] = Field(None, max_length=60)
    preferred_apmc: Optional[str] = Field(None, max_length=120)


class PasswordChangeRequest(BaseModel):
    current_password: str = Field(..., min_length=6)
    new_password: str = Field(..., min_length=6, max_length=128)


class AccountDeleteRequest(BaseModel):
    password: str = Field(..., min_length=1, max_length=128)
    confirm_text: str = Field(..., min_length=1, max_length=32)


class OfficerCreateRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: str = Field(..., min_length=5, max_length=120)
    phone: str = Field(..., min_length=10, max_length=20)
    password: str = Field(..., min_length=6, max_length=128)
    district: str = Field("Amravati", max_length=50)
    taluka: Optional[str] = Field("Amravati", max_length=50)
    village: Optional[str] = Field(None, max_length=80)
    department_id: Optional[str] = Field(None, max_length=64)
    preferred_language: Optional[str] = Field("mr", pattern="^(mr|hi|en)$")


class OfficerUpdateRequest(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=100)
    email: Optional[str] = Field(None, min_length=5, max_length=120)
    phone: Optional[str] = Field(None, min_length=10, max_length=20)
    district: Optional[str] = Field(None, max_length=50)
    taluka: Optional[str] = Field(None, max_length=50)
    village: Optional[str] = Field(None, max_length=80)
    department_id: Optional[str] = Field(None, max_length=64)
    preferred_language: Optional[str] = Field(None, pattern="^(mr|hi|en)$")


class OfficerStatusUpdateRequest(BaseModel):
    is_active: bool


class OfficerResetPasswordRequest(BaseModel):
    new_password: str = Field(..., min_length=6, max_length=128)

