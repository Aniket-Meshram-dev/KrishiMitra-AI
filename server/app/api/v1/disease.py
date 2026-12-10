import json
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Header
from sqlalchemy.orm import Session
from typing import Optional
from server.app.core.database import get_db
from server.app.core.storage import upload_image_to_cloud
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


@router.get("/history")
def get_scan_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not current_user:
        raise HTTPException(status_code=401, detail="Authentication required to view scan history")
    scans = (
        db.query(DiseaseScan)
        .filter(DiseaseScan.user_id == current_user.id)
        .order_by(DiseaseScan.scanned_at.desc())
        .limit(20)
        .all()
    )
    return scans
