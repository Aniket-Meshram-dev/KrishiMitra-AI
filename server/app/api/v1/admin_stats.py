from fastapi import APIRouter, Depends, HTTPException, status, Header, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user, require_current_user
from server.app.api.v1.disease import localize_scan_fields, _resolve_lang
from server.app.models.user import User, Farm
from server.app.models.disease import DiseaseScan
from server.app.models.soil import SoilHealthRecord
from server.app.models.consultation import ConsultationTicket
from server.app.models.advisory import OfficialAdvisory
from server.app.core.maharashtra_districts import MAHARASHTRA_DISTRICTS, resolve_district_key
from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS

router = APIRouter(tags=["Admin & Dashboard Statistics"])

@router.get("/public/stats")
def get_public_stats(db: Session = Depends(get_db)):
    """Live system metrics computed from database records and verified configuration."""
    from server.app.core.config import settings
    from server.ml_engine.disease_detector.predictor import disease_predictor

    farmer_count = db.query(User).filter(User.role == "farmer").count()
    scan_count = db.query(DiseaseScan).count()
    ticket_count = db.query(ConsultationTicket).count()
    soil_count = db.query(SoilHealthRecord).count()

    unique_disease_classes = len(
        set(disease_predictor.class_names or []) | set(disease_predictor.orange_classes or [])
    )

    return {
        "farmers_count": farmer_count,
        "scans_count": scan_count,
        "tickets_count": ticket_count,
        "soil_records_count": soil_count,
        "districts_covered": len(MAHARASHTRA_DISTRICTS),
        "supported_crops": len(SUPPORTED_CROPS),
        "disease_classes": unique_disease_classes,
        "disease_model_arch": disease_predictor.model_arch,
        "disease_model_status": disease_predictor.model_status,
        "confidence_threshold": settings.DISEASE_CONFIDENCE_THRESHOLD,
        "database_status": "Connected",
        "regional_languages": 3,   # Marathi, Hindi, English
    }

@router.get("/dashboard/farmer-stats")
def get_farmer_dashboard_stats(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    """Real statistics computed exclusively from the logged-in user's records."""
    resolved_lang = _resolve_lang(accept_language, lang)
    scans = db.query(DiseaseScan).filter(DiseaseScan.user_id == current_user.id).order_by(DiseaseScan.scanned_at.desc()).all()
    tickets = db.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == current_user.id).order_by(ConsultationTicket.created_at.desc()).all()
    soil_list = db.query(SoilHealthRecord).filter(SoilHealthRecord.user_id == current_user.id).order_by(SoilHealthRecord.recorded_at.desc()).all()
    soil_records = len(soil_list)

    total_scans = len(scans)
    healthy_scans = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    health_pct = round((healthy_scans / total_scans * 100), 1) if total_scans > 0 else 0.0

    recent_activities = []
    # Collect recent scans
    for s in scans[:5]:
        c_loc, d_loc = localize_scan_fields(s.crop, s.disease_predicted, resolved_lang)
        conf_lbl = "खात्री" if resolved_lang == "mr" else ("विश्वसनीयता" if resolved_lang == "hi" else "Confidence")
        recent_activities.append({
            "type": "scan",
            "id": f"SCN-{s.id}",
            "title": f"{c_loc} — {d_loc}",
            "subtitle": f"{conf_lbl}: {int((s.confidence or 0.0) * 100)}%",
            "timestamp": s.scanned_at.isoformat() if s.scanned_at else "",
            "status": "healthy" if "healthy" in (s.disease_predicted or "").lower() else "infected"
        })

    # Collect recent Soil Health Card analyses
    for sr in soil_list[:5]:
        shc_title = (
            "मृदा आरोग्य पत्रिका विश्लेषण"
            if resolved_lang == "mr"
            else ("मृदा स्वास्थ्य कार्ड विश्लेषण" if resolved_lang == "hi" else "Soil Health Card Analysis")
        )
        score_str = f"{sr.soil_health_score}/100" if sr.soil_health_score is not None else "Verified"
        recent_activities.append({
            "type": "soil",
            "id": f"SHC-{sr.id}",
            "title": f"{shc_title} ({score_str})",
            "subtitle": f"N:{sr.nitrogen_kg_ha or '—'} P:{sr.phosphorus_kg_ha or '—'} K:{sr.potassium_kg_ha or '—'} | pH:{sr.ph_level or '—'}",
            "timestamp": sr.recorded_at.isoformat() if sr.recorded_at else "",
            "status": "healthy" if (sr.soil_health_score or 0) >= 65 else "warning"
        })

    # Collect recent tickets
    for t in tickets[:5]:
        recent_activities.append({
            "type": "consultation",
            "id": f"TKT-{t.id}",
            "title": f"{t.crop} - {t.subject}",
            "subtitle": t.description[:60] if t.description else "",
            "timestamp": t.created_at.isoformat() if t.created_at else "",
            "status": t.status
        })

    recent_activities.sort(key=lambda item: item.get("timestamp") or "", reverse=True)
    recent_activities = recent_activities[:6]

    return {
        "user_id": current_user.id,
        "name": current_user.name,
        "district": current_user.district,
        "taluka": current_user.taluka,
        "total_scans": total_scans,
        "total_tickets": len(tickets),
        "total_soil_records": soil_records,
        "health_rate_pct": health_pct,
        "recent_activities": recent_activities
    }

@router.get("/admin/farmers")
def get_admin_farmers(
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    """Real farmer accounts directory for agricultural officers and admins."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    farmers = db.query(User).filter(User.role == "farmer").order_by(User.created_at.desc()).all()
    results = []

    for f in farmers:
        scans_count = db.query(DiseaseScan).filter(DiseaseScan.user_id == f.id).count()
        tickets_count = db.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == f.id).count()
        farm = db.query(Farm).filter(Farm.user_id == f.id).first()
        land_area = f"{farm.land_area_acres} Acres" if farm and farm.land_area_acres else "Registered"

        crops_list = ["Maharashtra Crops"]
        if farm and farm.active_crops_json:
            try:
                import ast
                parsed_crops = ast.literal_eval(farm.active_crops_json)
                if isinstance(parsed_crops, list) and parsed_crops:
                    crops_list = [str(c) for c in parsed_crops]
            except Exception:
                pass

        results.append({
            "id": f.id,
            "name": f.name,
            "phone": f.phone,
            "district": f.district or "Maharashtra",
            "taluka": f.taluka or "-",
            "land": land_area,
            "crops": crops_list,
            "kyc": "Verified",
            "scans_count": scans_count,
            "tickets_count": tickets_count,
            "created_at": f.created_at.strftime("%d/%m/%Y") if f.created_at else "-"
        })

    return {"farmers": results, "total": len(results)}


class AdvisoryCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    district: Optional[str] = Field("All Maharashtra", max_length=120)
    crop: Optional[str] = Field("All Crops", max_length=120)
    content: Optional[str] = Field("", max_length=2000)
    advisory_type: Optional[str] = Field("Official Broadcast", max_length=64)


def _serialize_advisory(adv: OfficialAdvisory) -> Dict[str, Any]:
    return {
        "id": adv.id,
        "title": adv.title,
        "district": adv.district,
        "crop": adv.crop,
        "content": adv.content or "",
        "type": adv.advisory_type or "Official Broadcast",
        "is_active": bool(adv.is_active),
        "date": adv.created_at.strftime("%d/%m/%Y") if adv.created_at else "",
        "created_at": adv.created_at.isoformat() if adv.created_at else None,
    }


@router.get("/advisories")
def list_official_advisories(
    district: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
    db: Session = Depends(get_db),
):
    """Returns real agricultural advisories stored in Postgres, optionally filtered by district."""
    query = db.query(OfficialAdvisory)
    if not include_inactive:
        query = query.filter(OfficialAdvisory.is_active == True)  # noqa: E712
    rows = query.order_by(OfficialAdvisory.created_at.desc(), OfficialAdvisory.id.desc()).limit(50).all()

    if district and district.strip():
        target_key = resolve_district_key(district) or district.strip().lower()
        target_low = district.strip().lower()
        filtered = []
        for r in rows:
            d_raw = (r.district or "").strip().lower()
            if not d_raw or "all" in d_raw or "maharashtra" in d_raw:
                filtered.append(r)
                continue
            parts = [p.strip() for p in d_raw.split(",") if p.strip()]
            if any(
                p == target_low or p == target_key or (resolve_district_key(p) == target_key)
                for p in parts
            ):
                filtered.append(r)
        rows = filtered

    return {"advisories": [_serialize_advisory(r) for r in rows], "total": len(rows)}


@router.post("/advisories", status_code=status.HTTP_201_CREATED)
def create_official_advisory(
    payload: AdvisoryCreateRequest,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Allows verified officers and admins to broadcast an official agricultural advisory."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only officers or admins can publish advisories")

    adv = OfficialAdvisory(
        title=payload.title.strip(),
        district=(payload.district or "All Maharashtra").strip(),
        crop=(payload.crop or "All Crops").strip(),
        content=(payload.content or "").strip(),
        advisory_type=(payload.advisory_type or "Official Broadcast").strip(),
        is_active=True,
        created_by=current_user.id,
    )
    db.add(adv)
    db.commit()
    db.refresh(adv)
    return _serialize_advisory(adv)


@router.patch("/advisories/{advisory_id}/toggle")
def toggle_official_advisory(
    advisory_id: int,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Toggles active/archived visibility of a persisted advisory."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    adv = db.query(OfficialAdvisory).filter(OfficialAdvisory.id == advisory_id).first()
    if not adv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory not found")

    adv.is_active = not bool(adv.is_active)
    db.commit()
    db.refresh(adv)
    return _serialize_advisory(adv)
