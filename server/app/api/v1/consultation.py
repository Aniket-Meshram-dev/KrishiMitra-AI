from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File, Form, status
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any
from server.app.core.database import get_db
from server.app.core.storage import upload_image_to_cloud
from server.app.core.maharashtra_districts import get_district_meta, resolve_district_key
from server.app.core.maharashtra_agro_zones import get_district_agronomy
from server.app.api.v1.auth import get_current_user, require_current_user
from server.app.models.user import User
from server.app.models.consultation import ConsultationTicket
from server.app.schemas.consultation import ConsultationCreate, ConsultationResponse, ConsultationReview
from server.ml_engine.crop_recommender.dataset import CROP_METADATA, SUPPORTED_CROPS

router = APIRouter(prefix="/consultation", tags=["Officer Consultation & Escalations"])


def _resolve_lang(lang_param: Optional[str] = None, accept_language: Optional[str] = None) -> str:
    if lang_param and lang_param.strip().lower() in ("mr", "hi", "en"):
        return lang_param.strip().lower()
    if accept_language:
        al = accept_language.lower()
        if "mr" in al:
            return "mr"
        if "hi" in al:
            return "hi"
        if "en" in al:
            return "en"
    return "en"


def _serialize_ticket(ticket: ConsultationTicket, fallback_district: Optional[str] = None) -> ConsultationResponse:
    farmer_dist = fallback_district or (ticket.farmer.district if getattr(ticket, "farmer", None) else None)
    data = {
        "id": ticket.id,
        "farmer_id": ticket.farmer_id,
        "crop": ticket.crop,
        "subject": ticket.subject,
        "status": ticket.status,
        "image_url": ticket.image_url,
        "description": ticket.description,
        "district": farmer_dist,
        "officer_response": ticket.officer_response,
        "created_at": ticket.created_at,
        "updated_at": ticket.updated_at,
    }
    return ConsultationResponse.model_validate(data)


@router.get("/desk")
def get_consultation_desk_info(
    district: str = "Amravati",
    lang: Optional[str] = None,
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
) -> Dict[str, Any]:
    """Returns district KVK/SAU agro-zone desk metadata and all 39 supported crops."""
    resolved_lang = _resolve_lang(lang, accept_language)
    d_key = resolve_district_key(district) or "amravati"
    _, d_meta = get_district_meta(district)
    agro = get_district_agronomy(d_key)

    crops_catalog = []
    for ck in SUPPORTED_CROPS:
        cmeta = CROP_METADATA.get(ck, {})
        value = cmeta.get("displayName") or ck.replace("_", " ").title()
        label = (cmeta.get("names") or {}).get(resolved_lang) or value
        crops_catalog.append({"key": ck, "value": value, "label": label})

    primary_crops = []
    for ck in agro.get("primary_crops", [])[:6]:
        cmeta = CROP_METADATA.get(ck, {})
        primary_crops.append({
            "key": ck,
            "value": cmeta.get("displayName") or ck.replace("_", " ").title(),
            "label": (cmeta.get("names") or {}).get(resolved_lang) or ck.title(),
        })

    return {
        "district": d_meta.get(f"name_{resolved_lang}") or d_meta.get("name", district),
        "district_key": d_meta.get("name", district),
        "agro_zone": (agro.get("agro_zone") or {}).get(resolved_lang) or (agro.get("agro_zone") or {}).get("en", ""),
        "soil_type": (agro.get("dominant_soil") or {}).get(resolved_lang) or (agro.get("dominant_soil") or {}).get("en", ""),
        "primary_crops": primary_crops,
        "supported_crops": crops_catalog,
        "kvk_helpline": "1800-180-1551",
    }


@router.post("/escalate", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
def create_consultation_ticket(
    ticket_in: ConsultationCreate,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    ticket = ConsultationTicket(
        farmer_id=current_user.id,
        crop=ticket_in.crop.strip() or "Orange",
        subject=ticket_in.subject.strip(),
        description=ticket_in.description.strip(),
        image_url=ticket_in.image_url,
        status="pending"
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return _serialize_ticket(ticket, fallback_district=ticket_in.district or current_user.district)


@router.post("/escalate-with-image", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
async def create_consultation_ticket_with_image(
    crop: str = Form(...),
    subject: str = Form(...),
    description: str = Form(...),
    district: Optional[str] = Form(None),
    file: Optional[UploadFile] = File(None),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    cloud_url: Optional[str] = None
    if file is not None:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Please upload a valid image file (JPEG, PNG, WEBP).")
        image_bytes = await file.read()
        if len(image_bytes) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image size must be under 10 MB.")
        if image_bytes:
            ext = file.filename.rsplit(".", 1)[-1] if file.filename and "." in file.filename else "jpg"
            cloud_url = upload_image_to_cloud(
                image_bytes,
                folder="consultations",
                extension=ext,
                content_type=file.content_type,
            )

    ticket = ConsultationTicket(
        farmer_id=current_user.id,
        crop=crop.strip() or "Orange",
        subject=subject.strip(),
        description=description.strip(),
        image_url=cloud_url,
        status="pending",
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return _serialize_ticket(ticket, fallback_district=district or current_user.district)


@router.get("/tickets", response_model=List[ConsultationResponse])
def get_tickets(
    lang: Optional[str] = None,
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    query = db.query(ConsultationTicket)
    if current_user and current_user.role == "farmer":
        query = query.filter(ConsultationTicket.farmer_id == current_user.id)
    # Officers and Admins can view all tickets
    tickets = query.order_by(ConsultationTicket.created_at.desc()).limit(50).all()
    return [_serialize_ticket(t) for t in tickets]


@router.post("/review", response_model=ConsultationResponse)
def review_ticket(
    review_in: ConsultationReview,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    if current_user.role not in ["officer", "admin"]:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Agricultural Extension Officers and Admins can submit reviews"
        )

    ticket = db.query(ConsultationTicket).filter(ConsultationTicket.id == review_in.ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Consultation ticket not found")

    ticket.assigned_officer_id = current_user.id
    ticket.officer_response = review_in.officer_response
    ticket.status = review_in.status
    db.commit()
    db.refresh(ticket)
    return _serialize_ticket(ticket)

