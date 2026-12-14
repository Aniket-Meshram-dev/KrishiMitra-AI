from contextlib import asynccontextmanager
import logging
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from server.app.core.config import settings
from server.app.core.database import init_db, seed_root_admin
from server.app.models import (  # noqa: F401 - register models before init_db
    User,
    Farm,
    DiseaseScan,
    SoilHealthRecord,
    ConsultationTicket,
    ConsultationMessage,
    ChatSession,
    ChatMessage,
    MandiPriceCache,
    MandiPriceHistory,
    OfficialAdvisory,
    SystemSetting,
)
from server.app.api.v1 import api_v1_router

logger = logging.getLogger("krishimitra")
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    if (
        settings.ENV.lower() == "production"
        and settings.JWT_SECRET_KEY == "krishimitra_super_secret_development_key_change_in_production"
    ):
        raise RuntimeError("SECURITY ERROR: Change default JWT_SECRET_KEY before running with ENV=production.")
    init_db()
    seed_root_admin()
    try:
        from server.app.core.database import SessionLocal
        db = SessionLocal()
        try:
            row = db.query(SystemSetting).filter(SystemSetting.key == "disease_confidence_threshold").first()
            if row and row.value:
                val = float(row.value)
                if 0.5 <= val <= 0.99:
                    settings.DISEASE_CONFIDENCE_THRESHOLD = val
        finally:
            db.close()
    except Exception:
        pass
    yield


app = FastAPI(
    title=settings.PROJECT_NAME,
    version="2.0.0",
    description="Production AI Agricultural Advisory System (Crop, Disease, Soil Health, Weather & Mandi)",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware (supports configured origins + Vercel deployments)
origins = settings.CORS_ORIGINS if isinstance(settings.CORS_ORIGINS, list) else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Production Security Headers Middleware
@app.middleware("http")
async def add_security_headers(request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "geolocation=(self)"
    return response


# Production Safe Error Handling (No raw stack traces leaked to clients)
@app.exception_handler(Exception)
async def global_exception_handler(request, exc):
    logger.error(f"Unhandled Exception on {request.method} {request.url.path}: {exc}", exc_info=True)
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again or contact support."},
    )


# Mount API Routers
app.include_router(api_v1_router, prefix=settings.API_V1_STR)


@app.get("/")
async def root():
    return {
        "project": "KrishiMitra AI - कृषी मित्र AI",
        "region": "Maharashtra, India (All 36 Districts)",
        "edition": "Production 5-Pillar Edition",
        "version": "2.0.0",
        "status": "online",
        "docs_url": "/docs",
        "api_v1": settings.API_V1_STR,
        "core_pillars": [
            "Crop Recommendation",
            "Plant Disease Detection",
            "Soil Health & Fertilizer Analysis",
            "Weather & Agro Advisory",
            "Live APMC Mandi Prices",
        ],
    }


@app.get("/health")
async def health_check():
    from server.ml_engine.disease_detector.predictor import disease_predictor
    from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS

    unique_classes = len(
        set(disease_predictor.class_names or []) | set(disease_predictor.orange_classes or [])
    )
    return {
        "status": "healthy",
        "env": settings.ENV,
        "confidence_threshold": settings.DISEASE_CONFIDENCE_THRESHOLD,
        "disease_model_status": disease_predictor.model_status,
        "disease_model_arch": disease_predictor.model_arch,
        "disease_classes": len(disease_predictor.class_names),
        "unique_disease_classes": unique_classes,
        "orange_specialist_classes": len(disease_predictor.orange_classes or []),
        "supported_crops": len(SUPPORTED_CROPS),
        "database": "configured",
    }


if __name__ == "__main__":
    import os
    import uvicorn

    port = int(os.getenv("PORT", "8000"))
    uvicorn.run("server.app.main:app", host="0.0.0.0", port=port, reload=True)
