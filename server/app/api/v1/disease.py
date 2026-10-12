import os
import json
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Header, Query
from sqlalchemy.orm import Session
from typing import Optional, List
from server.app.core.database import get_db
from server.app.core.config import settings
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User
from server.app.models.disease import DiseaseScan
from server.app.schemas.disease import DiseaseDetectionResponse
from server.ml_engine.disease_detector.predictor import disease_predictor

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
    db: Session = Depends(get_db)
):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Uploaded file must be a valid image (.jpg, .png, .webp)")

    image_bytes = await file.read()
    if len(image_bytes) == 0:
        raise HTTPException(status_code=400, detail="Empty image file received")

    # Guard against oversized files / memory exhaustion attacks (10MB limit)
    MAX_FILE_SIZE = 10 * 1024 * 1024
    if len(image_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Maximum allowed image size is 10MB.")

    resolved_lang = _resolve_lang(accept_language, lang)

    # Run inference with confidence threshold safety gate
    result = disease_predictor.predict_image(image_bytes, crop_hint=crop_hint, lang=resolved_lang)

    if result.get("status") == "error":
        raise HTTPException(
            status_code=503,
            detail=result.get("message", "Model unavailable. Trained PyTorch weights are missing, invalid, or class order mismatched.")
        )

    # Persist scan history
    saved_path = None
    try:
        upload_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads")
        os.makedirs(upload_dir, exist_ok=True)
        filename = f"scan_{abs(hash(image_bytes[:30]))}_{file.filename}"
        saved_path = os.path.join(upload_dir, filename)
        with open(saved_path, "wb") as f:
            f.write(image_bytes)
    except Exception:
        saved_path = None

    scan_record = DiseaseScan(
        user_id=current_user.id if current_user else None,
        crop=result.get("crop", "Unknown"),
        disease_predicted=result.get("disease_name", "Unknown"),
        confidence=result.get("confidence", 0.0),
        is_uncertain=result.get("is_uncertain", False),
        image_path=saved_path,
        recommended_treatment_json=json.dumps(result.get("chemical_treatment", []))
    )
    db.add(scan_record)
    db.commit()

    return result

@router.get("/history")
def get_scan_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Authentication required to view scan history")
    scans = db.query(DiseaseScan).filter(DiseaseScan.user_id == current_user.id).order_by(DiseaseScan.scanned_at.desc()).limit(20).all()
    return scans
