import json
from typing import List, Union
from pydantic_settings import BaseSettings, SettingsConfigDict
from pydantic import field_validator


class Settings(BaseSettings):
    PROJECT_NAME: str = "KrishiMitra AI - Maharashtra Edition"
    API_V1_STR: str = "/api/v1"
    ENV: str = "development"

    JWT_SECRET_KEY: str = "krishimitra_super_secret_development_key_change_in_production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440

    # Optional Root Administrator bootstrap credentials (configured via .env)
    ADMIN_NAME: str = "KrishiMitra Administrator"
    ADMIN_EMAIL: str = ""
    ADMIN_PHONE: str = ""
    ADMIN_PASSWORD: str = ""

    DATABASE_URL: str = "sqlite:///./krishimitra.db"

    # 90% confidence threshold for disease detection safety
    DISEASE_CONFIDENCE_THRESHOLD: float = 0.90

    # AI / Weather / Market APIs
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-3.1-flash-lite"
    OPENWEATHER_API_KEY: str = ""
    DATA_GOV_API_KEY: str = ""

    # Cloud Object Storage (Neon Object Storage / S3-compatible)
    S3_BUCKET: str = ""
    AWS_ACCESS_KEY_ID: str = ""
    AWS_SECRET_ACCESS_KEY: str = ""
    AWS_ENDPOINT_URL_S3: str = ""
    AWS_REGION: str = "ap-southeast-1"

    # Optional Cloudinary Cloud Storage fallback (Free Tier)
    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    CLOUDINARY_UPLOAD_PRESET: str = ""

    CORS_ORIGINS: Union[List[str], str] = [
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "http://localhost:3001",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    def assemble_cors_origins(cls, v: Union[str, List[str]]) -> List[str]:
        if isinstance(v, str):
            if v.startswith("[") and v.endswith("]"):
                try:
                    return json.loads(v)
                except Exception:
                    pass
            return [i.strip() for i in v.split(",") if i.strip()]
        elif isinstance(v, list):
            return v
        return ["*"]

    model_config = SettingsConfigDict(
        env_file=["server/.env", ".env"],
        case_sensitive=True,
        extra="ignore",
    )


settings = Settings()
