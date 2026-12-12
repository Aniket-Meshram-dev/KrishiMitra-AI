from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from server.app.core.database import Base

class ConsultationTicket(Base):
    __tablename__ = "consultation_tickets"

    id = Column(Integer, primary_key=True, index=True)
    farmer_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    assigned_officer_id = Column(Integer, ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    crop = Column(String(50), nullable=False)
    subject = Column(String(200), nullable=False)
    status = Column(String(30), default="pending", index=True)  # pending, reviewed, resolved
    image_url = Column(String(255), nullable=True)
    description = Column(Text, nullable=False)
    officer_response = Column(Text, nullable=True)
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    farmer = relationship("User", back_populates="consultations", foreign_keys=[farmer_id])
    assigned_officer = relationship("User", foreign_keys=[assigned_officer_id])
    messages = relationship("ConsultationMessage", back_populates="ticket", cascade="all, delete-orphan")

class ConsultationMessage(Base):
    __tablename__ = "consultation_messages"

    id = Column(Integer, primary_key=True, index=True)
    ticket_id = Column(Integer, ForeignKey("consultation_tickets.id", ondelete="CASCADE"), nullable=False)
    sender_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    message_text = Column(Text, nullable=False)
    sent_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))

    ticket = relationship("ConsultationTicket", back_populates="messages")
