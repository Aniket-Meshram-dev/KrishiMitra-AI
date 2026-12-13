from collections import Counter
from datetime import datetime, timedelta, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Header, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, text
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional
import json
import re
import time
from server.app.core.database import get_db
from server.app.core.security import get_password_hash
from server.app.api.v1.auth import (
    get_current_user,
    require_current_user,
    _parse_crops_list,
    _PROFILE_SOIL_OPTIONS,
    _PROFILE_IRRIGATION_OPTIONS,
    _PROFILE_SEASON_OPTIONS,
)
from server.app.schemas.auth import (
    OfficerCreateRequest,
    OfficerUpdateRequest,
    OfficerStatusUpdateRequest,
    OfficerResetPasswordRequest,
)
from server.app.api.v1.disease import localize_scan_fields, extract_scan_detail, _resolve_lang
from server.app.api.v1.soil_card import extract_soil_detail
from server.app.models.user import User, Farm
from server.app.models.disease import DiseaseScan
from server.app.models.soil import SoilHealthRecord
from server.app.models.consultation import ConsultationTicket
from server.app.models.chat import ChatSession, ChatMessage
from server.app.models.recommendation import CropRecommendationRecord
from server.app.models.advisory import OfficialAdvisory
from server.app.models.system_setting import SystemSetting
from server.app.core.maharashtra_districts import MAHARASHTRA_DISTRICTS, resolve_district_key, get_district_meta
from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS, CROP_METADATA

router = APIRouter(tags=["Admin & Dashboard Statistics"])

def _measure_db_health(db: Session) -> Dict[str, Any]:
    """Runs a real SELECT 1 ping against the configured database and captures engine + latency."""
    started = time.perf_counter()
    dialect = "PostgreSQL"
    try:
        bind = db.get_bind()
        raw_name = getattr(getattr(bind, "dialect", None), "name", "") or ""
        if "sqlite" in raw_name.lower():
            dialect = "SQLite"
        elif "postgres" in raw_name.lower():
            dialect = "PostgreSQL"
        elif raw_name:
            dialect = raw_name.capitalize()
        db.execute(text("SELECT 1"))
        latency_ms = round((time.perf_counter() - started) * 1000, 1)
        return {"status": "Connected", "latency_ms": latency_ms, "dialect": dialect}
    except Exception:
        return {"status": "Offline", "latency_ms": None, "dialect": dialect}


@router.get("/public/stats")
def get_public_stats(db: Session = Depends(get_db)):
    """Live system metrics computed from database records and verified configuration."""
    from server.app.core.config import settings
    from server.ml_engine.disease_detector.predictor import disease_predictor

    db_health = _measure_db_health(db)
    farmer_count = db.query(User).filter(User.role == "farmer").count()
    officer_count = db.query(User).filter(User.role == "officer").count()
    scan_count = db.query(DiseaseScan).count()
    ticket_count = db.query(ConsultationTicket).count()
    soil_count = db.query(SoilHealthRecord).count()
    advisories_active_count = db.query(OfficialAdvisory).filter(OfficialAdvisory.is_active == True).count()  # noqa: E712

    sys_map = {s.key: s.value for s in db.query(SystemSetting).all()}
    saved_thresh = sys_map.get("disease_confidence_threshold")
    try:
        active_thresh = float(saved_thresh) if saved_thresh else settings.DISEASE_CONFIDENCE_THRESHOLD
    except Exception:
        active_thresh = settings.DISEASE_CONFIDENCE_THRESHOLD

    unique_disease_classes = len(
        set(disease_predictor.class_names or []) | set(disease_predictor.orange_classes or [])
    )

    return {
        "farmers_count": farmer_count,
        "officers_count": officer_count,
        "scans_count": scan_count,
        "tickets_count": ticket_count,
        "soil_records_count": soil_count,
        "advisories_active_count": advisories_active_count,
        "districts_covered": len(MAHARASHTRA_DISTRICTS),
        "supported_crops": len(SUPPORTED_CROPS),
        "disease_classes": unique_disease_classes,
        "disease_model_arch": disease_predictor.model_arch,
        "disease_model_status": disease_predictor.model_status,
        "confidence_threshold": active_thresh,
        "kisan_helpline": sys_map.get("kisan_helpline") or "1800-180-1551",
        "portal_announcement": sys_map.get("portal_announcement") or "",
        "auto_escalate_uncertain": sys_map.get("auto_escalate_uncertain", "true").lower() == "true",
        "database_status": db_health["status"],
        "database_latency_ms": db_health["latency_ms"],
        "regional_languages": 3,   # Marathi, Hindi, English
    }

def _localize_activity_status(raw_status: str, lang: str) -> str:
    low = (raw_status or "").lower()
    labels = {
        "healthy": {"mr": "निरोगी", "hi": "स्वस्थ", "en": "Healthy"},
        "infected": {"mr": "रोग आढळला", "hi": "रोग पाया गया", "en": "Infected"},
        "uncertain": {"mr": "अनिश्चित", "hi": "अनिश्चित", "en": "Uncertain"},
        "warning": {"mr": "लक्ष द्या", "hi": "ध्यान दें", "en": "Attention"},
        "resolved": {"mr": "उत्तर प्राप्त", "hi": "उत्तर प्राप्त", "en": "Resolved"},
        "answered": {"mr": "उत्तर प्राप्त", "hi": "उत्तर प्राप्त", "en": "Answered"},
        "insufficient": {"mr": "माहिती अपुरी", "hi": "जानकारी अपर्याप्त", "en": "Insufficient Info"},
        "recommended": {"mr": "शिफारस तयार", "hi": "अनुशंसा तैयार", "en": "Advised"},
        "open": {"mr": "प्रतीक्षेत", "hi": "लंबित", "en": "Open"},
        "pending": {"mr": "प्रतीक्षेत", "hi": "लंबित", "en": "Pending"},
        "in_progress": {"mr": "तपासणीत", "hi": "प्रक्रिया में", "en": "In Progress"},
    }
    if low in labels:
        return labels[low].get(lang, labels[low]["en"])
    return raw_status or ""


def _localize_query_type(qtype: str, lang: str) -> str:
    labels = {
        "scan": {"mr": "पीक रोग स्कॅन", "hi": "फसल रोग स्कैन", "en": "Disease Scan"},
        "soil": {"mr": "मृदा आरोग्य पत्रिका", "hi": "मृदा स्वास्थ्य कार्ड", "en": "Soil Health"},
        "chat": {"mr": "AI कृषी प्रश्न", "hi": "AI कृषि प्रश्न", "en": "AI Query"},
        "crop": {"mr": "पीक शिफारस", "hi": "फसल अनुशंसा", "en": "Crop Advisory"},
        "consultation": {"mr": "तज्ज्ञ सल्ला", "hi": "विशेषज्ञ परामर्श", "en": "Expert Consult"},
    }
    entry = labels.get(qtype)
    if not entry:
        return qtype
    return entry.get(lang, entry["en"])


def _build_user_query_history(
    current_user: User,
    db: Session,
    resolved_lang: str,
    include_details: bool = False,
) -> Dict[str, Any]:
    """Collects all persisted farmer queries across scans, soil analyses, chat Q&A, crop advisories, and consultations."""
    scans = (
        db.query(DiseaseScan)
        .filter(DiseaseScan.user_id == current_user.id)
        .order_by(DiseaseScan.scanned_at.desc())
        .all()
    )
    tickets = (
        db.query(ConsultationTicket)
        .filter(ConsultationTicket.farmer_id == current_user.id)
        .order_by(ConsultationTicket.created_at.desc())
        .all()
    )
    soil_list = (
        db.query(SoilHealthRecord)
        .filter(SoilHealthRecord.user_id == current_user.id)
        .order_by(SoilHealthRecord.recorded_at.desc())
        .all()
    )
    crop_recs = (
        db.query(CropRecommendationRecord)
        .filter(CropRecommendationRecord.user_id == current_user.id)
        .order_by(CropRecommendationRecord.created_at.desc())
        .all()
    )
    chat_sessions = (
        db.query(ChatSession)
        .filter(ChatSession.user_id == current_user.id)
        .order_by(ChatSession.started_at.desc())
        .all()
    )

    items: List[Dict[str, Any]] = []

    # 1. Crop Disease Scans
    conf_lbl = "खात्री" if resolved_lang == "mr" else ("विश्वसनीयता" if resolved_lang == "hi" else "Confidence")
    for s in scans:
        c_loc, d_loc = localize_scan_fields(s.crop, s.disease_predicted, resolved_lang)
        if s.is_uncertain:
            act_status = "uncertain"
        elif "healthy" in (s.disease_predicted or "").lower():
            act_status = "healthy"
        else:
            act_status = "infected"
        qid = f"SCN-{s.id}"
        entry: Dict[str, Any] = {
            "id": qid,
            "type": "scan",
            "type_label": _localize_query_type("scan", resolved_lang),
            "title": f"{c_loc} — {d_loc}",
            "subtitle": f"{conf_lbl}: {int((s.confidence or 0.0) * 100)}%",
            "crop": c_loc,
            "timestamp": s.scanned_at.isoformat() if s.scanned_at else "",
            "status": act_status,
            "status_label": _localize_activity_status(act_status, resolved_lang),
            "href": f"/dashboard/queries?id={qid}",
            "action_href": "/dashboard/disease-detection",
        }
        if include_details:
            entry["detail"] = extract_scan_detail(s, resolved_lang)
        items.append(entry)

    # 2. Soil Health Card Analyses
    shc_title = (
        "मृदा आरोग्य पत्रिका विश्लेषण"
        if resolved_lang == "mr"
        else ("मृदा स्वास्थ्य कार्ड विश्लेषण" if resolved_lang == "hi" else "Soil Health Card Analysis")
    )
    for sr in soil_list:
        score_str = f"{sr.soil_health_score}/100" if sr.soil_health_score is not None else "Verified"
        act_status = "healthy" if (sr.soil_health_score or 0) >= 65 else "warning"
        qid = f"SHC-{sr.id}"
        entry = {
            "id": qid,
            "type": "soil",
            "type_label": _localize_query_type("soil", resolved_lang),
            "title": f"{shc_title} ({score_str})",
            "subtitle": f"N:{sr.nitrogen_kg_ha or '—'} P:{sr.phosphorus_kg_ha or '—'} K:{sr.potassium_kg_ha or '—'} | pH:{sr.ph_level or '—'}",
            "crop": sr.card_identifier or "",
            "timestamp": sr.recorded_at.isoformat() if sr.recorded_at else "",
            "status": act_status,
            "status_label": _localize_activity_status(act_status, resolved_lang),
            "href": f"/dashboard/queries?id={qid}",
            "action_href": "/dashboard/soil-health",
        }
        if include_details:
            entry["detail"] = extract_soil_detail(sr, resolved_lang, current_user.district or "Nashik")
        items.append(entry)

    # 3. Conversational AI Chatbot Q&A pairs
    chat_pairs_count = 0
    for sess in chat_sessions:
        msgs = (
            db.query(ChatMessage)
            .filter(ChatMessage.session_id == sess.id)
            .order_by(ChatMessage.id.asc())
            .all()
        )
        i = 0
        while i < len(msgs):
            m = msgs[i]
            if m.role == "user":
                reply_msg = msgs[i + 1] if (i + 1 < len(msgs) and msgs[i + 1].role == "assistant") else None
                if reply_msg:
                    i += 2
                else:
                    i += 1
                chat_pairs_count += 1
                crop_ctx = ""
                if m.sources_json:
                    try:
                        meta = json.loads(m.sources_json)
                        if isinstance(meta, dict):
                            crop_ctx = meta.get("crop_context") or ""
                    except Exception:
                        pass
                sources_list = []
                if reply_msg and reply_msg.sources_json:
                    try:
                        parsed_src = json.loads(reply_msg.sources_json)
                        if isinstance(parsed_src, list):
                            sources_list = parsed_src
                    except Exception:
                        pass
                qid = f"CHAT-{m.id}"
                ans_raw = reply_msg.content if reply_msg else ""
                ans_text = re.sub(r"^(?:grounded response|response)\s*:\s*", "", ans_raw.strip(), flags=re.IGNORECASE)
                ans_clean = re.sub(r"[*_`#>]+", "", ans_text)
                ans_clean = re.sub(r"\s+", " ", ans_clean).strip()
                ans_low = ans_clean.lower()
                is_refused_ans = any(
                    marker in ans_low
                    for marker in (
                        "context insufficient",
                        "refusal for safety",
                        "could not locate verified",
                        "not contain information",
                        "संदर्भ अपुरा",
                        "जानकारी अपर्याप्त",
                        "पर्याप्त जानकारी नहीं",
                    )
                )
                c_status = "insufficient" if is_refused_ans else ("answered" if reply_msg else "pending")
                entry = {
                    "id": qid,
                    "type": "chat",
                    "type_label": _localize_query_type("chat", resolved_lang),
                    "title": m.content[:90] + ("..." if len(m.content) > 90 else ""),
                    "subtitle": (ans_clean[:110] + ("..." if len(ans_clean) > 110 else "")) or (
                        "कृषी मित्र AI उत्तर" if resolved_lang == "mr"
                        else ("कृषि मित्र AI उत्तर" if resolved_lang == "hi" else "KrishiMitra AI reply")
                    ),
                    "crop": crop_ctx,
                    "timestamp": (m.created_at.isoformat() if m.created_at else ""),
                    "status": c_status,
                    "status_label": _localize_activity_status(c_status, resolved_lang),
                    "href": f"/dashboard/queries?id={qid}",
                    "action_href": "/dashboard/chatbot",
                }
                if include_details:
                    entry["detail"] = {
                        "question": m.content,
                        "answer": ans_text,
                        "crop_context": crop_ctx,
                        "language": m.language,
                        "sources": sources_list,
                        "asked_at": m.created_at.isoformat() if m.created_at else None,
                    }
                items.append(entry)
            else:
                i += 1

    # 4. Crop Recommendation & Fertilizer Calculator Queries
    crop_adv_lbl = (
        "पीक शिफारस विश्लेषण"
        if resolved_lang == "mr"
        else ("फसल अनुशंसा विश्लेषण" if resolved_lang == "hi" else "Crop Suitability Analysis")
    )
    fert_adv_lbl = (
        "खत मात्रा गणना"
        if resolved_lang == "mr"
        else ("उर्वरक खुराक गणना" if resolved_lang == "hi" else "Fertilizer Dosage Plan")
    )
    for cr in crop_recs:
        meta = {}
        if cr.notes:
            try:
                parsed = json.loads(cr.notes)
                if isinstance(parsed, dict):
                    meta = parsed
            except Exception:
                pass
        rankings = []
        if cr.rankings_json:
            try:
                parsed_r = json.loads(cr.rankings_json)
                if isinstance(parsed_r, list):
                    rankings = parsed_r
            except Exception:
                pass
        is_fert = meta.get("record_kind") == "fertilizer" or cr.season == "fertilizer"
        disp = meta.get("display_name") or cr.top_crop
        conf_str = f"{round(cr.confidence_pct, 1)}%" if cr.confidence_pct is not None else "ML"
        qid = f"CRP-{cr.id}"
        if is_fert:
            stage = meta.get("growth_stage") or cr.irrigation or ""
            plan = meta.get("fertilizer_plan") or []
            entry_title = f"{disp} — {fert_adv_lbl}"
            entry_sub = f"{stage} · {len(plan)} fertilizers | N:{cr.nitrogen or '—'} P:{cr.phosphorus or '—'} K:{cr.potassium or '—'}"
            act_href = "/dashboard/soil-health"
        else:
            entry_title = f"{disp} — {crop_adv_lbl}"
            entry_sub = f"{cr.district or 'Maharashtra'} · N:{cr.nitrogen or '—'} P:{cr.phosphorus or '—'} K:{cr.potassium or '—'} | {conf_str}"
            act_href = "/dashboard/crop-recommendation"
        entry = {
            "id": qid,
            "type": "crop",
            "type_label": _localize_query_type("crop", resolved_lang),
            "title": entry_title,
            "subtitle": entry_sub,
            "crop": disp,
            "timestamp": cr.created_at.isoformat() if cr.created_at else "",
            "status": "recommended",
            "status_label": _localize_activity_status("recommended", resolved_lang),
            "href": f"/dashboard/queries?id={qid}",
            "action_href": act_href,
        }
        if include_details:
            entry["detail"] = {
                "record_kind": "fertilizer" if is_fert else "crop",
                "top_crop": cr.top_crop,
                "display_name": disp,
                "confidence_pct": cr.confidence_pct,
                "district": cr.district,
                "season": cr.season,
                "irrigation": cr.irrigation,
                "growth_stage": meta.get("growth_stage"),
                "soil_type": meta.get("soil_type"),
                "fertilizer_plan": meta.get("fertilizer_plan") or [],
                "deficit": meta.get("deficit") or {},
                "nutrient_gap_kg_per_acre": meta.get("nutrient_gap_kg_per_acre") or {},
                "agro_zone": meta.get("agro_zone"),
                "dominant_soil": meta.get("dominant_soil"),
                "agronomic_advice": meta.get("agronomic_advice"),
                "inputs": {
                    "nitrogen": cr.nitrogen,
                    "phosphorus": cr.phosphorus,
                    "potassium": cr.potassium,
                    "ph": cr.ph,
                    "temperature": cr.temperature,
                    "humidity": cr.humidity,
                    "rainfall": cr.rainfall,
                },
                "rankings": rankings,
                "created_at": cr.created_at.isoformat() if cr.created_at else None,
            }
        items.append(entry)

    # 5. Officer Consultation Tickets
    for t in tickets:
        t_status = t.status or "open"
        qid = f"TKT-{t.id}"
        entry = {
            "id": qid,
            "type": "consultation",
            "type_label": _localize_query_type("consultation", resolved_lang),
            "title": f"{t.crop} - {t.subject}",
            "subtitle": t.description[:90] if t.description else "",
            "crop": t.crop,
            "timestamp": t.created_at.isoformat() if t.created_at else "",
            "status": t_status,
            "status_label": _localize_activity_status(t_status, resolved_lang),
            "href": f"/dashboard/queries?id={qid}",
            "action_href": "/dashboard/expert-consult",
        }
        if include_details:
            entry["detail"] = {
                "ticket_id": t.id,
                "crop": t.crop,
                "subject": t.subject,
                "description": t.description,
                "status": t.status,
                "officer_response": t.officer_response,
                "image_url": t.image_url,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "updated_at": t.updated_at.isoformat() if t.updated_at else None,
            }
        items.append(entry)

    items.sort(key=lambda item: item.get("timestamp") or "", reverse=True)
    return {
        "items": items,
        "scans": scans,
        "tickets": tickets,
        "soil_list": soil_list,
        "crop_recs": crop_recs,
        "chat_pairs_count": chat_pairs_count,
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
    bundle = _build_user_query_history(current_user, db, resolved_lang, include_details=False)
    scans = bundle["scans"]
    tickets = bundle["tickets"]
    soil_list = bundle["soil_list"]
    items = bundle["items"]

    total_scans = len(scans)
    healthy_scans = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    health_pct = round((healthy_scans / total_scans * 100), 1) if total_scans > 0 else 0.0

    primary_crops: List[str] = []
    for farm in (current_user.farms or []):
        raw_json = farm.active_crops_json or "[]"
        crops = None
        try:
            crops = json.loads(raw_json)
        except Exception:
            try:
                import ast
                crops = ast.literal_eval(raw_json)
            except Exception:
                crops = None
        if isinstance(crops, list):
            for c in crops:
                if isinstance(c, str) and c.strip() and c.strip() not in primary_crops:
                    primary_crops.append(c.strip())

    resolved_tickets = sum(1 for t in tickets if (t.status or "").lower() in ("resolved", "answered", "closed"))

    return {
        "user_id": current_user.id,
        "name": current_user.name,
        "district": current_user.district,
        "taluka": current_user.taluka,
        "primary_crops": primary_crops,
        "total_scans": total_scans,
        "total_tickets": len(tickets),
        "resolved_tickets": resolved_tickets,
        "total_soil_records": len(soil_list),
        "total_chat_queries": bundle["chat_pairs_count"],
        "total_crop_recommendations": len(bundle["crop_recs"]),
        "total_queries": len(items),
        "health_rate_pct": health_pct,
        "latest_soil": next((item for item in items if item["type"] == "soil"), None),
        "recent_activities": items[:3],
    }


@router.get("/dashboard/queries")
def get_farmer_all_queries(
    lang: Optional[str] = Query(None),
    query_type: Optional[str] = Query(None, alias="type"),
    q: Optional[str] = Query(None),
    limit: int = Query(100, ge=1, le=250),
    accept_language: Optional[str] = Header(None),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Returns full persistent query & advisory history with detailed payloads for the logged-in farmer."""
    resolved_lang = _resolve_lang(accept_language, lang)
    bundle = _build_user_query_history(current_user, db, resolved_lang, include_details=True)
    all_items = bundle["items"]

    counts = {
        "all": len(all_items),
        "scan": sum(1 for item in all_items if item["type"] == "scan"),
        "soil": sum(1 for item in all_items if item["type"] == "soil"),
        "chat": sum(1 for item in all_items if item["type"] == "chat"),
        "crop": sum(1 for item in all_items if item["type"] == "crop"),
        "consultation": sum(1 for item in all_items if item["type"] == "consultation"),
    }

    filtered = all_items
    if query_type and query_type.strip().lower() != "all":
        t_filter = query_type.strip().lower()
        filtered = [item for item in filtered if item["type"] == t_filter]

    if q and q.strip():
        needle = q.strip().lower()
        def _matches(item: Dict[str, Any]) -> bool:
            detail = item.get("detail") or {}
            detail_parts = [
                str(detail.get("question") or ""),
                str(detail.get("answer") or ""),
                str(detail.get("agronomic_advice") or ""),
                str(detail.get("officer_response") or ""),
                str(detail.get("description") or ""),
                " ".join(str(x) for x in (detail.get("symptoms") or [])),
                " ".join(str(x) for x in (detail.get("organic_treatment") or [])),
                " ".join(str(x) for x in (detail.get("chemical_treatment") or [])),
                " ".join(str(x) for x in (detail.get("recommended_amendments") or [])),
            ]
            hay = " ".join([
                str(item.get("id") or ""),
                str(item.get("title") or ""),
                str(item.get("subtitle") or ""),
                str(item.get("crop") or ""),
                str(item.get("type_label") or ""),
                *detail_parts,
            ]).lower()
            return needle in hay
        filtered = [item for item in filtered if _matches(item)]

    return {
        "queries": filtered[:limit],
        "total": len(filtered),
        "counts": counts,
    }

_ADVISORY_SEASON_MODES = [
    {"value": "all", "mr": "सर्व हंगाम", "hi": "सभी मौसम", "en": "All Seasons"},
    {"value": "fertilizer", "mr": "खत वेळापत्रक", "hi": "खाद योजना", "en": "Fertilizer Plan"},
]


def _localize_option(options: List[Dict[str, str]], raw_val: Optional[str], lang: str) -> str:
    val = (raw_val or "").strip()
    if not val:
        return ""
    low = val.lower()
    for opt in options:
        if (opt.get("value") or "").lower() == low:
            return opt.get(lang) or opt.get("en") or val
    return val


def _localize_season_or_mode(raw_val: Optional[str], lang: str) -> str:
    val = (raw_val or "").strip()
    if not val:
        return ""
    combined = list(_PROFILE_SEASON_OPTIONS) + _ADVISORY_SEASON_MODES
    low = val.lower()
    for opt in combined:
        if (opt.get("value") or "").lower() == low:
            return opt.get(lang) or opt.get("en") or val
    return val


def _canonical_crop_key(raw_crop: Optional[str]) -> str:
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
            disp.lower().split("(")[0].strip(),
            (names.get("en") or "").lower(),
            (names.get("hi") or "").lower(),
            (names.get("mr") or "").lower(),
        }:
            return disp or ck.replace("_", " ").title()
    return val.title() if val.isascii() else val


def _localize_crop_name(raw_crop: Optional[str], lang: str) -> str:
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
            disp.lower().split("(")[0].strip(),
            (names.get("en") or "").lower(),
            (names.get("hi") or "").lower(),
            (names.get("mr") or "").lower(),
        }:
            return names.get(lang) or disp or val
    c_loc, _ = localize_scan_fields(val, None, lang)
    return c_loc or val


def _compute_farmer_completeness(farmer: User, farm: Optional[Farm], crops_list: List[str]) -> int:
    checks = [
        bool((farmer.name or "").strip()),
        bool((farmer.district or "").strip()),
        bool((farmer.taluka or "").strip()),
        bool((getattr(farmer, "village", None) or "").strip()),
        bool(farm and (farm.farm_name or "").strip()),
        bool(farm and farm.land_area_acres is not None and float(farm.land_area_acres) > 0),
        bool(farm and (farm.soil_type or "").strip()),
        bool(farm and (farm.irrigation_source or "").strip()),
        bool(farm and (getattr(farm, "cropping_season", None) or "").strip()),
        bool(len(crops_list) > 0),
    ]
    return round((sum(1 for ok in checks if ok) / len(checks)) * 100)


def _normalize_dt_iso(candidates: List[Optional[datetime]]) -> Optional[str]:
    valid: List[datetime] = []
    for dt in candidates:
        if dt is None:
            continue
        if dt.tzinfo is None:
            valid.append(dt.replace(tzinfo=timezone.utc))
        else:
            valid.append(dt.astimezone(timezone.utc))
    if not valid:
        return None
    return max(valid).isoformat()


@router.get("/admin/farmers")
def get_admin_farmers(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Real farmer accounts directory for agricultural officers and admins."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    resolved_lang = _resolve_lang(lang, accept_language)
    farmers = db.query(User).filter(User.role == "farmer").order_by(User.created_at.desc()).all()

    farm_by_uid: Dict[int, Farm] = {fm.user_id: fm for fm in db.query(Farm).all()}
    scan_agg = {
        uid: (int(cnt), mx)
        for uid, cnt, mx in db.query(
            DiseaseScan.user_id,
            func.count(DiseaseScan.id),
            func.max(DiseaseScan.scanned_at),
        )
        .filter(DiseaseScan.user_id.isnot(None))
        .group_by(DiseaseScan.user_id)
        .all()
    }
    soil_agg = {
        uid: (int(cnt), mx)
        for uid, cnt, mx in db.query(
            SoilHealthRecord.user_id,
            func.count(SoilHealthRecord.id),
            func.max(SoilHealthRecord.recorded_at),
        )
        .filter(SoilHealthRecord.user_id.isnot(None))
        .group_by(SoilHealthRecord.user_id)
        .all()
    }
    ticket_agg = {
        uid: (int(cnt), mx)
        for uid, cnt, mx in db.query(
            ConsultationTicket.farmer_id,
            func.count(ConsultationTicket.id),
            func.max(ConsultationTicket.created_at),
        )
        .group_by(ConsultationTicket.farmer_id)
        .all()
    }
    rec_agg = {
        uid: (int(cnt), mx)
        for uid, cnt, mx in db.query(
            CropRecommendationRecord.user_id,
            func.count(CropRecommendationRecord.id),
            func.max(CropRecommendationRecord.created_at),
        )
        .filter(CropRecommendationRecord.user_id.isnot(None))
        .group_by(CropRecommendationRecord.user_id)
        .all()
    }
    chat_agg = {
        uid: (int(cnt), mx)
        for uid, cnt, mx in db.query(
            ChatSession.user_id,
            func.count(ChatMessage.id),
            func.max(ChatMessage.created_at),
        )
        .join(ChatMessage, ChatMessage.session_id == ChatSession.id)
        .filter(ChatSession.user_id.isnot(None), ChatMessage.role == "user")
        .group_by(ChatSession.user_id)
        .all()
    }

    results = []
    total_acres = 0.0
    total_scans = 0
    total_soil = 0
    total_tickets = 0
    total_advisories = 0
    total_chats = 0
    districts_set = set()

    for f in farmers:
        farm = farm_by_uid.get(f.id)
        scans_count, scan_last = scan_agg.get(f.id, (0, None))
        soil_count, soil_last = soil_agg.get(f.id, (0, None))
        tickets_count, ticket_last = ticket_agg.get(f.id, (0, None))
        advisories_count, rec_last = rec_agg.get(f.id, (0, None))
        chats_count, chat_last = chat_agg.get(f.id, (0, None))

        land_acres: Optional[float] = (
            float(farm.land_area_acres)
            if (farm and farm.land_area_acres is not None and float(farm.land_area_acres) > 0)
            else None
        )
        land_area = f"{land_acres:g} Acres" if land_acres is not None else ""
        crops_list = _parse_crops_list(farm.active_crops_json if farm else None)
        crops_localized = [
            {"value": c, "label": _localize_crop_name(c, resolved_lang)} for c in crops_list
        ]

        raw_dist = (f.district or "").strip()
        _, d_meta = get_district_meta(raw_dist) if raw_dist else (None, {})
        district_canon = d_meta.get("name") or raw_dist or "Maharashtra"
        district_label = d_meta.get(resolved_lang) or district_canon
        if raw_dist:
            districts_set.add(district_canon)

        soil_raw = farm.soil_type if farm else None
        irrig_raw = farm.irrigation_source if farm else None
        season_raw = getattr(farm, "cropping_season", None) if farm else None
        apmc_raw = getattr(farm, "preferred_apmc", None) if farm else None

        total_acres += land_acres or 0.0
        total_scans += scans_count
        total_soil += soil_count
        total_tickets += tickets_count
        total_advisories += advisories_count
        total_chats += chats_count

        results.append({
            "id": f.id,
            "name": f.name,
            "phone": f.phone,
            "email": getattr(f, "email", None),
            "district": raw_dist or "Maharashtra",
            "district_label": district_label,
            "taluka": (f.taluka or "").strip(),
            "village": (getattr(f, "village", None) or "").strip(),
            "farm_name": (farm.farm_name or "").strip() if farm else "",
            "land": land_area,
            "land_area_acres": land_acres,
            "soil_type": soil_raw,
            "soil_type_label": _localize_option(_PROFILE_SOIL_OPTIONS, soil_raw, resolved_lang),
            "irrigation_source": irrig_raw,
            "irrigation_label": _localize_option(_PROFILE_IRRIGATION_OPTIONS, irrig_raw, resolved_lang),
            "cropping_season": season_raw,
            "season_label": _localize_option(_PROFILE_SEASON_OPTIONS, season_raw, resolved_lang),
            "preferred_apmc": apmc_raw,
            "preferred_language": f.preferred_language or "mr",
            "crops": crops_list,
            "crops_localized": crops_localized,
            "profile_completeness": _compute_farmer_completeness(f, farm, crops_list),
            "is_active": getattr(f, "is_active", True) is not False,
            "scans_count": scans_count,
            "soil_count": soil_count,
            "tickets_count": tickets_count,
            "advisories_count": advisories_count,
            "chats_count": chats_count,
            "last_active_at": _normalize_dt_iso(
                [scan_last, soil_last, ticket_last, rec_last, chat_last, f.created_at]
            ),
            "created_at": f.created_at.isoformat() if f.created_at else None,
        })

    active_count = sum(1 for r in results if r["is_active"])
    return {
        "farmers": results,
        "total": len(results),
        "summary": {
            "total_farmers": len(results),
            "active_farmers": active_count,
            "suspended_farmers": len(results) - active_count,
            "total_acres": round(total_acres, 1),
            "total_scans": total_scans,
            "total_soil_cards": total_soil,
            "total_tickets": total_tickets,
            "total_advisories": total_advisories,
            "total_chats": total_chats,
            "districts_count": len(districts_set),
        },
    }


class AdvisoryCreateRequest(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    district: Optional[str] = Field("All Maharashtra", max_length=120)
    crop: Optional[str] = Field("All Crops", max_length=120)
    content: Optional[str] = Field("", max_length=2000)
    advisory_type: Optional[str] = Field("Official Broadcast", max_length=64)


class AdvisoryUpdateRequest(BaseModel):
    title: Optional[str] = Field(None, min_length=3, max_length=255)
    district: Optional[str] = Field(None, max_length=120)
    crop: Optional[str] = Field(None, max_length=120)
    content: Optional[str] = Field(None, max_length=2000)
    advisory_type: Optional[str] = Field(None, max_length=64)
    is_active: Optional[bool] = None


_ALL_DISTRICTS_VALUES = {"", "all", "all maharashtra", "maharashtra", "संपूर्ण महाराष्ट्र", "पूरा महाराष्ट्र"}
_ALL_CROPS_VALUES = {"", "all", "all crops", "सर्व पिके", "सभी फसलें"}


def _localize_advisory_type(raw_type: Optional[str], lang: str) -> str:
    val = (raw_type or "Official Broadcast").strip()
    low = val.lower()
    mapping = {
        "official broadcast": {"mr": "अधिकृत सूचना", "hi": "आधिकारिक सूचना", "en": "Official Broadcast"},
        "disease alert": {"mr": "रोग सतर्कता", "hi": "रोग चेतावनी", "en": "Disease Alert"},
        "weather warning": {"mr": "हवामान इशारा", "hi": "मौसम चेतावनी", "en": "Weather Warning"},
        "spray advisory": {"mr": "फवारणी सल्ला", "hi": "छिड़काव सलाह", "en": "Spray Advisory"},
        "market update": {"mr": "बाजारभाव सूचना", "hi": "मंडी भाव सूचना", "en": "Market Update"},
    }
    entry = mapping.get(low)
    return (entry.get(lang) or entry["en"]) if entry else val


def _localize_advisory_district(raw_dist: Optional[str], lang: str) -> str:
    val = (raw_dist or "All Maharashtra").strip()
    if val.lower() in _ALL_DISTRICTS_VALUES:
        return "संपूर्ण महाराष्ट्र" if lang == "mr" else ("पूरा महाराष्ट्र" if lang == "hi" else "All Maharashtra")
    _, d_meta = get_district_meta(val)
    return d_meta.get(lang) or d_meta.get("name") or val


def _localize_advisory_crop(raw_crop: Optional[str], lang: str) -> str:
    val = (raw_crop or "All Crops").strip()
    if val.lower() in _ALL_CROPS_VALUES:
        return "सर्व पिके" if lang == "mr" else ("सभी फसलें" if lang == "hi" else "All Crops")
    return _localize_crop_name(val, lang)


def _compute_advisory_reach(
    adv_district: Optional[str],
    farmer_counts_by_key: Dict[str, int],
    total_active_farmers: int,
) -> int:
    d_raw = (adv_district or "").strip().lower()
    if d_raw in _ALL_DISTRICTS_VALUES:
        return total_active_farmers
    parts = [p.strip() for p in d_raw.split(",") if p.strip()]
    matched_keys = set()
    for p in parts:
        matched_keys.add(resolve_district_key(p) or p)
    return sum(farmer_counts_by_key.get(k, 0) for k in matched_keys)


def _load_active_farmer_district_map(db: Session) -> tuple:
    counts_by_key: Dict[str, int] = {}
    total_active = 0
    rows = (
        db.query(User.district, func.count(User.id))
        .filter(User.role == "farmer", User.is_active != False)  # noqa: E712
        .group_by(User.district)
        .all()
    )
    for raw_dist, cnt in rows:
        c = int(cnt or 0)
        total_active += c
        if raw_dist:
            k = resolve_district_key(raw_dist) or raw_dist.strip().lower()
            counts_by_key[k] = counts_by_key.get(k, 0) + c
    return counts_by_key, total_active


def _serialize_advisory(
    adv: OfficialAdvisory,
    lang: str = "en",
    author_name: Optional[str] = None,
    author_role: Optional[str] = None,
    target_farmers_count: Optional[int] = None,
) -> Dict[str, Any]:
    return {
        "id": adv.id,
        "title": adv.title,
        "district": adv.district,
        "district_label": _localize_advisory_district(adv.district, lang),
        "crop": adv.crop,
        "crop_label": _localize_advisory_crop(adv.crop, lang),
        "content": adv.content or "",
        "type": adv.advisory_type or "Official Broadcast",
        "type_label": _localize_advisory_type(adv.advisory_type, lang),
        "is_active": bool(adv.is_active),
        "created_by": adv.created_by,
        "created_by_name": author_name,
        "created_by_role": author_role,
        "target_farmers_count": target_farmers_count,
        "date": adv.created_at.strftime("%d/%m/%Y") if adv.created_at else "",
        "created_at": adv.created_at.isoformat() if adv.created_at else None,
    }


@router.get("/advisories")
def list_official_advisories(
    district: Optional[str] = Query(None),
    include_inactive: bool = Query(False),
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    db: Session = Depends(get_db),
):
    """Returns real agricultural advisories stored in Postgres, optionally filtered by district."""
    resolved_lang = _resolve_lang(lang, accept_language)
    query = db.query(OfficialAdvisory)
    if not include_inactive:
        query = query.filter(OfficialAdvisory.is_active == True)  # noqa: E712
    rows = query.order_by(OfficialAdvisory.created_at.desc(), OfficialAdvisory.id.desc()).limit(100).all()

    if district and district.strip():
        target_key = resolve_district_key(district) or district.strip().lower()
        target_low = district.strip().lower()
        filtered = []
        for r in rows:
            d_raw = (r.district or "").strip().lower()
            if d_raw in _ALL_DISTRICTS_VALUES:
                filtered.append(r)
                continue
            parts = [p.strip() for p in d_raw.split(",") if p.strip()]
            if any(
                p == target_low or p == target_key or (resolve_district_key(p) == target_key)
                for p in parts
            ):
                filtered.append(r)
        rows = filtered

    author_ids = {r.created_by for r in rows if r.created_by}
    author_map: Dict[int, tuple] = {}
    if author_ids:
        author_map = {
            u.id: (u.name, u.role)
            for u in db.query(User.id, User.name, User.role).filter(User.id.in_(list(author_ids))).all()
        }

    farmer_dist_map, total_active_farmers = _load_active_farmer_district_map(db)
    serialized = [
        _serialize_advisory(
            r,
            lang=resolved_lang,
            author_name=author_map[r.created_by][0] if r.created_by in author_map else None,
            author_role=author_map[r.created_by][1] if r.created_by in author_map else None,
            target_farmers_count=_compute_advisory_reach(r.district, farmer_dist_map, total_active_farmers),
        )
        for r in rows
    ]
    active_cnt = sum(1 for item in serialized if item["is_active"])
    return {
        "advisories": serialized,
        "total": len(serialized),
        "summary": {
            "total": len(serialized),
            "active": active_cnt,
            "archived": len(serialized) - active_cnt,
            "active_farmers_total": total_active_farmers,
        },
    }


@router.post("/advisories", status_code=status.HTTP_201_CREATED)
def create_official_advisory(
    payload: AdvisoryCreateRequest,
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Allows verified officers and admins to broadcast an official agricultural advisory."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Only officers or admins can publish advisories")

    resolved_lang = _resolve_lang(lang, accept_language)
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
    farmer_dist_map, total_active_farmers = _load_active_farmer_district_map(db)
    return _serialize_advisory(
        adv,
        lang=resolved_lang,
        author_name=current_user.name,
        author_role=current_user.role,
        target_farmers_count=_compute_advisory_reach(adv.district, farmer_dist_map, total_active_farmers),
    )


@router.patch("/advisories/{advisory_id}")
def update_official_advisory(
    advisory_id: int,
    payload: AdvisoryUpdateRequest,
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Allows verified officers (own advisories) and admins (all advisories) to edit an advisory."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    adv = db.query(OfficialAdvisory).filter(OfficialAdvisory.id == advisory_id).first()
    if not adv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory not found")
    if current_user.role == "officer" and adv.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Extension Officers can only modify advisories they published.",
        )

    if payload.title is not None and payload.title.strip():
        adv.title = payload.title.strip()
    if payload.district is not None and payload.district.strip():
        adv.district = payload.district.strip()
    if payload.crop is not None and payload.crop.strip():
        adv.crop = payload.crop.strip()
    if payload.content is not None:
        adv.content = payload.content.strip()
    if payload.advisory_type is not None and payload.advisory_type.strip():
        adv.advisory_type = payload.advisory_type.strip()
    if payload.is_active is not None:
        adv.is_active = bool(payload.is_active)

    db.commit()
    db.refresh(adv)
    resolved_lang = _resolve_lang(lang, accept_language)
    author = db.query(User.name, User.role).filter(User.id == adv.created_by).first() if adv.created_by else None
    farmer_dist_map, total_active_farmers = _load_active_farmer_district_map(db)
    return _serialize_advisory(
        adv,
        lang=resolved_lang,
        author_name=author[0] if author else None,
        author_role=author[1] if author else None,
        target_farmers_count=_compute_advisory_reach(adv.district, farmer_dist_map, total_active_farmers),
    )


@router.patch("/advisories/{advisory_id}/toggle")
def toggle_official_advisory(
    advisory_id: int,
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Toggles active/archived visibility of a persisted advisory."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    adv = db.query(OfficialAdvisory).filter(OfficialAdvisory.id == advisory_id).first()
    if not adv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory not found")
    if current_user.role == "officer" and adv.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Extension Officers can only pause or reactivate advisories they published.",
        )

    adv.is_active = not bool(adv.is_active)
    db.commit()
    db.refresh(adv)
    resolved_lang = _resolve_lang(lang, accept_language)
    author = db.query(User.name, User.role).filter(User.id == adv.created_by).first() if adv.created_by else None
    farmer_dist_map, total_active_farmers = _load_active_farmer_district_map(db)
    return _serialize_advisory(
        adv,
        lang=resolved_lang,
        author_name=author[0] if author else None,
        author_role=author[1] if author else None,
        target_farmers_count=_compute_advisory_reach(adv.district, farmer_dist_map, total_active_farmers),
    )


def _require_admin(current_user: User = Depends(require_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Administrators can manage Extension Officer accounts.",
        )
    return current_user


def _serialize_officer_row(
    u: User,
    db: Session,
    resolved_lang: str = "en",
    stats_map: Optional[Dict[int, Dict[str, int]]] = None,
) -> Dict[str, Any]:
    if stats_map is not None:
        st = stats_map.get(u.id, {})
        assigned_count = st.get("assigned", 0)
        resolved_count = st.get("resolved", 0)
        pending_count = max(0, assigned_count - resolved_count)
    else:
        assigned_count = db.query(ConsultationTicket).filter(ConsultationTicket.assigned_officer_id == u.id).count()
        resolved_count = (
            db.query(ConsultationTicket)
            .filter(
                ConsultationTicket.assigned_officer_id == u.id,
                ConsultationTicket.status.in_(["resolved", "answered", "closed"]),
            )
            .count()
        )
        pending_count = max(0, assigned_count - resolved_count)

    raw_dist = (u.district or "").strip()
    _, d_meta = get_district_meta(raw_dist) if raw_dist else (None, {})
    district_label = d_meta.get(resolved_lang) or d_meta.get("name") or raw_dist or "Maharashtra"
    resolution_rate = round((resolved_count / assigned_count) * 100) if assigned_count > 0 else 0

    return {
        "id": u.id,
        "name": u.name,
        "email": getattr(u, "email", None),
        "phone": u.phone,
        "role": u.role,
        "department_id": getattr(u, "department_id", None) or "",
        "district": raw_dist or "Maharashtra",
        "district_label": district_label,
        "taluka": (u.taluka or "").strip() if (u.taluka or "").strip() != "-" else "",
        "village": (getattr(u, "village", None) or "").strip(),
        "preferred_language": u.preferred_language or "mr",
        "is_active": getattr(u, "is_active", True) is not False,
        "must_change_password": bool(getattr(u, "must_change_password", False)),
        "tickets_assigned": assigned_count,
        "tickets_resolved": resolved_count,
        "tickets_pending": pending_count,
        "resolution_rate": resolution_rate,
        "created_at": u.created_at.isoformat() if u.created_at else None,
    }


@router.get("/admin/officers")
def list_admin_officers(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Returns all provisioned Extension Officers and Administrators with real workload metrics."""
    resolved_lang = _resolve_lang(lang, accept_language)
    staff = (
        db.query(User)
        .filter(User.role.in_(["officer", "admin"]))
        .order_by(User.role.asc(), User.created_at.desc())
        .all()
    )

    # Batch ticket workload metrics per assigned officer (zero N+1 queries)
    stats_map: Dict[int, Dict[str, int]] = {}
    for off_id, tk_status in (
        db.query(ConsultationTicket.assigned_officer_id, ConsultationTicket.status)
        .filter(ConsultationTicket.assigned_officer_id.isnot(None))
        .all()
    ):
        bucket = stats_map.setdefault(int(off_id), {"assigned": 0, "resolved": 0})
        bucket["assigned"] += 1
        if (tk_status or "").lower() in ("resolved", "answered", "closed"):
            bucket["resolved"] += 1

    unassigned_tickets = (
        db.query(ConsultationTicket)
        .filter(
            ConsultationTicket.assigned_officer_id.is_(None),
            ~ConsultationTicket.status.in_(["resolved", "answered", "closed"]),
        )
        .count()
    )

    rows = [_serialize_officer_row(u, db, resolved_lang, stats_map) for u in staff]
    officer_rows = [r for r in rows if r["role"] == "officer"]
    covered_districts = {
        r["district"]
        for r in officer_rows
        if r["is_active"] and r.get("district")
    }
    return {
        "officers": rows,
        "total": len(rows),
        "active_officers": sum(1 for r in officer_rows if r["is_active"]),
        "suspended_officers": sum(1 for r in officer_rows if not r["is_active"]),
        "total_officers": len(officer_rows),
        "total_assigned_tickets": sum(r["tickets_assigned"] for r in rows),
        "total_resolved_tickets": sum(r["tickets_resolved"] for r in rows),
        "unassigned_tickets": unassigned_tickets,
        "districts_covered": len(covered_districts),
    }


@router.post("/admin/officers", status_code=status.HTTP_201_CREATED)
def create_extension_officer(
    payload: OfficerCreateRequest,
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Admin-only creation of verified Extension Officer credentials (never open to public signup)."""
    clean_email = payload.email.strip().lower()
    if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", clean_email):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid official email address.")

    clean_phone = re.sub(r"^\+91", "", payload.phone.replace(" ", "").strip())
    if not re.match(r"^\d{10}$", clean_phone):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a valid 10-digit mobile number.")

    if db.query(User).filter(User.phone == clean_phone).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mobile number is already registered.")
    if db.query(User).filter(func.lower(User.email) == clean_email).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Official email address is already registered.")

    dept_id = (payload.department_id or "").strip() or f"KVK-{(payload.district or 'MH')[:3].upper()}-{clean_phone[-4:]}"
    officer = User(
        name=payload.name.strip(),
        email=clean_email,
        phone=clean_phone,
        hashed_password=get_password_hash(payload.password),
        role="officer",
        department_id=dept_id,
        district=(payload.district or "Amravati").strip(),
        taluka=(payload.taluka or payload.district or "Amravati").strip(),
        village=(payload.village or "").strip() or None,
        preferred_language=payload.preferred_language or "mr",
        is_active=True,
        must_change_password=True,
    )
    db.add(officer)
    db.commit()
    db.refresh(officer)
    return {"officer": _serialize_officer_row(officer, db)}


@router.patch("/admin/officers/{officer_id}")
def update_extension_officer(
    officer_id: int,
    payload: OfficerUpdateRequest,
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Admin updates an Extension Officer's profile, contact, or assigned district/taluka/village."""
    target = db.query(User).filter(User.id == officer_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Officer account not found.")
    if target.role != "officer":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Only Extension Officer profiles can be edited here.")

    if payload.name is not None and payload.name.strip():
        target.name = payload.name.strip()

    if payload.email is not None:
        clean_email = payload.email.strip().lower()
        if not re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", clean_email):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid official email address.")
        existing_e = db.query(User).filter(func.lower(User.email) == clean_email, User.id != target.id).first()
        if existing_e:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Official email address is already registered.")
        target.email = clean_email

    if payload.phone is not None:
        clean_phone = re.sub(r"^\+91", "", payload.phone.replace(" ", "").strip())
        if not re.match(r"^\d{10}$", clean_phone):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Please enter a valid 10-digit mobile number.")
        existing_p = db.query(User).filter(User.phone == clean_phone, User.id != target.id).first()
        if existing_p:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Mobile number is already registered.")
        target.phone = clean_phone

    if payload.district is not None and payload.district.strip():
        target.district = payload.district.strip()
    if payload.taluka is not None:
        target.taluka = payload.taluka.strip() or target.district
    if payload.village is not None:
        target.village = payload.village.strip() or None
    if payload.department_id is not None:
        target.department_id = payload.department_id.strip() or target.department_id
    if payload.preferred_language in ("mr", "hi", "en"):
        target.preferred_language = payload.preferred_language

    db.commit()
    db.refresh(target)
    return {"officer": _serialize_officer_row(target, db)}


@router.patch("/admin/officers/{officer_id}/status")
def update_officer_status(
    officer_id: int,
    payload: OfficerStatusUpdateRequest,
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Enable or suspend an Extension Officer account without deleting historical tickets."""
    target = db.query(User).filter(User.id == officer_id).first()
    if not target:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Officer account not found.")
    if target.id == admin_user.id or target.role == "admin":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Administrator accounts cannot be deactivated here.")
    if target.role != "officer":
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Target account is not an Extension Officer.")

    target.is_active = bool(payload.is_active)
    db.commit()
    db.refresh(target)
    return {"officer": _serialize_officer_row(target, db)}


@router.post("/admin/officers/{officer_id}/reset-password")
def reset_officer_password(
    officer_id: int,
    payload: OfficerResetPasswordRequest,
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Admin resets an Extension Officer's temporary password and flags must_change_password."""
    target = db.query(User).filter(User.id == officer_id).first()
    if not target or target.role != "officer":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Extension Officer not found.")

    target.hashed_password = get_password_hash(payload.new_password)
    target.must_change_password = True
    db.commit()
    return {"status": "ok", "message": "Temporary password updated for Extension Officer."}


_NON_DISEASE_TERMS = ("healthy", "unknown", "not a clear", "mismatch", "uncertain")


def _clean_disease_pair(crop: Optional[str], disease: Optional[str]) -> Optional[tuple]:
    pred = (disease or "").strip()
    low = pred.lower()
    if not pred or any(tok in low for tok in _NON_DISEASE_TERMS):
        return None
    # Collapse bilingual strings like "सिट्रस कैंकर (Citrus Canker)" into canonical English key
    m = re.search(r"\(([A-Za-z][^)]+)\)$", pred)
    if m and not pred[0].isascii():
        pred = m.group(1).strip()
    clean_crop = (crop or "Crop").strip()
    return (clean_crop, pred)


def _aggregate_district_activity(
    farmers: List[User],
    scans: List[DiseaseScan],
    tickets: List[ConsultationTicket],
    user_by_id: Dict[int, User],
) -> tuple:
    dist_map: Dict[str, Dict[str, Any]] = {}
    unlinked_scans = 0
    for f in farmers:
        d = (f.district or "").strip()
        if not d:
            continue
        row = dist_map.setdefault(d, {"district": d, "farmers": 0, "scans": 0, "infected": 0, "tickets": 0})
        row["farmers"] += 1
    for s in scans:
        f_obj = user_by_id.get(s.user_id) if s.user_id else None
        d = (f_obj.district or "").strip() if f_obj else ""
        if not d:
            unlinked_scans += 1
            continue
        row = dist_map.setdefault(d, {"district": d, "farmers": 0, "scans": 0, "infected": 0, "tickets": 0})
        row["scans"] += 1
        pred_low = (s.disease_predicted or "").lower()
        if pred_low and "healthy" not in pred_low and not s.is_uncertain:
            row["infected"] += 1
    for t in tickets:
        f_obj = user_by_id.get(t.farmer_id) if t.farmer_id else None
        d = (f_obj.district or "").strip() if f_obj else ""
        if not d:
            continue
        row = dist_map.setdefault(d, {"district": d, "farmers": 0, "scans": 0, "infected": 0, "tickets": 0})
        row["tickets"] += 1

    ranked = sorted(
        dist_map.values(),
        key=lambda r: (r["scans"] + r["tickets"] + r["farmers"]),
        reverse=True,
    )
    return ranked, unlinked_scans


@router.get("/admin/overview")
def get_admin_overview(
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Live Admin Command Center overview aggregating farmers, officers, tickets, scans, and district hotspots."""
    farmers = db.query(User).filter(User.role == "farmer").order_by(User.created_at.desc()).all()
    officers = db.query(User).filter(User.role == "officer").all()
    tickets = db.query(ConsultationTicket).order_by(ConsultationTicket.created_at.desc()).all()
    scans = db.query(DiseaseScan).order_by(DiseaseScan.scanned_at.desc()).all()

    soil_count = db.query(SoilHealthRecord).count()
    crop_rec_count = db.query(CropRecommendationRecord).count()
    chat_count = db.query(ChatSession).count()
    advisories_active = db.query(OfficialAdvisory).filter(OfficialAdvisory.is_active == True).count()  # noqa: E712

    healthy_scans = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    uncertain_scans = sum(1 for s in scans if bool(s.is_uncertain))
    infected_scans = max(0, len(scans) - healthy_scans - uncertain_scans)

    pending_tickets = sum(1 for t in tickets if (t.status or "pending").lower() in ("pending", "open"))
    in_progress_tickets = sum(1 for t in tickets if (t.status or "").lower() == "in_progress")
    resolved_tickets = sum(1 for t in tickets if (t.status or "").lower() in ("resolved", "answered", "closed"))

    user_by_id = {u.id: u for u in farmers + officers}
    all_admins = db.query(User).filter(User.role == "admin").all()
    for a in all_admins:
        user_by_id[a.id] = a

    recent_tickets = []
    for t in tickets[:6]:
        f_obj = user_by_id.get(t.farmer_id)
        o_obj = user_by_id.get(t.assigned_officer_id) if t.assigned_officer_id else None
        recent_tickets.append({
            "id": t.id,
            "farmer_id": t.farmer_id,
            "farmer_name": f_obj.name if f_obj else f"Farmer #{t.farmer_id}",
            "farmer_phone": f_obj.phone if f_obj else "",
            "district": f_obj.district if f_obj else "Maharashtra",
            "crop": t.crop,
            "subject": t.subject,
            "status": t.status or "pending",
            "assigned_officer_id": t.assigned_officer_id,
            "assigned_officer_name": o_obj.name if o_obj else None,
            "created_at": t.created_at.isoformat() if t.created_at else None,
        })

    recent_farmers = []
    for f in farmers[:5]:
        f_scans = sum(1 for s in scans if s.user_id == f.id)
        f_tickets = sum(1 for t in tickets if t.farmer_id == f.id)
        recent_farmers.append({
            "id": f.id,
            "name": f.name,
            "phone": f.phone,
            "district": f.district or "Maharashtra",
            "taluka": f.taluka or "-",
            "is_active": getattr(f, "is_active", True) is not False,
            "scans_count": f_scans,
            "tickets_count": f_tickets,
            "created_at": f.created_at.isoformat() if f.created_at else None,
        })

    disease_counter: Counter = Counter()
    for s in scans:
        pair = _clean_disease_pair(s.crop, s.disease_predicted)
        if pair:
            disease_counter[f"{pair[0]} · {pair[1]}"] += 1

    ranked_districts, unlinked_scans = _aggregate_district_activity(farmers, scans, tickets, user_by_id)
    top_districts = ranked_districts[:6]

    # Real 7-day activity series (Scans, Soil Cards, Farmer Questions) from PostgreSQL
    today_utc = datetime.now(timezone.utc).date()
    day_keys = [(today_utc - timedelta(days=offset)) for offset in range(6, -1, -1)]
    daily_buckets: Dict[str, Dict[str, Any]] = {
        d.isoformat(): {"date": d.isoformat(), "label": d.strftime("%d %b"), "scans": 0, "soil": 0, "questions": 0}
        for d in day_keys
    }
    for s in scans:
        if s.scanned_at:
            dk = s.scanned_at.date().isoformat()
            if dk in daily_buckets:
                daily_buckets[dk]["scans"] += 1
    for sr in db.query(SoilHealthRecord.recorded_at).all():
        dt = sr[0]
        if dt:
            dk = dt.date().isoformat()
            if dk in daily_buckets:
                daily_buckets[dk]["soil"] += 1
    for t in tickets:
        if t.created_at:
            dk = t.created_at.date().isoformat()
            if dk in daily_buckets:
                daily_buckets[dk]["questions"] += 1
    daily_activity = [daily_buckets[d.isoformat()] for d in day_keys]

    return {
        "counts": {
            "farmers_count": len(farmers),
            "active_farmers_count": sum(1 for f in farmers if getattr(f, "is_active", True) is not False),
            "total_officers": len(officers),
            "active_officers": sum(1 for o in officers if getattr(o, "is_active", True) is not False),
            "total_tickets": len(tickets),
            "pending_tickets": pending_tickets,
            "in_progress_tickets": in_progress_tickets,
            "resolved_tickets": resolved_tickets,
            "scans_count": len(scans),
            "healthy_scans": healthy_scans,
            "infected_scans": infected_scans,
            "uncertain_scans": uncertain_scans,
            "unlinked_scans": unlinked_scans,
            "soil_records_count": soil_count,
            "crop_recommendations_count": crop_rec_count,
            "chat_sessions_count": chat_count,
            "advisories_active_count": advisories_active,
        },
        "recent_tickets": recent_tickets,
        "recent_farmers": recent_farmers,
        "top_diseases": [{"label": k, "count": v} for k, v in disease_counter.most_common(5)],
        "top_districts": top_districts,
        "daily_activity": daily_activity,
    }


def _build_farmer_activity_payload(farmer: User, db: Session, resolved_lang: str) -> Dict[str, Any]:
    """Shared real-data builder for Farmer 360 activity inspection (used by Admin and district-scoped Officer)."""
    farm = db.query(Farm).filter(Farm.user_id == farmer.id).first()
    scans_q = db.query(DiseaseScan).filter(DiseaseScan.user_id == farmer.id)
    scans_total = scans_q.count()
    scans = scans_q.order_by(DiseaseScan.scanned_at.desc()).limit(10).all()

    soils_q = db.query(SoilHealthRecord).filter(SoilHealthRecord.user_id == farmer.id)
    soil_total = soils_q.count()
    soils = soils_q.order_by(SoilHealthRecord.recorded_at.desc()).limit(8).all()

    tickets_q = db.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == farmer.id)
    tickets_total = tickets_q.count()
    tickets = tickets_q.order_by(ConsultationTicket.created_at.desc()).limit(8).all()

    officer_ids = {tk.assigned_officer_id for tk in tickets if tk.assigned_officer_id}
    officer_names: Dict[int, str] = {}
    if officer_ids:
        officer_names = {
            u.id: u.name
            for u in db.query(User).filter(User.id.in_(list(officer_ids))).all()
        }

    recs_q = db.query(CropRecommendationRecord).filter(CropRecommendationRecord.user_id == farmer.id)
    advisories_total = recs_q.count()
    recs = recs_q.order_by(CropRecommendationRecord.created_at.desc()).limit(8).all()

    chats_q = (
        db.query(ChatMessage, ChatSession)
        .join(ChatSession, ChatMessage.session_id == ChatSession.id)
        .filter(ChatSession.user_id == farmer.id, ChatMessage.role == "user")
    )
    chats_total = chats_q.count()
    chats = chats_q.order_by(ChatMessage.created_at.desc()).limit(8).all()

    crops_list = _parse_crops_list(farm.active_crops_json if farm else None)
    raw_dist = (farmer.district or "").strip()
    _, d_meta = get_district_meta(raw_dist) if raw_dist else (None, {})
    district_label = d_meta.get(resolved_lang) or d_meta.get("name") or raw_dist

    soil_raw = farm.soil_type if farm else None
    irrig_raw = farm.irrigation_source if farm else None
    season_raw = getattr(farm, "cropping_season", None) if farm else None
    land_acres = (
        float(farm.land_area_acres)
        if (farm and farm.land_area_acres is not None and float(farm.land_area_acres) > 0)
        else None
    )

    localized_scans = []
    for s in scans:
        c_loc, d_loc = localize_scan_fields(s.crop, s.disease_predicted, resolved_lang)
        raw_conf = float(s.confidence or 0.0)
        conf_pct = round(raw_conf * 100, 1) if raw_conf <= 1.0 else round(raw_conf, 1)
        localized_scans.append({
            "id": s.id,
            "crop": s.crop,
            "crop_label": c_loc or s.crop,
            "disease": s.disease_predicted,
            "disease_label": d_loc or s.disease_predicted,
            "confidence": s.confidence,
            "confidence_pct": conf_pct,
            "is_uncertain": bool(s.is_uncertain),
            "created_at": s.scanned_at.isoformat() if s.scanned_at else None,
        })

    localized_recs = []
    for r in recs:
        localized_recs.append({
            "id": r.id,
            "top_crop": r.top_crop,
            "top_crop_label": _localize_crop_name(r.top_crop, resolved_lang),
            "confidence_pct": r.confidence_pct,
            "season": r.season,
            "season_label": _localize_season_or_mode(r.season, resolved_lang),
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })

    return {
        "farmer": {
            "id": farmer.id,
            "name": farmer.name,
            "phone": farmer.phone,
            "email": getattr(farmer, "email", None),
            "district": farmer.district,
            "district_label": district_label,
            "taluka": farmer.taluka,
            "village": getattr(farmer, "village", None),
            "preferred_language": farmer.preferred_language or "mr",
            "is_active": getattr(farmer, "is_active", True) is not False,
            "created_at": farmer.created_at.isoformat() if farmer.created_at else None,
            "farm_name": farm.farm_name if farm else None,
            "land_area_acres": land_acres,
            "soil_type": soil_raw,
            "soil_type_label": _localize_option(_PROFILE_SOIL_OPTIONS, soil_raw, resolved_lang),
            "irrigation_source": irrig_raw,
            "irrigation_label": _localize_option(_PROFILE_IRRIGATION_OPTIONS, irrig_raw, resolved_lang),
            "cropping_season": season_raw,
            "season_label": _localize_option(_PROFILE_SEASON_OPTIONS, season_raw, resolved_lang),
            "preferred_apmc": getattr(farm, "preferred_apmc", None) if farm else None,
            "crops": crops_list,
            "crops_localized": [
                {"value": c, "label": _localize_crop_name(c, resolved_lang)} for c in crops_list
            ],
            "profile_completeness": _compute_farmer_completeness(farmer, farm, crops_list),
        },
        "counts": {
            "scans_total": scans_total,
            "soil_total": soil_total,
            "tickets_total": tickets_total,
            "advisories_total": advisories_total,
            "chats_total": chats_total,
        },
        "scans": localized_scans,
        "soil_records": [
            {
                "id": sr.id,
                "score": sr.soil_health_score,
                "n": sr.nitrogen_kg_ha,
                "p": sr.phosphorus_kg_ha,
                "k": sr.potassium_kg_ha,
                "ph": sr.ph_level,
                "created_at": sr.recorded_at.isoformat() if sr.recorded_at else None,
            }
            for sr in soils
        ],
        "crop_recommendations": localized_recs,
        "chat_queries": [
            {
                "id": msg.id,
                "question": msg.content,
                "session_title": sess.title,
                "language": msg.language,
                "created_at": msg.created_at.isoformat() if msg.created_at else None,
            }
            for msg, sess in chats
        ],
        "tickets": [
            {
                "id": tk.id,
                "crop": tk.crop,
                "crop_label": _localize_crop_name(tk.crop, resolved_lang),
                "subject": tk.subject,
                "status": tk.status,
                "status_label": _localize_activity_status(tk.status or "pending", resolved_lang),
                "officer_response": tk.officer_response,
                "assigned_officer_id": tk.assigned_officer_id,
                "assigned_officer_name": officer_names.get(tk.assigned_officer_id) if tk.assigned_officer_id else None,
                "created_at": tk.created_at.isoformat() if tk.created_at else None,
            }
            for tk in tickets
        ],
    }


@router.get("/admin/farmers/{farmer_id}/activity")
def get_admin_farmer_activity(
    farmer_id: int,
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Returns live farm profile, scans, soil cards, crop recommendations, AI chats, and tickets for a farmer."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")

    resolved_lang = _resolve_lang(lang, accept_language)
    farmer = db.query(User).filter(User.id == farmer_id, User.role == "farmer").first()
    if not farmer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farmer not found.")
    if current_user.role == "officer":
        off_key = resolve_district_key(current_user.district or "")
        far_key = resolve_district_key(farmer.district or "")
        if off_key and far_key and off_key != far_key:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Officers can only inspect farmer records within their assigned district.",
            )

    return _build_farmer_activity_payload(farmer, db, resolved_lang)


@router.patch("/admin/farmers/{farmer_id}/status")
def update_farmer_status(
    farmer_id: int,
    payload: OfficerStatusUpdateRequest,
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Allows Admin to suspend or reactivate a farmer account cleanly."""
    farmer = db.query(User).filter(User.id == farmer_id, User.role == "farmer").first()
    if not farmer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Farmer account not found.")
    farmer.is_active = bool(payload.is_active)
    db.commit()
    return {"status": "ok", "id": farmer.id, "is_active": farmer.is_active}


@router.delete("/advisories/{advisory_id}")
def delete_official_advisory(
    advisory_id: int,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Allows verified officers (own advisories) and admins (all advisories) to delete advisories."""
    if current_user.role not in ["admin", "officer"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Access denied")
    adv = db.query(OfficialAdvisory).filter(OfficialAdvisory.id == advisory_id).first()
    if not adv:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Advisory not found")
    if current_user.role == "officer" and adv.created_by != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Extension Officers can only delete advisories they published.",
        )
    db.delete(adv)
    db.commit()
    return {"status": "deleted", "id": advisory_id}


@router.get("/admin/reports")
def get_admin_reports(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None, alias="Accept-Language"),
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Detailed agronomic & platform surveillance analytics aggregated strictly from PostgreSQL."""
    resolved_lang = _resolve_lang(lang, accept_language)
    farmers = db.query(User).filter(User.role == "farmer").all()
    officers = db.query(User).filter(User.role == "officer").all()
    farms = db.query(Farm).all()
    scans = db.query(DiseaseScan).all()
    soils = db.query(SoilHealthRecord).all()
    tickets = db.query(ConsultationTicket).all()
    crop_recs = db.query(CropRecommendationRecord).all()

    farmer_by_id = {f.id: f for f in farmers}
    healthy = sum(1 for s in scans if "healthy" in (s.disease_predicted or "").lower())
    uncertain = sum(
        1
        for s in scans
        if bool(s.is_uncertain)
        or (
            "healthy" not in (s.disease_predicted or "").lower()
            and any(tok in (s.disease_predicted or "").lower() for tok in ("unknown", "not a clear", "mismatch", "uncertain"))
        )
    )
    infected = max(0, len(scans) - healthy - uncertain)
    resolved_tkt = sum(1 for t in tickets if (t.status or "").lower() in ("resolved", "answered", "closed"))

    soil_scores = [float(s.soil_health_score) for s in soils if s.soil_health_score is not None]
    avg_soil = round(sum(soil_scores) / len(soil_scores), 1) if soil_scores else 0.0
    n_vals = [float(s.nitrogen_kg_ha) for s in soils if s.nitrogen_kg_ha is not None]
    p_vals = [float(s.phosphorus_kg_ha) for s in soils if s.phosphorus_kg_ha is not None]
    k_vals = [float(s.potassium_kg_ha) for s in soils if s.potassium_kg_ha is not None]
    ph_vals = [float(s.ph_level) for s in soils if s.ph_level is not None]
    soil_averages = {
        "avg_n": round(sum(n_vals) / len(n_vals), 1) if n_vals else None,
        "avg_p": round(sum(p_vals) / len(p_vals), 1) if p_vals else None,
        "avg_k": round(sum(k_vals) / len(k_vals), 1) if k_vals else None,
        "avg_ph": round(sum(ph_vals) / len(ph_vals), 2) if ph_vals else None,
    }

    district_breakdown, unlinked_scans = _aggregate_district_activity(farmers, scans, tickets, farmer_by_id)
    for drow in district_breakdown:
        raw_d = drow.get("district") or ""
        _, dm = get_district_meta(raw_d) if raw_d else (None, {})
        drow["district_label"] = dm.get(resolved_lang) or dm.get("name") or raw_d

    # Top detected diseases with localized labels & average confidence (0-100%)
    _citrus_crop_labels = {
        "citrus (lemon/orange)": {"en": "Citrus (Lemon/Orange)", "hi": "नींबू / संतरा", "mr": "लिंबू / संत्रा"},
        "citrus (lemon/lime)": {"en": "Citrus (Lemon/Lime)", "hi": "नींबू / मौसंबी", "mr": "लिंबू / मोसंबी"},
    }
    disease_buckets: Dict[tuple, Dict[str, Any]] = {}
    for s in scans:
        pair = _clean_disease_pair(s.crop, s.disease_predicted)
        if not pair:
            continue
        c_loc, d_loc = localize_scan_fields(pair[0], pair[1], resolved_lang)
        if not c_loc or c_loc.strip().lower() == pair[0].strip().lower():
            fallback_citrus = _citrus_crop_labels.get(pair[0].strip().lower())
            if fallback_citrus:
                c_loc = fallback_citrus.get(resolved_lang) or c_loc
            else:
                c_loc = _localize_crop_name(pair[0], resolved_lang) or c_loc
        key_pair = (c_loc or pair[0], d_loc or pair[1])
        raw_c = float(s.confidence or 0.0)
        norm_c = raw_c * 100.0 if 0.0 < raw_c <= 1.0 else raw_c
        b = disease_buckets.setdefault(
            key_pair,
            {
                "crop": pair[0],
                "crop_label": key_pair[0],
                "disease": pair[1],
                "disease_label": key_pair[1],
                "confs": [],
            },
        )
        b["confs"].append(norm_c)

    top_diseases = sorted(
        [
            {
                "crop": b["crop"],
                "crop_label": b["crop_label"],
                "disease": b["disease"],
                "disease_label": b["disease_label"],
                "count": len(b["confs"]),
                "avg_confidence": round(sum(b["confs"]) / len(b["confs"]), 1) if b["confs"] else 0.0,
            }
            for b in disease_buckets.values()
        ],
        key=lambda x: x["count"],
        reverse=True,
    )[:10]

    # Top crops from Farm profiles + Recommendations (deduplicated via canonical crop key)
    crop_counter: Counter = Counter()
    for fm in farms:
        for c in _parse_crops_list(fm.active_crops_json):
            ck = _canonical_crop_key(c)
            if ck:
                crop_counter[ck] += 1
    for cr in crop_recs:
        if cr.top_crop:
            ck = _canonical_crop_key(cr.top_crop)
            if ck:
                crop_counter[ck] += 1
    top_crops = [
        {"crop": c, "crop_label": _localize_crop_name(c, resolved_lang), "count": n}
        for c, n in crop_counter.most_common(10)
    ]

    officer_perf = []
    for off in officers:
        assigned = sum(1 for t in tickets if t.assigned_officer_id == off.id)
        resolved = sum(
            1
            for t in tickets
            if t.assigned_officer_id == off.id and (t.status or "").lower() in ("resolved", "answered", "closed")
        )
        raw_od = (off.district or "Maharashtra").strip()
        _, odm = get_district_meta(raw_od) if raw_od else (None, {})
        officer_perf.append({
            "id": off.id,
            "name": off.name,
            "district": raw_od,
            "district_label": odm.get(resolved_lang) or odm.get("name") or raw_od,
            "department_id": getattr(off, "department_id", None) or "",
            "is_active": getattr(off, "is_active", True) is not False,
            "assigned": assigned,
            "resolved": resolved,
            "resolution_rate_pct": round((resolved / assigned) * 100, 1) if assigned > 0 else 0.0,
        })

    return {
        "summary": {
            "total_scans": len(scans),
            "healthy_scans": healthy,
            "infected_scans": infected,
            "uncertain_scans": uncertain,
            "unlinked_scans": unlinked_scans,
            "health_rate_pct": round((healthy / len(scans)) * 100, 1) if scans else 0.0,
            "total_soil": len(soils),
            "avg_soil_score": avg_soil,
            "total_crop_advisories": len(crop_recs),
            "total_tickets": len(tickets),
            "resolved_tickets": resolved_tkt,
            "resolution_rate_pct": round((resolved_tkt / len(tickets)) * 100, 1) if tickets else 0.0,
            "farmers_count": len(farmers),
            "officers_count": len(officers),
        },
        "soil_averages": soil_averages,
        "district_breakdown": district_breakdown,
        "top_diseases": top_diseases,
        "top_crops": top_crops,
        "officer_performance": officer_perf,
    }


class AdminSettingsUpdateRequest(BaseModel):
    disease_confidence_threshold: Optional[float] = Field(None, ge=0.50, le=0.99)
    kisan_helpline: Optional[str] = Field(None, min_length=4, max_length=40)
    portal_announcement: Optional[str] = Field(None, max_length=500)
    auto_escalate_uncertain: Optional[bool] = None


@router.get("/admin/settings")
def get_admin_settings(
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Returns persisted runtime platform settings alongside real ML/DB/Cloud health."""
    from server.app.core.config import settings
    from server.ml_engine.disease_detector.predictor import disease_predictor

    db_health = _measure_db_health(db)
    setting_rows = db.query(SystemSetting).all()
    sys_map = {s.key: s.value for s in setting_rows}
    saved_thresh = sys_map.get("disease_confidence_threshold")
    try:
        thresh_val = float(saved_thresh) if saved_thresh else settings.DISEASE_CONFIDENCE_THRESHOLD
    except Exception:
        thresh_val = settings.DISEASE_CONFIDENCE_THRESHOLD

    updated_times = [s.updated_at for s in setting_rows if getattr(s, "updated_at", None)]
    last_updated_iso = None
    if updated_times:
        latest_dt = max(updated_times)
        if latest_dt.tzinfo is None:
            latest_dt = latest_dt.replace(tzinfo=timezone.utc)
        last_updated_iso = latest_dt.isoformat()

    cloudinary_ok = bool(
        settings.CLOUDINARY_CLOUD_NAME
        and ((settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET) or settings.CLOUDINARY_UPLOAD_PRESET)
    )
    unique_classes = len(set(disease_predictor.class_names or []) | set(disease_predictor.orange_classes or []))

    return {
        "disease_confidence_threshold": thresh_val,
        "kisan_helpline": sys_map.get("kisan_helpline") or "1800-180-1551",
        "portal_announcement": sys_map.get("portal_announcement") or "",
        "auto_escalate_uncertain": sys_map.get("auto_escalate_uncertain", "true").lower() == "true",
        "last_updated_at": last_updated_iso,
        "runtime": {
            "env": settings.ENV,
            "disease_model_arch": disease_predictor.model_arch,
            "disease_model_status": disease_predictor.model_status,
            "disease_classes": unique_classes,
            "supported_crops": len(SUPPORTED_CROPS),
            "districts_covered": len(MAHARASHTRA_DISTRICTS),
            "cloudinary_configured": cloudinary_ok,
            "gemini_configured": bool(settings.GEMINI_API_KEY),
            "openweather_configured": bool(settings.OPENWEATHER_API_KEY),
            "database_status": db_health["status"],
            "database_latency_ms": db_health["latency_ms"],
            "database_dialect": db_health["dialect"],
        },
    }


@router.put("/admin/settings")
def update_admin_settings(
    payload: AdminSettingsUpdateRequest,
    admin_user: User = Depends(_require_admin),
    db: Session = Depends(get_db),
):
    """Persists Admin settings in PostgreSQL and applies confidence threshold to active runtime."""
    from server.app.core.config import settings

    updates: Dict[str, str] = {}
    if payload.disease_confidence_threshold is not None:
        val = round(float(payload.disease_confidence_threshold), 2)
        settings.DISEASE_CONFIDENCE_THRESHOLD = val
        updates["disease_confidence_threshold"] = str(val)
    if payload.kisan_helpline is not None:
        updates["kisan_helpline"] = payload.kisan_helpline.strip()
    if payload.portal_announcement is not None:
        updates["portal_announcement"] = payload.portal_announcement.strip()
    if payload.auto_escalate_uncertain is not None:
        updates["auto_escalate_uncertain"] = "true" if payload.auto_escalate_uncertain else "false"

    for k, v in updates.items():
        row = db.query(SystemSetting).filter(SystemSetting.key == k).first()
        if row:
            row.value = v
            row.updated_by = admin_user.id
        else:
            db.add(SystemSetting(key=k, value=v, updated_by=admin_user.id))

    db.commit()
    return get_admin_settings(admin_user=admin_user, db=db)
