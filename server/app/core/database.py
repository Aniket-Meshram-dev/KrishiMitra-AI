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
        logger.info("Database schema verified successfully.")
        return True
    except Exception as exc:
        logger.warning(f"Database initialization skipped/deferred: {exc}")
        return False


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
