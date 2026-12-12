import json
from collections import defaultdict, deque
import os
import threading
import time
from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.core.security import verify_password, get_password_hash, create_access_token, decode_access_token
from server.app.models.user import User, Farm
from server.app.schemas.auth import UserRegister, UserLogin, TokenResponse, UserResponse, UserProfileUpdate
from fastapi.security import OAuth2PasswordBearer
from typing import Deque, Dict, Optional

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
    return user

def require_current_user(user: Optional[User] = Depends(get_current_user)) -> User:
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication token is missing or expired"
        )
    return user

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
        district=user_in.district or "Pune",
        taluka=user_in.taluka or "Haveli",
        preferred_language=user_in.preferred_language or "mr"
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)

    # Create associated farm profile
    farm = Farm(
        user_id=new_user.id,
        farm_name=f"{new_user.name}'s Farm",
        active_crops_json=str(user_in.crops or ["Grape", "Tomato"])
    )
    db.add(farm)
    db.commit()

    token = create_access_token({"sub": new_user.phone, "role": new_user.role, "uid": new_user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": new_user
    }

@router.post("/login", response_model=TokenResponse)
def login(user_in: UserLogin, request: Request, db: Session = Depends(get_db)):
    _enforce_rate_limit(request, "login")
    user = db.query(User).filter(User.phone == user_in.phone).first()
    if not user or not verify_password(user_in.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid phone number or password"
        )

    token = create_access_token({"sub": user.phone, "role": user.role, "uid": user.id})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": user
    }

@router.get("/me", response_model=UserResponse)
def get_me(current_user: User = Depends(require_current_user)):
    return current_user


@router.put("/profile")
def update_profile(
    profile_in: UserProfileUpdate,
    current_user: User = Depends(require_current_user),
    db: Session = Depends(get_db),
):
    """Updates logged-in farmer's display name, location, preferred language, and active farm crops."""
    if profile_in.name and profile_in.name.strip():
        current_user.name = profile_in.name.strip()
    if profile_in.district is not None and profile_in.district.strip():
        current_user.district = profile_in.district.strip()
    if profile_in.taluka is not None:
        current_user.taluka = profile_in.taluka.strip()
    if profile_in.preferred_language in ("mr", "hi", "en"):
        current_user.preferred_language = profile_in.preferred_language

    clean_crops = None
    if profile_in.crops is not None:
        clean_crops = [c.strip() for c in profile_in.crops if isinstance(c, str) and c.strip()]
        farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
        if not farm:
            farm = Farm(
                user_id=current_user.id,
                farm_name=f"{current_user.name}'s Farm",
                active_crops_json=json.dumps(clean_crops, ensure_ascii=False),
            )
            db.add(farm)
        else:
            farm.active_crops_json = json.dumps(clean_crops, ensure_ascii=False)

    db.commit()
    db.refresh(current_user)

    return {
        "id": current_user.id,
        "phone": current_user.phone,
        "name": current_user.name,
        "role": current_user.role,
        "district": current_user.district,
        "taluka": current_user.taluka,
        "preferred_language": current_user.preferred_language,
        "crops": clean_crops if clean_crops is not None else [],
    }
