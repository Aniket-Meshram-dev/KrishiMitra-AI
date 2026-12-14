import json
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Header, Query
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session
from typing import Any, Dict, Optional
from server.app.core.database import get_db
from server.app.core.storage import upload_image_to_cloud
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User
from server.app.models.soil import SoilHealthRecord
from server.app.schemas.soil_card import SoilCardParseResponse, SoilCardCalculateRequest
from server.ml_engine.ocr_engine.parser import soil_card_parser

router = APIRouter(prefix="/soil-card", tags=["Soil Health Card OCR"])


def _serialize_soil_notes(result: Dict[str, Any], district: str, source_mode: str, lang: str) -> str:
    payload = {
        "district": district,
        "source_mode": source_mode,
        "lang": lang,
        "health_grade": result.get("health_grade"),
        "agro_zone": result.get("agro_zone"),
        "dominant_soil": result.get("dominant_soil"),
        "recommended_amendments": result.get("recommended_amendments") or [],
        "suggested_crops": result.get("suggested_crops") or [],
        "soil_rating": result.get("soil_rating") or {},
        "micronutrient_status": result.get("micronutrient_status") or {},
        "score_breakdown": result.get("score_breakdown") or [],
    }
    return json.dumps(payload, ensure_ascii=False)


def extract_soil_detail(record: SoilHealthRecord, lang: str = "en", fallback_district: str = "Nashik") -> Dict[str, Any]:
    """Returns complete structured soil analysis in requested language from saved DB record."""
    saved: Dict[str, Any] = {}
    if record.recommendation_notes:
        try:
            parsed = json.loads(record.recommendation_notes)
            if isinstance(parsed, dict):
                saved = parsed
        except Exception:
            pass

    district = saved.get("district") or fallback_district or "Nashik"
    values = {
        "nitrogen_kg_ha": record.nitrogen_kg_ha,
        "phosphorus_kg_ha": record.phosphorus_kg_ha,
        "potassium_kg_ha": record.potassium_kg_ha,
        "ph": record.ph_level,
        "ec": record.electrical_conductivity,
        "organic_carbon_percent": record.organic_carbon_pct,
        "sulphur_ppm": record.sulphur_ppm,
        "zinc_ppm": record.zinc_ppm,
        "iron_ppm": record.iron_ppm,
        "boron_ppm": record.boron_ppm,
    }
    recomputed = soil_card_parser.calculate_analysis(
        values,
        card_number=record.card_identifier or "Soil Health Record",
        lang=lang,
        district=district,
    )
    return {
        "id": record.id,
        "card_identifier": record.card_identifier,
        "district": district,
        "source_mode": saved.get("source_mode") or ("ocr" if record.image_url else "manual"),
        "soil_health_score": record.soil_health_score if record.soil_health_score is not None else recomputed.get("soil_health_score"),
        "health_grade": recomputed.get("health_grade") or saved.get("health_grade"),
        "agro_zone": recomputed.get("agro_zone") or saved.get("agro_zone"),
        "dominant_soil": recomputed.get("dominant_soil") or saved.get("dominant_soil"),
        "extracted_values": values,
        "soil_rating": recomputed.get("soil_rating") or saved.get("soil_rating") or {},
        "micronutrient_status": recomputed.get("micronutrient_status") or saved.get("micronutrient_status") or {},
        "recommended_amendments": recomputed.get("recommended_amendments") or saved.get("recommended_amendments") or (
            [s.strip() for s in record.recommendation_notes.split(";") if s.strip()] if record.recommendation_notes and not saved else []
        ),
        "suggested_crops": recomputed.get("suggested_crops") or saved.get("suggested_crops") or [],
        "score_breakdown": recomputed.get("score_breakdown") or saved.get("score_breakdown") or [],
        "image_url": record.image_url,
        "recorded_at": record.recorded_at.isoformat() if record.recorded_at else None,
    }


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
    district: Optional[str] = Form("Nashik"),
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a valid image (.jpg, .png, .webp)")

    image_bytes = await file.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image received")

    if len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Image too large. Max 10MB allowed.")

    resolved_lang = _resolve_lang(accept_language, lang)
    filename = file.filename
    content_type = file.content_type

    def _process_soil_card() -> Dict[str, Any]:
        result = soil_card_parser.parse_image(image_bytes, lang=resolved_lang, district=district or "Nashik")
        vals = result.get("extracted_values") or {}

        cloud_url = None
        if result.get("status") == "success" and vals:
            ext = filename.rsplit(".", 1)[-1] if filename and "." in filename else "jpg"
            cloud_url = upload_image_to_cloud(
                image_bytes, folder="soil-cards", extension=ext, content_type=content_type
            )
            result["image_url"] = cloud_url

            record = SoilHealthRecord(
                user_id=current_user.id if current_user else None,
                card_identifier=result["card_number"],
                nitrogen_kg_ha=vals.get("nitrogen_kg_ha"),
                phosphorus_kg_ha=vals.get("phosphorus_kg_ha"),
                potassium_kg_ha=vals.get("potassium_kg_ha"),
                ph_level=vals.get("ph"),
                organic_carbon_pct=vals.get("organic_carbon_percent"),
                electrical_conductivity=vals.get("ec"),
                sulphur_ppm=vals.get("sulphur_ppm"),
                zinc_ppm=vals.get("zinc_ppm"),
                iron_ppm=vals.get("iron_ppm"),
                boron_ppm=vals.get("boron_ppm"),
                soil_health_score=result.get("soil_health_score"),
                image_url=cloud_url,
                recommendation_notes=_serialize_soil_notes(result, district or "Nashik", "ocr", resolved_lang),
            )
            db.add(record)
            db.commit()

        return result

    return await run_in_threadpool(_process_soil_card)


@router.post("/calculate", response_model=SoilCardParseResponse)
def calculate_manual_soil_card(
    payload: SoilCardCalculateRequest,
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resolved_lang = _resolve_lang(accept_language, lang)
    card_label = (
        "शेतकऱ्याने भरलेली माहिती"
        if resolved_lang == "mr"
        else ("किसान द्वारा दर्ज विवरण" if resolved_lang == "hi" else "Manual Farmer Entry")
    )

    result = soil_card_parser.calculate_analysis(
        payload.model_dump(),
        card_number=card_label,
        lang=resolved_lang,
        district=payload.district or "Nashik",
    )

    vals = result.get("extracted_values") or {}
    record = SoilHealthRecord(
        user_id=current_user.id if current_user else None,
        card_identifier=card_label,
        nitrogen_kg_ha=vals.get("nitrogen_kg_ha"),
        phosphorus_kg_ha=vals.get("phosphorus_kg_ha"),
        potassium_kg_ha=vals.get("potassium_kg_ha"),
        ph_level=vals.get("ph"),
        organic_carbon_pct=vals.get("organic_carbon_percent"),
        electrical_conductivity=vals.get("ec"),
        sulphur_ppm=vals.get("sulphur_ppm"),
        zinc_ppm=vals.get("zinc_ppm"),
        iron_ppm=vals.get("iron_ppm"),
        boron_ppm=vals.get("boron_ppm"),
        soil_health_score=result.get("soil_health_score"),
        recommendation_notes=_serialize_soil_notes(result, payload.district or "Nashik", "manual", resolved_lang),
    )
    db.add(record)
    db.commit()

    return result
