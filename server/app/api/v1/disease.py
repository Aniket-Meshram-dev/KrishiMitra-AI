import json
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Header, Query
from sqlalchemy.orm import Session
from typing import Optional
from server.app.core.database import get_db
from server.app.core.storage import upload_image_to_cloud
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User
from server.app.models.disease import DiseaseScan
from server.app.schemas.disease import DiseaseDetectionResponse
from server.ml_engine.disease_detector.predictor import disease_predictor
from server.ml_engine.disease_detector.labels import DISEASE_DETAILS

router = APIRouter(prefix="/disease", tags=["Plant Disease Detection"])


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


@router.post("/detect", response_model=DiseaseDetectionResponse)
async def detect_crop_disease(
    file: UploadFile = File(...),
    crop_hint: Optional[str] = Form(None),
    lang: Optional[str] = Form(None),
    accept_language: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a valid image (.jpg, .png, .webp)")

    image_bytes = await file.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image file received")

    MAX_FILE_SIZE = 10 * 1024 * 1024
    if len(image_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Maximum allowed image size is 10MB.")

    resolved_lang = _resolve_lang(accept_language, lang)

    result = disease_predictor.predict_image(image_bytes, crop_hint=crop_hint, lang=resolved_lang)

    if result.get("status") == "error":
        raise HTTPException(
            status_code=503,
            detail=result.get("message", "Model unavailable. Trained PyTorch weights are missing or invalid."),
        )

    # Upload only valid/uncertain leaf scans to Cloud Object Storage (skip rejected non-leaf junk)
    cloud_url = None
    if result.get("status") != "rejected":
        ext = file.filename.rsplit(".", 1)[-1] if file.filename and "." in file.filename else "jpg"
        cloud_url = upload_image_to_cloud(
            image_bytes,
            folder="disease-scans",
            extension=ext,
            content_type=file.content_type,
        )
    result["image_url"] = cloud_url

    scan_record = DiseaseScan(
        user_id=current_user.id if current_user else None,
        crop=result.get("crop", "Unknown"),
        disease_predicted=result.get("disease_name", "Unknown"),
        confidence=result.get("confidence", 0.0),
        is_uncertain=result.get("is_uncertain", False),
        image_path=cloud_url,
        recommended_treatment_json=json.dumps(result.get("chemical_treatment", []), ensure_ascii=False),
    )
    db.add(scan_record)
    db.commit()

    return result


def localize_scan_fields(crop_raw: Optional[str], disease_raw: Optional[str], lang: str):
    """Translates stored crop and disease names dynamically into mr, hi, or en."""
    c_raw = (crop_raw or "Unknown").strip()
    d_raw = (disease_raw or "Unknown").strip()

    if d_raw.lower() == "uncertain":
        d_loc = (
            "खात्रीशीर निदान नाही" if lang == "mr"
            else ("संदेहास्पद निदान" if lang == "hi" else "Uncertain")
        )
    elif d_raw.lower() == "not a clear leaf image":
        d_loc = (
            "पानाचे स्पष्ट छायाचित्र नाही" if lang == "mr"
            else ("स्पष्ट पत्ती का चित्र नहीं" if lang == "hi" else "Not a clear leaf image")
        )
    elif d_raw.lower() == "crop mismatch":
        d_loc = (
            "पीक जुळत नाही" if lang == "mr"
            else ("फसल मेल नहीं खाती" if lang == "hi" else "Crop mismatch")
        )
    else:
        d_loc = d_raw
        d_low = d_raw.lower()
        c_low_hint = c_raw.lower().split("/")[0].strip()
        matched = False
        # 1. Exact localized/canonical name match
        for info in DISEASE_DETAILS.values():
            candidates = {
                (info.get("disease") or "").lower(),
                (info.get("name_mr") or "").lower(),
                (info.get("name_hi") or "").lower(),
            }
            if d_low in candidates:
                d_loc = (
                    info.get("name_mr") if lang == "mr"
                    else (info.get("name_hi") if lang == "hi" else info.get("disease"))
                ) or d_raw
                matched = True
                break
        # 2. Crop + disease keyword overlap match (covers Gemini Vision variations like "Sugarcane Rust (Common Rust)")
        if not matched and lang in ("mr", "hi"):
            import re as _re
            d_tokens = {tok for tok in _re.findall(r"[a-z]+", d_low) if len(tok) >= 3 and tok not in {"common", "disease", "virus", "leaf"}}
            best_score = 0
            best_info = None
            for info in DISEASE_DETAILS.values():
                info_crop = (info.get("crop") or "").lower()
                if c_low_hint and c_low_hint != "unknown" and c_low_hint not in info_crop:
                    continue
                info_tokens = set(_re.findall(r"[a-z]+", (info.get("disease") or "").lower()))
                overlap = len(d_tokens & info_tokens)
                if overlap > best_score:
                    best_score = overlap
                    best_info = info
            if best_info and best_score >= 1:
                d_loc = (best_info.get("name_mr") if lang == "mr" else best_info.get("name_hi")) or d_raw

    c_loc = c_raw
    if c_raw.lower() in ("unknown", "अज्ञात"):
        c_loc = "अज्ञात" if lang in ("mr", "hi") else "Unknown"
    else:
        c_low = c_raw.lower().split("/")[0].strip()
        for info in DISEASE_DETAILS.values():
            c_opts = {
                (info.get("crop") or "").lower(),
                (info.get("crop") or "").lower().split("/")[0].strip(),
                (info.get("crop_mr") or "").lower(),
                (info.get("crop_hi") or "").lower(),
            }
            if c_raw.lower() in c_opts or c_low in c_opts:
                c_loc = (
                    info.get("crop_mr") if lang == "mr"
                    else (info.get("crop_hi") if lang == "hi" else info.get("crop"))
                ) or c_raw
                break

    return c_loc, d_loc


@router.get("/history")
def get_scan_history(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user:
        raise HTTPException(status_code=401, detail="Authentication required to view scan history")
    resolved_lang = _resolve_lang(accept_language, lang)
    scans = (
        db.query(DiseaseScan)
        .filter(DiseaseScan.user_id == current_user.id)
        .order_by(DiseaseScan.scanned_at.desc())
        .limit(20)
        .all()
    )
    out = []
    for s in scans:
        c_loc, d_loc = localize_scan_fields(s.crop, s.disease_predicted, resolved_lang)
        out.append({
            "id": s.id,
            "user_id": s.user_id,
            "crop": c_loc,
            "disease_predicted": d_loc,
            "confidence": s.confidence,
            "is_uncertain": s.is_uncertain,
            "image_path": s.image_path,
            "recommended_treatment_json": s.recommended_treatment_json,
            "scanned_at": s.scanned_at.isoformat() if s.scanned_at else None,
        })
    return out
