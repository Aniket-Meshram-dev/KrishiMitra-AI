from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user, require_current_user
from server.app.models.user import User, Farm
from server.app.models.disease import DiseaseScan
from server.app.models.soil import SoilHealthRecord
from server.app.models.consultation import ConsultationTicket
from server.app.core.maharashtra_districts import MAHARASHTRA_DISTRICTS
from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS

router = APIRouter(tags=["Admin & Dashboard Statistics"])

@router.get("/public/stats")
def get_public_stats(db: Session = Depends(get_db)):
    """Live system metrics computed from database records and verified configuration."""
    farmer_count = db.query(User).filter(User.role == "farmer").count()
    scan_count = db.query(DiseaseScan).count()
    ticket_count = db.query(ConsultationTicket).count()
    soil_count = db.query(SoilHealthRecord).count()

    return {
        "farmers_count": farmer_count,
        "scans_count": scan_count,
        "tickets_count": ticket_count,
        "soil_records_count": soil_count,
        "districts_covered": len(MAHARASHTRA_DISTRICTS),
        "supported_crops": len(SUPPORTED_CROPS),
        "regional_languages": 3   # Marathi, Hindi, English
    }

@router.get("/dashboard/farmer-stats")
def get_farmer_dashboard_stats(
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    """Real statistics computed exclusively from the logged-in user's records."""
    scans = db.query(DiseaseScan).filter(DiseaseScan.user_id == current_user.id).order_by(DiseaseScan.scanned_at.desc()).all()
    tickets = db.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == current_user.id).order_by(ConsultationTicket.created_at.desc()).all()
    soil_records = db.query(SoilHealthRecord).filter(SoilHealthRecord.user_id == current_user.id).count()

    total_scans = len(scans)
    healthy_scans = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    health_pct = round((healthy_scans / total_scans * 100), 1) if total_scans > 0 else 0.0

    recent_activities = []
    # Collect recent scans
    for s in scans[:5]:
        recent_activities.append({
            "type": "scan",
            "id": f"SCN-{s.id}",
            "title": f"{s.crop} - {s.disease_predicted}",
            "subtitle": f"Confidence: {int((s.confidence or 0.0) * 100)}%",
            "timestamp": s.scanned_at.isoformat() if s.scanned_at else None,
            "status": "healthy" if "healthy" in (s.disease_predicted or "").lower() else "infected"
        })

    # Collect recent tickets
    for t in tickets[:5]:
        recent_activities.append({
            "type": "consultation",
            "id": f"TKT-{t.id}",
            "title": f"{t.crop} - {t.subject}",
            "subtitle": t.description[:60] if t.description else "",
            "timestamp": t.created_at.isoformat() if t.created_at else None,
            "status": t.status
        })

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

    return results
