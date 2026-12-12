from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime

class UserRegister(BaseModel):
    phone: str = Field(..., example="7000000000")
    name: str = Field(..., example="Farmer Name")
    password: str = Field(..., min_length=6, example="SecurePass123!")
    role: Optional[str] = Field("farmer", example="farmer")  # farmer, officer, admin
    district: Optional[str] = Field("Nashik", example="Nashik")
    taluka: Optional[str] = Field("Niphad", example="Niphad")
    preferred_language: Optional[str] = Field("mr", example="mr")
    crops: Optional[List[str]] = Field(["Grape", "Tomato"], example=["Grape", "Tomato"])

class UserLogin(BaseModel):
    phone: str = Field(..., example="7000000000")
    password: str = Field(..., example="SecurePass123!")

class UserResponse(BaseModel):
    id: int
    phone: str
    name: str
    role: str
    district: Optional[str]
    taluka: Optional[str]
    preferred_language: Optional[str]
    created_at: Optional[datetime]

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse


class UserProfileUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=2, max_length=120)
    district: Optional[str] = Field(None, max_length=100)
    taluka: Optional[str] = Field(None, max_length=100)
    preferred_language: Optional[str] = Field(None, pattern="^(mr|hi|en)$")
    crops: Optional[List[str]] = None
