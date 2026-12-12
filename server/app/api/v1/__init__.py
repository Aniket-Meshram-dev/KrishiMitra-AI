from fastapi import APIRouter
from server.app.api.v1.auth import router as auth_router
from server.app.api.v1.disease import router as disease_router
from server.app.api.v1.recommendation import router as reco_router
from server.app.api.v1.chat import router as chat_router
from server.app.api.v1.weather_mandi import router as weather_router
from server.app.api.v1.soil_card import router as soil_router
from server.app.api.v1.schemes import router as schemes_router
from server.app.api.v1.consultation import router as consult_router
from server.app.api.v1.admin_stats import router as admin_stats_router
from server.app.api.v1.officer import router as officer_router
from server.app.api.v1.help_guide import router as help_router

api_v1_router = APIRouter()

api_v1_router.include_router(auth_router)
api_v1_router.include_router(disease_router)
api_v1_router.include_router(reco_router)
api_v1_router.include_router(chat_router)
api_v1_router.include_router(weather_router)
api_v1_router.include_router(soil_router)
api_v1_router.include_router(schemes_router)
api_v1_router.include_router(consult_router)
api_v1_router.include_router(admin_stats_router)
api_v1_router.include_router(officer_router)
api_v1_router.include_router(help_router)
