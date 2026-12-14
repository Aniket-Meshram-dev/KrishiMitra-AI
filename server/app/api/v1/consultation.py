from fastapi import APIRouter, Depends, HTTPException, Header, UploadFile, File, Form, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session, joinedload
from typing import List, Optional, Dict, Any
from server.app.core.database import get_db
from server.app.core.storage import upload_image_to_cloud
from server.app.core.maharashtra_districts import get_district_meta, resolve_district_key
from server.app.core.maharashtra_agro_zones import get_district_agronomy
from server.app.api.v1.auth import _PROFILE_SOIL_OPTIONS, _parse_crops_list, get_current_user, require_current_user
from server.app.models.user import Farm, User
from server.app.models.consultation import ConsultationTicket
from server.app.models.system_setting import SystemSetting
from server.app.schemas.consultation import (
    ConsultationAssignRequest,
    ConsultationCreate,
    ConsultationResponse,
    ConsultationReview,
)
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


def _localize_crop_label(raw_crop: Optional[str], lang: str) -> str:
    val = (raw_crop or "").strip()
    if not val:
        return ""
    low = val.lower()
    for ck, meta in CROP_METADATA.items():
        disp = (meta.get("displayName") or "").strip()
        names = meta.get("names") or {}
        if low in {
            ck.lower(),
            ck.replace("_", " ").lower(),
            disp.lower(),
            (names.get("en") or "").lower(),
            (names.get("hi") or "").lower(),
            (names.get("mr") or "").lower(),
        }:
            return names.get(lang) or disp or val
    return val


def _localize_ticket_status(raw_status: Optional[str], lang: str) -> str:
    low = (raw_status or "pending").lower()
    labels = {
        "pending": {"mr": "प्रतीक्षेत", "hi": "लंबित", "en": "Pending"},
        "open": {"mr": "प्रतीक्षेत", "hi": "लंबित", "en": "Pending"},
        "in_progress": {"mr": "नेमलेले", "hi": "आवंटित", "en": "Assigned"},
        "reviewed": {"mr": "तपासलेले", "hi": "समीक्षित", "en": "Reviewed"},
        "resolved": {"mr": "सोडवलेले", "hi": "सुलझाया गया", "en": "Resolved"},
        "answered": {"mr": "उत्तर दिलेले", "hi": "उत्तर दिया गया", "en": "Resolved"},
    }
    entry = labels.get(low)
    return (entry.get(lang) or entry["en"]) if entry else (raw_status or "Pending")


def _serialize_ticket(
    ticket: ConsultationTicket,
    fallback_district: Optional[str] = None,
    resolved_lang: str = "en",
    farm: Optional[Farm] = None,
) -> ConsultationResponse:
    farmer_obj = getattr(ticket, "farmer", None)
    officer_obj = getattr(ticket, "assigned_officer", None)
    farmer_dist = fallback_district or (farmer_obj.district if farmer_obj else None)
    dist_clean = (farmer_dist or "").strip()
    _, d_meta = get_district_meta(dist_clean) if dist_clean else (None, {})
    dist_label = d_meta.get(resolved_lang) or d_meta.get("name") or dist_clean or None

    taluka_val = (getattr(farmer_obj, "taluka", None) or "").strip() if farmer_obj else ""
    if taluka_val == "-":
        taluka_val = ""
    village_val = (getattr(farmer_obj, "village", None) or "").strip() if farmer_obj else ""

    acres_val = None
    soil_label = None
    crops_labels: List[str] = []
    if farm:
        if farm.land_area_acres is not None and float(farm.land_area_acres) > 0:
            acres_val = round(float(farm.land_area_acres), 1)
        if farm.soil_type:
            raw_soil = farm.soil_type.strip()
            low_soil = raw_soil.lower()
            matched_soil = next(
                (o.get(resolved_lang) or o.get("en") for o in _PROFILE_SOIL_OPTIONS if (o.get("value") or "").lower() == low_soil),
                None,
            )
            soil_label = matched_soil or raw_soil
        for c in _parse_crops_list(farm.active_crops_json):
            crops_labels.append(_localize_crop_label(c, resolved_lang) or c)

    data = {
        "id": ticket.id,
        "farmer_id": ticket.farmer_id,
        "farmer_name": farmer_obj.name if farmer_obj else None,
        "farmer_phone": farmer_obj.phone if farmer_obj else None,
        "farmer_taluka": taluka_val or None,
        "farmer_village": village_val or None,
        "farmer_land_acres": acres_val,
        "farmer_soil_type_label": soil_label,
        "farmer_crops": crops_labels,
        "assigned_officer_id": ticket.assigned_officer_id,
        "assigned_officer_name": officer_obj.name if officer_obj else None,
        "assigned_officer_department_id": (getattr(officer_obj, "department_id", None) or None) if officer_obj else None,
        "crop": ticket.crop,
        "crop_label": _localize_crop_label(ticket.crop, resolved_lang),
        "subject": ticket.subject,
        "status": ticket.status,
        "status_label": _localize_ticket_status(ticket.status, resolved_lang),
        "image_url": ticket.image_url,
        "description": ticket.description,
        "district": farmer_dist,
        "district_label": dist_label,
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
    db: Session = Depends(get_db),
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

    helpline_row = db.query(SystemSetting).filter(SystemSetting.key == "kisan_helpline").first()
    kvk_helpline = (helpline_row.value or "").strip() if helpline_row and helpline_row.value else "1800-180-1551"

    return {
        "district": d_meta.get(resolved_lang) or d_meta.get("name", district),
        "district_key": d_meta.get("name", district),
        "agro_zone": (agro.get("agro_zone") or {}).get(resolved_lang) or (agro.get("agro_zone") or {}).get("en", ""),
        "soil_type": (agro.get("dominant_soil") or {}).get(resolved_lang) or (agro.get("dominant_soil") or {}).get("en", ""),
        "primary_crops": primary_crops,
        "supported_crops": crops_catalog,
        "kvk_helpline": kvk_helpline,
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
    image_bytes: Optional[bytes] = None
    filename: Optional[str] = None
    content_type: Optional[str] = None
    if file is not None:
        if not file.content_type or not file.content_type.startswith("image/"):
            raise HTTPException(status_code=400, detail="Please upload a valid image file (JPEG, PNG, WEBP).")
        image_bytes = await file.read()
        if len(image_bytes) > 10 * 1024 * 1024:
            raise HTTPException(status_code=400, detail="Image size must be under 10 MB.")
        filename = file.filename
        content_type = file.content_type

    def _create_ticket_sync():
        cloud_url: Optional[str] = None
        if image_bytes:
            ext = filename.rsplit(".", 1)[-1] if filename and "." in filename else "jpg"
            cloud_url = upload_image_to_cloud(
                image_bytes,
                folder="consultations",
                extension=ext,
                content_type=content_type or "image/jpeg",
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

    return await run_in_threadpool(_create_ticket_sync)


@router.get("/tickets", response_model=List[ConsultationResponse])
def get_tickets(
    lang: Optional[str] = None,
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    resolved_lang = _resolve_lang(lang, accept_language)
    query = (
        db.query(ConsultationTicket)
        .options(
            joinedload(ConsultationTicket.farmer),
            joinedload(ConsultationTicket.assigned_officer),
        )
    )
    if current_user.role not in ["officer", "admin"]:
        query = query.filter(ConsultationTicket.farmer_id == current_user.id)
    tickets = query.order_by(ConsultationTicket.created_at.desc()).limit(200).all()
    if current_user.role == "officer":
        # Surface tickets explicitly assigned to this Extension Officer or in their district first
        my_dist = (current_user.district or "").strip().lower()
        tickets.sort(
            key=lambda t: (
                0 if t.assigned_officer_id == current_user.id else 1,
                0 if (getattr(t, "farmer", None) and (t.farmer.district or "").strip().lower() == my_dist) else 1,
            )
        )
    fids = {t.farmer_id for t in tickets if t.farmer_id}
    farm_map = (
        {fm.user_id: fm for fm in db.query(Farm).filter(Farm.user_id.in_(list(fids))).all()}
        if fids
        else {}
    )
    return [_serialize_ticket(t, resolved_lang=resolved_lang, farm=farm_map.get(t.farmer_id)) for t in tickets]


@router.post("/tickets/{ticket_id}/claim", response_model=ConsultationResponse)
def claim_ticket_for_self(
    ticket_id: int,
    lang: Optional[str] = None,
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Allows a verified Extension Officer (or Admin) to claim an unassigned consultation ticket."""
    if current_user.role not in ("officer", "admin"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Extension Officers and Administrators can claim consultation tickets.",
        )

    ticket = (
        db.query(ConsultationTicket)
        .options(joinedload(ConsultationTicket.farmer), joinedload(ConsultationTicket.assigned_officer))
        .filter(ConsultationTicket.id == ticket_id)
        .first()
    )
    if not ticket:
        raise HTTPException(status_code=404, detail="Consultation ticket not found")

    if (ticket.status or "").lower() in ("resolved", "answered", "closed"):
        raise HTTPException(status_code=400, detail="Resolved tickets cannot be claimed.")

    if ticket.assigned_officer_id and ticket.assigned_officer_id != current_user.id and current_user.role != "admin":
        raise HTTPException(status_code=409, detail="Ticket is already assigned to another officer.")

    ticket.assigned_officer_id = current_user.id
    if (ticket.status or "pending").lower() in ("pending", "open"):
        ticket.status = "in_progress"

    db.commit()
    db.refresh(ticket)
    farm = db.query(Farm).filter(Farm.user_id == ticket.farmer_id).first()
    return _serialize_ticket(ticket, resolved_lang=_resolve_lang(lang, accept_language), farm=farm)


@router.patch("/tickets/{ticket_id}/assign", response_model=ConsultationResponse)
def assign_ticket_to_officer(
    ticket_id: int,
    payload: ConsultationAssignRequest,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Allows Administrators to assign or reassign a consultation ticket to a verified Extension Officer."""
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Administrators can assign consultation tickets to Extension Officers.",
        )

    ticket = db.query(ConsultationTicket).filter(ConsultationTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Consultation ticket not found")

    if payload.officer_id is None:
        ticket.assigned_officer_id = None
        if ticket.status == "in_progress":
            ticket.status = "pending"
    else:
        officer = (
            db.query(User)
            .filter(User.id == payload.officer_id, User.role.in_(["officer", "admin"]))
            .first()
        )
        if not officer:
            raise HTTPException(status_code=404, detail="Extension Officer account not found")
        if getattr(officer, "is_active", True) is False:
            raise HTTPException(status_code=400, detail="Cannot assign ticket to a suspended officer.")
        ticket.assigned_officer_id = officer.id
        if (ticket.status or "pending").lower() in ("pending", "open"):
            ticket.status = "in_progress"

    db.commit()
    db.refresh(ticket)
    return _serialize_ticket(ticket)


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

    # Preserve already-assigned Extension Officer when Admin replies directly; credit officer when officer replies
    if current_user.role == "officer" or ticket.assigned_officer_id is None:
        ticket.assigned_officer_id = current_user.id
    ticket.officer_response = review_in.officer_response.strip()
    ticket.status = review_in.status
    db.commit()
    db.refresh(ticket)
    return _serialize_ticket(ticket)

