import os
import logging
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.orm import declarative_base, sessionmaker
from server.app.core.config import settings

logger = logging.getLogger("krishimitra.db")


def _normalize_db_url(raw_url: str) -> str:
    url = raw_url or "sqlite:///./krishimitra.db"
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg2://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    return url


db_url = _normalize_db_url(os.getenv("DATABASE_URL") or settings.DATABASE_URL)

if "sqlite" in db_url:
    connect_args = {"check_same_thread": False}
else:
    connect_args = {"connect_timeout": 8}

engine = create_engine(
    db_url,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=300,
    echo=False,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def init_db() -> bool:
    """Create missing tables & safely add newly introduced nullable columns at startup."""
    try:
        Base.metadata.create_all(bind=engine)
        insp = inspect(engine)
        for table in Base.metadata.sorted_tables:
            if not insp.has_table(table.name):
                continue
            existing_cols = {c["name"] for c in insp.get_columns(table.name)}
            for col in table.columns:
                if col.name not in existing_cols:
                    col_type = col.type.compile(dialect=engine.dialect)
                    with engine.begin() as conn:
                        conn.execute(text(f"ALTER TABLE {table.name} ADD COLUMN {col.name} {col_type}"))
                    logger.info(f"Migrated schema: added column {table.name}.{col.name} ({col_type})")
        # Safely backfill nullable boolean flags added to existing users tables
        if insp.has_table("users"):
            user_cols = {c["name"] for c in insp.get_columns("users")}
            with engine.begin() as conn:
                if "is_active" in user_cols:
                    conn.execute(text("UPDATE users SET is_active = TRUE WHERE is_active IS NULL"))
                if "must_change_password" in user_cols:
                    conn.execute(text("UPDATE users SET must_change_password = FALSE WHERE must_change_password IS NULL"))
        logger.info("Database schema verified successfully.")
        return True
    except Exception as exc:
        logger.warning(f"Database initialization skipped/deferred: {exc}")
        return False


def seed_root_admin() -> bool:
    """Create initial Root Administrator from environment settings if no admin exists yet."""
    admin_password = (settings.ADMIN_PASSWORD or "").strip()
    admin_email = (settings.ADMIN_EMAIL or "").strip().lower() or None
    raw_phone = (settings.ADMIN_PHONE or "").strip().replace(" ", "")
    if raw_phone.startswith("+91"):
        raw_phone = raw_phone[3:]
    admin_phone = raw_phone or None

    if not admin_password or (not admin_email and not admin_phone):
        return False

    from server.app.models.user import User
    from server.app.core.security import get_password_hash
    from sqlalchemy import func

    db = SessionLocal()
    try:
        existing_admin = db.query(User).filter(User.role == "admin").first()
        if existing_admin:
            updated = False
            if admin_email and not existing_admin.email:
                existing_admin.email = admin_email
                updated = True
            if existing_admin.is_active is None:
                existing_admin.is_active = True
                updated = True
            if updated:
                db.commit()
            return False

        # Ensure target email or phone doesn't collide with another user
        if admin_phone and db.query(User).filter(User.phone == admin_phone).first():
            return False
        if admin_email and db.query(User).filter(func.lower(User.email) == admin_email).first():
            return False

        resolved_phone = admin_phone or "9000000001"
        if db.query(User).filter(User.phone == resolved_phone).first():
            return False

        root_admin = User(
            name=(settings.ADMIN_NAME or "KrishiMitra Administrator").strip(),
            phone=resolved_phone,
            email=admin_email,
            hashed_password=get_password_hash(admin_password),
            role="admin",
            department_id="HQ-ADMIN-01",
            is_active=True,
            must_change_password=False,
            district="Pune",
            taluka="Haveli",
            preferred_language="en",
        )
        db.add(root_admin)
        db.commit()
        logger.info("Seeded initial Root Administrator account from environment configuration.")
        return True
    except Exception as exc:
        db.rollback()
        logger.warning(f"Root Administrator seeding skipped: {exc}")
        return False
    finally:
        db.close()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
