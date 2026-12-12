import ast
import json
from collections import defaultdict, deque
import os
import re
import threading
import time
from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, status
from sqlalchemy import func
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.core.security import verify_password, get_password_hash, create_access_token, decode_access_token
from server.app.core.maharashtra_districts import get_district_meta, resolve_district_key
from server.app.core.maharashtra_agro_zones import get_district_agronomy
from server.app.models.user import User, Farm
from server.app.schemas.auth import (
    UserRegister,
    UserLogin,
    TokenResponse,
    UserResponse,
    UserProfileUpdate,
    PasswordChangeRequest,
    AccountDeleteRequest,
)
from fastapi.security import OAuth2PasswordBearer
from typing import Deque, Dict, List, Optional

router = APIRouter(prefix="/auth", tags=["Authentication"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

_AUTH_RATE_LOCK = threading.Lock()
_AUTH_RATE_BUCKETS: Dict[str, Deque[float]] = defaultdict(deque)
AUTH_RATE_LIMIT = 25
AUTH_RATE_WINDOW_SECONDS = 60.0


def _enforce_rate_limit(request: Request, action: str, max_attempts: int = AUTH_RATE_LIMIT) -> None:
    """Sliding-window IP rate limiter against login/registration brute force."""
    if "PYTEST_CURRENT_TEST" in os.environ and os.environ.get("ENFORCE_RATE_LIMIT_IN_TESTS") != "1":
        return
    forwarded = request.headers.get("x-forwarded-for", "").split(",")[0].strip()
    client_ip = forwarded or (request.client.host if request.client else "unknown")
    bucket_key = f"{action}:{client_ip}"
    now = time.monotonic()
    with _AUTH_RATE_LOCK:
        dq = _AUTH_RATE_BUCKETS[bucket_key]
        while dq and (now - dq[0]) > AUTH_RATE_WINDOW_SECONDS:
            dq.popleft()
        if len(dq) >= max_attempts:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Too many authentication attempts. Please wait a minute before retrying.",
                headers={"Retry-After": "60"},
            )
        dq.append(now)

def get_current_user(token: Optional[str] = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> Optional[User]:
    if not token:
        return None
    payload = decode_access_token(token)
    if not payload:
        return None
    phone = payload.get("sub")
    if not phone:
        return None
    user = db.query(User).filter(User.phone == phone).first()
    if not user or getattr(user, "is_active", True) is False:
        return None
    return user

def require_current_user(user: Optional[User] = Depends(get_current_user)) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing or expired"
        )
    return user

def _parse_crops_list(raw: Optional[str]) -> List[str]:
    if not raw:
        return []
    s = str(raw).strip()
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
            return [str(c).strip() for c in parsed if str(c).strip()]
    return [c.strip().strip("'\"[]") for c in s.split(",") if c.strip().strip("'\"[]")]


def _serialize_user_response(user: User, db: Session) -> UserResponse:
    farm = db.query(Farm).filter(Farm.user_id == user.id).first()
    crops = _parse_crops_list(farm.active_crops_json if farm else None)
    return UserResponse(
        id=user.id,
        phone=user.phone,
        email=getattr(user, "email", None),
        name=user.name,
        role=user.role,
        department_id=getattr(user, "department_id", None),
        is_active=getattr(user, "is_active", True) is not False,
        must_change_password=bool(getattr(user, "must_change_password", False)),
        district=user.district,
        taluka=user.taluka,
        village=getattr(user, "village", None),
        preferred_language=user.preferred_language,
        crops=crops,
        created_at=user.created_at,
    )


_PROFILE_SOIL_OPTIONS = [
    {"value": "Black Soil", "mr": "काळी कसदार जमीन (रेगूर)", "hi": "काली मिट्टी (रेगुर)", "en": "Black Soil (Regur)"},
    {"value": "Medium Black Soil", "mr": "मध्यम काळी जमीन", "hi": "मध्यम काली मिट्टी", "en": "Medium Black Soil"},
    {"value": "Well-Drained Citrus Loam", "mr": "निचऱ्याची दोमट (संत्रा बाग) जमीन", "hi": "अच्छी जल निकासी दोमट (संतरा बाग)", "en": "Well-Drained Citrus / Loamy Soil"},
    {"value": "Red Laterite Soil", "mr": "तांबडी जांभा जमीन", "hi": "लाल लेटराइट मिट्टी", "en": "Red Laterite Soil"},
    {"value": "Alluvial Soil", "mr": "गाळाची जमीन", "hi": "जलोढ़ मिट्टी", "en": "Alluvial Soil"},
    {"value": "Sandy Loam", "mr": "वालुकामय दोमट जमीन", "hi": "बलुई दोमट मिट्टी", "en": "Sandy Loam"},
]

_PROFILE_IRRIGATION_OPTIONS = [
    {"value": "Drip Irrigation", "mr": "ठिबक सिंचन (Drip)", "hi": "ड्रिप सिंचाई (टपक)", "en": "Drip Irrigation"},
    {"value": "Sprinkler Irrigation", "mr": "तुषार सिंचन (Sprinkler)", "hi": "स्प्रिंकलर सिंचाई", "en": "Sprinkler Irrigation"},
    {"value": "Well / Borewell", "mr": "विहीर / बोअरवेल", "hi": "कुआं / बोरवेल", "en": "Well / Borewell"},
    {"value": "Canal Irrigation", "mr": "कालवा सिंचन", "hi": "नहर सिंचाई", "en": "Canal Irrigation"},
    {"value": "Rainfed / Monsoon", "mr": "कोरडवाहू (पावसावर आधारित)", "hi": "वर्षा आधारित (असिंचित)", "en": "Rainfed / Monsoon"},
]

_PROFILE_SEASON_OPTIONS = [
    {"value": "Perennial / Bahar", "mr": "फळबाग बहार (आंबिया / मृग)", "hi": "बागवानी बहार (अंबिया / मृग)", "en": "Perennial / Orchard Bahar"},
    {"value": "Kharif", "mr": "खरीप हंगाम", "hi": "खरीफ सीजन", "en": "Kharif Season"},
    {"value": "Rabi", "mr": "रब्बी हंगाम", "hi": "रबी सीजन", "en": "Rabi Season"},
    {"value": "Summer / Zaid", "mr": "उन्हाळी हंगाम", "hi": "जायद / ग्रीष्म सीजन", "en": "Summer / Zaid"},
]


def _build_full_profile_payload(user: User, db: Session, lang: str = "en") -> Dict:
    resolved_lang = lang if lang in ("mr", "hi", "en") else "en"
    farm = db.query(Farm).filter(Farm.user_id == user.id).first()

    crops = _parse_crops_list(farm.active_crops_json if farm else None)
    raw_dist = (user.district or "").strip()
    d_key = resolve_district_key(raw_dist) if raw_dist else None
    _, d_meta = get_district_meta(raw_dist) if raw_dist else (None, {})
    agro = get_district_agronomy(d_key) if d_key else {}

    from server.ml_engine.crop_recommender.dataset import CROP_METADATA, SUPPORTED_CROPS
    supported_crops = []
    for ck in SUPPORTED_CROPS:
        cmeta = CROP_METADATA.get(ck, {})
        val = cmeta.get("displayName") or ck.replace("_", " ").title()
        names_dict = cmeta.get("names") or {}
        lbl = names_dict.get(resolved_lang) or val
        search_tokens = " ".join(
            str(x)
            for x in [ck, ck.replace("_", " "), val, names_dict.get("en"), names_dict.get("hi"), names_dict.get("mr")]
            if x
        ).lower()
        supported_crops.append({"key": ck, "value": val, "label": lbl, "search_text": search_tokens})

    recommended_crops = []
    for ck in agro.get("primary_crops", [])[:6]:
        cmeta = CROP_METADATA.get(ck, {})
        recommended_crops.append({
            "key": ck,
            "value": cmeta.get("displayName") or ck.replace("_", " ").title(),
            "label": (cmeta.get("names") or {}).get(resolved_lang) or ck.title(),
        })

    # Fast local DB lookup for district APMC markets (zero external network latency)
    district_markets: List[str] = []
    try:
        from server.app.models.mandi import MandiPriceCache, MandiPriceHistory
        d_canon = d_meta.get("name", raw_dist) if raw_dist else ""
        if d_canon:
            cached_m = db.query(MandiPriceCache).filter(MandiPriceCache.district.ilike(d_canon)).first()
            if cached_m and cached_m.commodities_json:
                rows = json.loads(cached_m.commodities_json)
                district_markets = sorted({str(r.get("market") or "").strip() for r in rows if str(r.get("market") or "").strip()})
            if not district_markets:
                hist_m = (
                    db.query(MandiPriceHistory.market)
                    .filter(MandiPriceHistory.district == d_canon)
                    .distinct()
                    .limit(30)
                    .all()
                )
                district_markets = sorted({str(r[0]).strip() for r in hist_m if r and r[0]})
    except Exception:
        district_markets = []

    acres_val = float(farm.land_area_acres) if (farm and farm.land_area_acres is not None) else None
    ha_val = round(acres_val * 0.404686, 2) if acres_val is not None else None

    return {
        "id": user.id,
        "phone": user.phone,
        "name": user.name,
        "role": user.role,
        "district": raw_dist or d_meta.get("name", ""),
        "taluka": user.taluka or "",
        "village": getattr(user, "village", None) or "",
        "preferred_language": user.preferred_language or "mr",
        "created_at": user.created_at.isoformat() if user.created_at else None,
        "crops": crops,
        "district_markets": district_markets,
        "farm": {
            "id": farm.id if farm else None,
            "farm_name": (farm.farm_name or "") if farm else "",
            "land_area_acres": acres_val,
            "land_area_hectares": ha_val,
            "soil_type": (farm.soil_type or "") if farm else "",
            "irrigation_source": (farm.irrigation_source or "") if farm else "",
            "cropping_season": (getattr(farm, "cropping_season", None) or "") if farm else "",
            "preferred_apmc": (getattr(farm, "preferred_apmc", None) or "") if farm else "",
        },
        "farm_options": {
            "soil_types": [
                {"value": o["value"], "label": o.get(resolved_lang) or o["en"]}
                for o in _PROFILE_SOIL_OPTIONS
            ],
            "irrigation_sources": [
                {"value": o["value"], "label": o.get(resolved_lang) or o["en"]}
                for o in _PROFILE_IRRIGATION_OPTIONS
            ],
            "seasons": [
                {"value": o["value"], "label": o.get(resolved_lang) or o["en"]}
                for o in _PROFILE_SEASON_OPTIONS
            ],
        },
        "regional_desk": {
            "district_label": d_meta.get(f"name_{resolved_lang}") or d_meta.get("name", raw_dist),
            "agro_zone": (agro.get("agro_zone") or {}).get(resolved_lang) or (agro.get("agro_zone") or {}).get("en", ""),
            "recommended_soil": (agro.get("dominant_soil") or {}).get(resolved_lang) or (agro.get("dominant_soil") or {}).get("en", ""),
            "recommended_crops": recommended_crops,
            "kvk_helpline": "1800-180-1551" if raw_dist else "",
        },
        "supported_crops": supported_crops,
    }


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(user_in: UserRegister, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(request, "register")
    existing_user = db.query(User).filter(User.phone == user_in.phone).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A user with this mobile number is already registered"
        )

    new_user = User(
        phone=user_in.phone,
        name=user_in.name,
        hashed_password=get_password_hash(user_in.password),
        role="farmer",  # Enforce non-privileged role on public self-registration
        is_active=True,
        must_change_password=False,
        district=user_in.district or "Pune",
        taluka=user_in.taluka or "Haveli",
        village=(user_in.village or "").strip() or None,
        preferred_language=user_in.preferred_language or "mr"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Create associated farm profile
    farm = Farm(
        user_id=new_user.id,
        farm_name=f"{new_user.name}'s Farm",
        active_crops_json=json.dumps(user_in.crops or ["Grape", "Tomato"], ensure_ascii=False)
    )
    db.add(farm)
    db.commit()

    token = create_access_token({"sub": new_user.phone, "role": new_user.role, "uid": new_user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user_response(new_user, db)
    }

@router.post("/login", response_model=TokenResponse)
def login(user_in: UserLogin, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(request, "login")
    raw_ident = (user_in.identifier or user_in.phone or "").strip()
    if not raw_ident:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Please provide a mobile number or official email address.",
        )

    if "@" in raw_ident:
        user = db.query(User).filter(func.lower(User.email) == raw_ident.lower()).first()
    else:
        normalized_phone = re.sub(r"^\+91", "", raw_ident.replace(" ", ""))
        user = db.query(User).filter(User.phone == normalized_phone).first()

    if not user or not verify_password(user_in.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid credentials. Check your mobile/email and password."
        )

    if getattr(user, "is_active", True) is False:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account has been deactivated. Contact the KrishiMitra Administrator."
        )

    if user_in.expected_role and user.role != user_in.expected_role:
        role_labels = {"farmer": "Farmer", "officer": "Extension Officer", "admin": "Administrator"}
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This account is registered as {role_labels.get(user.role, user.role)}. Please switch to the matching sign-in tab."
        )

    token = create_access_token({"sub": user.phone, "role": user.role, "uid": user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user_response(user, db)
    }

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(require_current_user), db: Session = Depends(get_db)):
    return _serialize_user_response(current_user, db)


@router.get("/profile")
def get_full_profile(
    lang: Optional[str] = Query(None),
    accept_language: Optional[str] = Header(None),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    resolved_lang = lang if lang in ("mr", "hi", "en") else (
        "mr" if (accept_language or "").lower().startswith("mr")
        else ("hi" if (accept_language or "").lower().startswith("hi") else "en")
    )
    return _build_full_profile_payload(current_user, db, resolved_lang)


@router.put("/profile")
def update_profile(
    profile_in: UserProfileUpdate,
    lang: Optional[str] = Query(None),
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Updates logged-in farmer's personal details, location (district/taluka/village), and farm profile."""
    if profile_in.name and profile_in.name.strip():
        current_user.name = profile_in.name.strip()
    if profile_in.district is not None and profile_in.district.strip():
        current_user.district = profile_in.district.strip()
    if profile_in.taluka is not None:
        current_user.taluka = profile_in.taluka.strip()
    if profile_in.village is not None:
        current_user.village = profile_in.village.strip() or None
    if profile_in.preferred_language in ("mr", "hi", "en"):
        current_user.preferred_language = profile_in.preferred_language

    farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
    has_farm_payload = any(
        val is not None
        for val in (
            profile_in.crops,
            profile_in.farm_name,
            profile_in.land_area_acres,
            profile_in.soil_type,
            profile_in.irrigation_source,
            profile_in.cropping_season,
            profile_in.preferred_apmc,
        )
    )
    if not farm and (current_user.role == "farmer" or has_farm_payload):
        farm = Farm(
            user_id=current_user.id,
            farm_name=f"{current_user.name}'s Farm",
        )
        db.add(farm)

    if farm:
        if profile_in.crops is not None:
            clean_crops = [c.strip() for c in profile_in.crops if isinstance(c, str) and c.strip()]
            farm.active_crops_json = json.dumps(clean_crops, ensure_ascii=False)
        if profile_in.farm_name is not None and profile_in.farm_name.strip():
            farm.farm_name = profile_in.farm_name.strip()
        if profile_in.land_area_acres is not None:
            farm.land_area_acres = float(profile_in.land_area_acres)
        if profile_in.soil_type is not None and profile_in.soil_type.strip():
            farm.soil_type = profile_in.soil_type.strip()
        if profile_in.irrigation_source is not None and profile_in.irrigation_source.strip():
            farm.irrigation_source = profile_in.irrigation_source.strip()
        if profile_in.cropping_season is not None:
            farm.cropping_season = profile_in.cropping_season.strip() or None
        if profile_in.preferred_apmc is not None:
            farm.preferred_apmc = profile_in.preferred_apmc.strip() or None

    db.commit()
    db.refresh(current_user)

    resolved_lang = lang if lang in ("mr", "hi", "en") else (current_user.preferred_language or "en")
    return _build_full_profile_payload(current_user, db, resolved_lang)


@router.post("/change-password")
def change_password(
    req: PasswordChangeRequest,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    if not verify_password(req.current_password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    current_user.hashed_password = get_password_hash(req.new_password)
    current_user.must_change_password = False
    db.commit()
    return {"status": "ok", "message": "Password updated successfully"}


@router.delete("/account")
def delete_my_account(
    req: AccountDeleteRequest,
    request: Request,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Permanently deletes the authenticated user's account and all linked farm/activity records in an atomic transaction."""
    _enforce_rate_limit(request, "delete_account", max_attempts=10)

    if req.confirm_text.strip().upper() != "DELETE":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please type DELETE to confirm permanent account deletion.",
        )

    if not verify_password(req.password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Incorrect password. Account deletion aborted.",
        )

    from server.app.models.chat import ChatSession, ChatMessage
    from server.app.models.consultation import ConsultationTicket, ConsultationMessage
    from server.app.models.disease import DiseaseScan
    from server.app.models.soil import SoilHealthRecord
    from server.app.models.recommendation import CropRecommendationRecord
    from server.app.models.advisory import OfficialAdvisory

    uid = current_user.id
    try:
        session_ids = [s.id for s in db.query(ChatSession.id).filter(ChatSession.user_id == uid).all()]
        deleted_chat_msgs = (
            db.query(ChatMessage).filter(ChatMessage.session_id.in_(session_ids)).delete(synchronize_session=False)
            if session_ids
            else 0
        )
        deleted_chat_sessions = (
            db.query(ChatSession).filter(ChatSession.user_id == uid).delete(synchronize_session=False)
        )

        ticket_ids = [
            t.id for t in db.query(ConsultationTicket.id).filter(ConsultationTicket.farmer_id == uid).all()
        ]
        if ticket_ids:
            deleted_ticket_msgs = (
                db.query(ConsultationMessage)
                .filter(
                    (ConsultationMessage.ticket_id.in_(ticket_ids)) | (ConsultationMessage.sender_id == uid)
                )
                .delete(synchronize_session=False)
            )
        else:
            deleted_ticket_msgs = (
                db.query(ConsultationMessage)
                .filter(ConsultationMessage.sender_id == uid)
                .delete(synchronize_session=False)
            )
        deleted_tickets = (
            db.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == uid).delete(synchronize_session=False)
        )
        db.query(ConsultationTicket).filter(ConsultationTicket.assigned_officer_id == uid).update(
            {"assigned_officer_id": None}, synchronize_session=False
        )

        deleted_crops = (
            db.query(CropRecommendationRecord)
            .filter(CropRecommendationRecord.user_id == uid)
            .delete(synchronize_session=False)
        )
        deleted_soil = (
            db.query(SoilHealthRecord).filter(SoilHealthRecord.user_id == uid).delete(synchronize_session=False)
        )
        deleted_scans = db.query(DiseaseScan).filter(DiseaseScan.user_id == uid).delete(synchronize_session=False)
        deleted_farms = db.query(Farm).filter(Farm.user_id == uid).delete(synchronize_session=False)

        db.query(OfficialAdvisory).filter(OfficialAdvisory.created_by == uid).update(
            {"created_by": None}, synchronize_session=False
        )

        db.query(User).filter(User.id == uid).delete(synchronize_session=False)
        db.commit()
    except HTTPException:
        db.rollback()
        raise
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to delete account cleanly. No data was modified.",
        )

    return {
        "status": "deleted",
        "user_id": uid,
        "message": "Your account and all associated farm records have been permanently deleted.",
        "deleted_records": {
            "farms": deleted_farms,
            "disease_scans": deleted_scans,
            "soil_records": deleted_soil,
            "crop_recommendations": deleted_crops,
            "chat_sessions": deleted_chat_sessions,
            "chat_messages": deleted_chat_msgs,
            "consultation_tickets": deleted_tickets,
            "consultation_messages": deleted_ticket_msgs,
        },
    }
