from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from server.app.core.config import settings
from server.app.core.database import engine, Base
from server.app.models import (
    User, Farm, DiseaseScan, SoilHealthRecord, ConsultationTicket,
    ConsultationMessage, ChatSession, ChatMessage, MandiPriceCache
)
from server.app.api.v1 import api_v1_router

# Create database tables automatically
Base.metadata.create_all(bind=engine)

app = FastAPI(
    title=settings.PROJECT_NAME,
    version="1.0.0",
    description="Grounded, High-Precision AI Agricultural Advisory System for Maharashtra Farmers (B.Tech Mega Project UCBIL0771)",
    docs_url="/docs",
    redoc_url="/redoc"
)

# CORS Middleware
origins = settings.CORS_ORIGINS if isinstance(settings.CORS_ORIGINS, list) else ["*"]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

import logging

logger = logging.getLogger("krishimitra")
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(name)s: %(message)s")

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
    from fastapi.responses import JSONResponse
    return JSONResponse(
        status_code=500,
        content={"detail": "An internal server error occurred. Please try again or contact support."}
    )

# Mount API Routers
app.include_router(api_v1_router, prefix=settings.API_V1_STR)

@app.get("/")
def root():
    return {
        "project": "KrishiMitra AI - कृषी मित्र AI",
        "region": "Maharashtra, India",
        "edition": "Maharashtra In-Scope Edition",
        "version": "1.0.0",
        "status": "online",
        "docs_url": "/docs",
        "api_v1": settings.API_V1_STR,
        "in_scope_crops": [
            "Tomato", "Potato", "Grape", "Maize (Corn)",
            "Cotton", "Banana", "Sugarcane", "Pomegranate"
        ]
    }

@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "confidence_threshold": settings.DISEASE_CONFIDENCE_THRESHOLD,
        "database": "connected"
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server.app.main:app", host="0.0.0.0", port=8000, reload=True)
