from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from server.app.core.database import get_db
from server.app.core.security import verify_password, get_password_hash, create_access_token, decode_access_token
from server.app.models.user import User, Farm
from server.app.schemas.auth import UserRegister, UserLogin, TokenResponse, UserResponse
from fastapi.security import OAuth2PasswordBearer
from typing import Optional

router = APIRouter(prefix="/auth", tags=["Authentication"])
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/login", auto_error=False)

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
def register(user_in: UserRegister, db: Session = Depends(get_db)):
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
def login(user_in: UserLogin, db: Session = Depends(get_db)):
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
