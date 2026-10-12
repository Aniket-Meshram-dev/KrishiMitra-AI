from fastapi import APIRouter, Depends, HTTPException, Header, status
from sqlalchemy.orm import Session
from typing import List, Optional
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user, require_current_user
from server.app.models.user import User
from server.app.models.consultation import ConsultationTicket, ConsultationMessage
from server.app.schemas.consultation import ConsultationCreate, ConsultationResponse, ConsultationReview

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

@router.post("/escalate", response_model=ConsultationResponse, status_code=status.HTTP_201_CREATED)
def create_consultation_ticket(
    ticket_in: ConsultationCreate,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db)
):
    ticket = ConsultationTicket(
        farmer_id=current_user.id,
        crop=ticket_in.crop,
        subject=ticket_in.subject,
        description=ticket_in.description,
        status="pending"
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)
    return ticket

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
    return [ConsultationResponse.model_validate(t) for t in tickets]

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
    return ticket
