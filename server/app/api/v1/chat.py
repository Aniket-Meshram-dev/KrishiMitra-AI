import json
from fastapi import APIRouter, Depends, Header
from sqlalchemy.orm import Session
from typing import Optional
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User
from server.app.models.chat import ChatSession, ChatMessage
from server.app.schemas.chat import ChatQueryRequest, ChatQueryResponse
from server.ml_engine.rag_knowledge.rag_engine import rag_engine

router = APIRouter(prefix="/chat", tags=["Conversational AI (RAG)"])

def _resolve_lang(req_lang: Optional[str], accept_language: Optional[str]) -> str:
    if req_lang in ("mr", "hi", "en"):
        return req_lang
    if accept_language:
        al = accept_language.lower().strip()
        if al.startswith("mr"):
            return "mr"
        if al.startswith("hi"):
            return "hi"
        if al.startswith("en"):
            return "en"
    return "en"

@router.post("/query", response_model=ChatQueryResponse)
def query_agricultural_assistant(
    req: ChatQueryRequest,
    accept_language: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    resolved_lang = _resolve_lang(req.language, accept_language)
    result = rag_engine.query(
        query_text=req.message,
        language=resolved_lang,
        crop_context=req.crop_context
    )

    # Persist chat history with crop_context & citations when logged in
    if current_user:
        try:
            session = db.query(ChatSession).filter(ChatSession.user_id == current_user.id).order_by(ChatSession.started_at.desc()).first()
            if not session:
                session = ChatSession(user_id=current_user.id, title=req.message[:80])
                db.add(session)
                db.commit()
                db.refresh(session)

            user_meta = json.dumps({"crop_context": req.crop_context}, ensure_ascii=False) if req.crop_context else None
            bot_sources = json.dumps(result.get("sources") or [], ensure_ascii=False)

            user_msg = ChatMessage(
                session_id=session.id,
                role="user",
                content=req.message,
                language=resolved_lang,
                sources_json=user_meta,
            )
            bot_msg = ChatMessage(
                session_id=session.id,
                role="assistant",
                content=result["reply"],
                language=resolved_lang,
                sources_json=bot_sources,
            )
            db.add(user_msg)
            db.add(bot_msg)
            db.commit()
        except Exception:
            db.rollback()

    return result
