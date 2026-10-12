from fastapi import APIRouter, UploadFile, File, Depends, HTTPException, Header, Query
from sqlalchemy.orm import Session
from typing import Optional
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User
from server.app.models.soil import SoilHealthRecord
from server.app.schemas.soil_card import SoilCardParseResponse, SoilCardCalculateRequest
from server.ml_engine.ocr_engine.parser import soil_card_parser

router = APIRouter(prefix="/soil-card", tags=["Soil Health Card OCR"])

def _resolve_lang(accept_language: Optional[str] = None, lang: Optional[str] = None) -> str:
    if lang in ("mr", "hi", "en"):
        return lang
    if accept_language:
        al = accept_language.lower().strip()
        if al.startswith("mr"):
            return "mr"
        if al.startswith("hi"):
            return "hi"
        if al.startswith("en"):
            return "en"
    return "en"

@router.post("/parse", response_model=SoilCardParseResponse)
async def parse_soil_health_card(
    file: UploadFile = File(...),
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a valid image (.jpg, .png)")

    image_bytes = await file.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image received")

    resolved_lang = _resolve_lang(accept_language, lang)
    result = soil_card_parser.parse_image(image_bytes, lang=resolved_lang)
    vals = result.get("extracted_values") or {}

    # Only persist record if successfully read with nutrients
    if result.get("status") == "success" and vals:
        record = SoilHealthRecord(
            user_id=current_user.id if current_user else None,
            card_identifier=result["card_number"],
            nitrogen_kg_ha=vals.get("nitrogen_kg_ha"),
            phosphorus_kg_ha=vals.get("phosphorus_kg_ha"),
            potassium_kg_ha=vals.get("potassium_kg_ha"),
            ph_level=vals.get("ph"),
            organic_carbon_pct=vals.get("organic_carbon_percent"),
            recommendation_notes="; ".join(result.get("recommended_amendments", []))
        )
        db.add(record)
        db.commit()

    return result

@router.post("/calculate", response_model=SoilCardParseResponse)
def calculate_manual_soil_card(
    payload: SoilCardCalculateRequest,
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    resolved_lang = _resolve_lang(accept_language, lang)
    card_label = "शेतकऱ्याने भरलेली माहिती" if resolved_lang == "mr" else ("किसान द्वारा दर्ज विवरण" if resolved_lang == "hi" else "Manual Farmer Entry")

    result = soil_card_parser.calculate_analysis(payload.model_dump(), card_number=card_label, lang=resolved_lang)
    
    vals = result.get("extracted_values") or {}
    record = SoilHealthRecord(
        user_id=current_user.id if current_user else None,
        card_identifier=card_label,
        nitrogen_kg_ha=vals.get("nitrogen_kg_ha"),
        phosphorus_kg_ha=vals.get("phosphorus_kg_ha"),
        potassium_kg_ha=vals.get("potassium_kg_ha"),
        ph_level=vals.get("ph"),
        organic_carbon_pct=vals.get("organic_carbon_percent"),
        recommendation_notes="; ".join(result.get("recommended_amendments", []))
    )
    db.add(record)
    db.commit()

    return result
