import ast
import json
from typing import Optional, List
from fastapi import APIRouter, Depends, Header, UploadFile, File, Form, HTTPException
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User, Farm
from server.app.models.chat import ChatSession, ChatMessage
from server.app.schemas.chat import (
    ChatQueryRequest,
    ChatQueryResponse,
    ChatHistoryResponse,
    ChatHistoryMessageItem,
)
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


def _parse_user_crops(user: Optional[User], db: Optional[Session] = None) -> List[str]:
    if not user:
        return []
    raw_sources: List[str] = []
    if getattr(user, "farms", None):
        for f in user.farms:
            if getattr(f, "active_crops_json", None):
                raw_sources.append(str(f.active_crops_json))
    elif db is not None:
        farm = db.query(Farm).filter(Farm.user_id == user.id).first()
        if farm and farm.active_crops_json:
            raw_sources.append(str(farm.active_crops_json))

    crops: List[str] = []
    for raw in raw_sources:
        s = raw.strip()
        if s.startswith("["):
            parsed = None
            try:
                parsed = json.loads(s)
            except Exception:
                try:
                    parsed = ast.literal_eval(s)
                except Exception:
                    parsed = None
            if isinstance(parsed, list):
                for c in parsed:
                    val = str(c).strip()
                    if val and val not in crops:
                        crops.append(val)
                continue
        for c in s.split(","):
            val = c.strip().strip("'\"[]")
            if val and val not in crops:
                crops.append(val)
    return crops


def _persist_chat_turn(
    db: Session,
    current_user: Optional[User],
    user_content: str,
    bot_reply: str,
    resolved_lang: str,
    crop_context: Optional[str],
    sources: list,
) -> None:
    if not current_user:
        return
    try:
        session = (
            db.query(ChatSession)
            .filter(ChatSession.user_id == current_user.id)
            .order_by(ChatSession.started_at.desc(), ChatSession.id.desc())
            .first()
        )
        if not session:
            session = ChatSession(user_id=current_user.id, title=user_content[:80])
            db.add(session)
            db.commit()
            db.refresh(session)
        elif session.title == "New Chat":
            session.title = user_content[:80]

        user_meta = json.dumps({"crop_context": crop_context}, ensure_ascii=False) if crop_context else None
        bot_sources = json.dumps(sources or [], ensure_ascii=False)

        db.add(ChatMessage(
            session_id=session.id,
            role="user",
            content=user_content,
            language=resolved_lang,
            sources_json=user_meta,
        ))
        db.add(ChatMessage(
            session_id=session.id,
            role="assistant",
            content=bot_reply,
            language=resolved_lang,
            sources_json=bot_sources,
        ))
        db.commit()
    except Exception:
        db.rollback()


@router.get("/history", response_model=ChatHistoryResponse)
def get_chat_history(
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user:
        return ChatHistoryResponse(session_id=None, district=None, farmer_crops=[], messages=[])

    farmer_crops = _parse_user_crops(current_user, db)
    session = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.started_at.desc(), ChatSession.id.desc())
        .first()
    )
    if not session:
        return ChatHistoryResponse(
            session_id=None,
            district=current_user.district,
            farmer_crops=farmer_crops,
            messages=[],
        )

    rows = (
        db.query(ChatMessage)
        .filter(ChatMessage.session_id == session.id)
        .order_by(ChatMessage.id.asc())
        .limit(60)
        .all()
    )
    items: List[ChatHistoryMessageItem] = []
    for row in rows:
        parsed_sources = []
        if row.role == "assistant" and row.sources_json:
            try:
                loaded = json.loads(row.sources_json)
                if isinstance(loaded, list):
                    parsed_sources = loaded
            except Exception:
                parsed_sources = []
        items.append(
            ChatHistoryMessageItem(
                id=row.id,
                role=row.role,
                content=row.content,
                language=row.language or "mr",
                sources=parsed_sources,
                created_at=row.created_at.isoformat() if row.created_at else None,
            )
        )

    return ChatHistoryResponse(
        session_id=session.id,
        district=current_user.district,
        farmer_crops=farmer_crops,
        messages=items,
    )


@router.post("/new")
def start_new_chat_session(
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not current_user:
        return {"status": "ok", "session_id": None}
    session = ChatSession(user_id=current_user.id, title="New Chat")
    db.add(session)
    db.commit()
    db.refresh(session)
    return {"status": "ok", "session_id": session.id}


@router.post("/query", response_model=ChatQueryResponse)
def query_agricultural_assistant(
    req: ChatQueryRequest,
    accept_language: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    resolved_lang = _resolve_lang(req.language, accept_language)
    farmer_crops = _parse_user_crops(current_user, db)
    district = current_user.district if current_user else None
    effective_crop = req.crop_context or (farmer_crops[0] if len(farmer_crops) == 1 else None)

    result = rag_engine.query(
        query_text=req.message,
        language=resolved_lang,
        crop_context=effective_crop,
        district=district,
        farmer_crops=farmer_crops,
    )

    _persist_chat_turn(
        db=db,
        current_user=current_user,
        user_content=req.message,
        bot_reply=result["reply"],
        resolved_lang=resolved_lang,
        crop_context=req.crop_context or effective_crop,
        sources=result.get("sources") or [],
    )

    return result


@router.post("/query-with-image", response_model=ChatQueryResponse)
async def query_assistant_with_image(
    file: UploadFile = File(...),
    message: str = Form(""),
    language: str = Form("mr"),
    crop_context: Optional[str] = Form(None),
    accept_language: Optional[str] = Header(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Please upload a valid crop or leaf image file.")
    image_bytes = await file.read()
    if not image_bytes or len(image_bytes) > 10 * 1024 * 1024:
        raise HTTPException(status_code=400, detail="Image size must be non-empty and under 10 MB.")

    resolved_lang = _resolve_lang(language, accept_language)

    def _process_chat_image() -> ChatQueryResponse:
        farmer_crops = _parse_user_crops(current_user, db)
        district = current_user.district if current_user else None

        from server.ml_engine.disease_detector.predictor import disease_predictor

        pred = disease_predictor.predict_image(image_bytes, crop_hint=crop_context, lang=resolved_lang)
        status = pred.get("status", "predicted")

        if status == "rejected":
            reply = pred.get("message") or (
                "हे स्पष्ट पीक किंवा पानाचे चित्र वाटत नाही. कृपया दिवसाच्या प्रकाशात पानाचा जवळचा फोटो अपलोड करा."
                if resolved_lang == "mr" else (
                    "यह स्पष्ट फसल या पत्ती की तस्वीर नहीं लग रही। कृपया दिन के उजाले में पत्ती की स्पष्ट फोटो अपलोड करें।"
                    if resolved_lang == "hi" else
                    "This does not appear to be a clear crop or leaf photo. Please upload a clear close-up leaf photo in daylight."
                )
            )
            user_label = (message or "").strip() or (
                "फोटो अपलोड केला" if resolved_lang == "mr" else ("फोटो अपलोड किया" if resolved_lang == "hi" else "Uploaded leaf photo")
            )
            _persist_chat_turn(db, current_user, user_label, reply, resolved_lang, crop_context, [])
            return ChatQueryResponse(reply=reply, sources=[], confidence=float(pred.get("confidence", 0.0)), refused=True)

        crop_name = pred.get("crop") or "Crop"
        disease_name = pred.get("disease_name") or "Plant Stress"
        conf_pct = round(float(pred.get("confidence", 0.0)) * 100, 1)
        symptoms = pred.get("symptoms") or []
        organic = pred.get("organic_treatment") or []
        chemical = pred.get("chemical_treatment") or []
        prevention = pred.get("prevention") or []

        sections = []
        if resolved_lang == "mr":
            sections.append(f"**{crop_name} — {disease_name} ({conf_pct}% खात्री)**")
            if pred.get("is_uncertain") and pred.get("message"):
                sections.append(pred["message"])
            if symptoms:
                sections.append("**लक्षणे:**\n" + "\n".join(f"• {s}" for s in symptoms[:3]))
            if organic:
                sections.append("**सेंद्रिय / जैविक उपाय:**\n" + "\n".join(f"• {s}" for s in organic[:3]))
            if chemical:
                sections.append("**रासायनिक फवारणी:**\n" + "\n".join(f"• {s}" for s in chemical[:3]))
            if prevention:
                sections.append("**प्रतिबंधक काळजी:**\n" + "\n".join(f"• {s}" for s in prevention[:3]))
        elif resolved_lang == "hi":
            sections.append(f"**{crop_name} — {disease_name} ({conf_pct}% विश्वास)**")
            if pred.get("is_uncertain") and pred.get("message"):
                sections.append(pred["message"])
            if symptoms:
                sections.append("**रोग के लक्षण:**\n" + "\n".join(f"• {s}" for s in symptoms[:3]))
            if organic:
                sections.append("**जैविक / ऑर्गेनिक उपचार:**\n" + "\n".join(f"• {s}" for s in organic[:3]))
            if chemical:
                sections.append("**रासायनिक छिड़काव:**\n" + "\n".join(f"• {s}" for s in chemical[:3]))
            if prevention:
                sections.append("**बचाव के उपाय:**\n" + "\n".join(f"• {s}" for s in prevention[:3]))
        else:
            sections.append(f"**{crop_name} — {disease_name} ({conf_pct}% Confidence)**")
            if pred.get("is_uncertain") and pred.get("message"):
                sections.append(pred["message"])
            if symptoms:
                sections.append("**Symptoms:**\n" + "\n".join(f"• {s}" for s in symptoms[:3]))
            if organic:
                sections.append("**Organic Treatment:**\n" + "\n".join(f"• {s}" for s in organic[:3]))
            if chemical:
                sections.append("**Chemical Control:**\n" + "\n".join(f"• {s}" for s in chemical[:3]))
            if prevention:
                sections.append("**Prevention:**\n" + "\n".join(f"• {s}" for s in prevention[:3]))

        # If user typed a specific follow-up question beyond generic photo upload phrases, add concise extra guidance
        clean_msg = (message or "").strip()
        generic_photo_phrases = ("check this", "uploaded photo", "scan this", "what disease", "identify", "तपासा", "जांच")
        is_generic_photo_msg = any(p in clean_msg.lower() for p in generic_photo_phrases) and len(clean_msg.split()) <= 5
        if len(clean_msg) >= 6 and not is_generic_photo_msg:
            extra = rag_engine.query(
                query_text=(
                    f"{crop_name} {disease_name}: {clean_msg}. "
                    f"Provide ONLY concise additional guidance (e.g. fruit drop, stage nutrition, timing) without repeating symptoms or primary spray dosages already shown."
                ),
                language=resolved_lang,
                crop_context=pred.get("crop_raw") or crop_name,
                district=district,
                farmer_crops=farmer_crops,
            )
            if not extra.get("refused") and extra.get("reply"):
                heading = (
                    "**अतिरिक्त मार्गदर्शन (तुमच्या प्रश्नानुसार):**" if resolved_lang == "mr"
                    else ("**अतिरिक्त मार्गदर्शन (आपके प्रश्न के अनुसार):**" if resolved_lang == "hi" else "**Additional Guidance (For Your Question):**")
                )
                sections.append(f"---\n{heading}\n\n{extra['reply']}")

        reply_text = "\n\n".join(sections)
        citations = [{
            "title": "KrishiMitra Plant Pathology AI + ICAR / Maharashtra SAU",
            "section": f"{crop_name} - {disease_name}",
            "url": "https://kvk.icar.gov.in",
        }]

        user_label = clean_msg if clean_msg else (
            f"[फोटो] {crop_name}" if resolved_lang == "mr" else (f"[फोटो] {crop_name}" if resolved_lang == "hi" else f"[Photo] {crop_name}")
        )
        _persist_chat_turn(
            db=db,
            current_user=current_user,
            user_content=user_label,
            bot_reply=reply_text,
            resolved_lang=resolved_lang,
            crop_context=pred.get("crop_raw") or crop_name,
            sources=citations,
        )

        return ChatQueryResponse(
            reply=reply_text,
            sources=citations,
            confidence=float(pred.get("confidence", 0.0)),
            refused=False,
            image_diagnosis={
                "crop": crop_name,
                "disease_name": disease_name,
                "confidence": round(conf_pct, 1),
                "severity": pred.get("severity"),
                "is_uncertain": bool(pred.get("is_uncertain")),
            },
        )

    return await run_in_threadpool(_process_chat_image)

