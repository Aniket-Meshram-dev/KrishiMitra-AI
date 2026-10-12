import os
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from server.app.core.config import settings

db_url = settings.DATABASE_URL or os.getenv("DATABASE_URL", "sqlite:///./krishimitra.db")

if db_url.startswith("postgresql://") or db_url.startswith("postgres://"):
    if db_url.startswith("postgresql://"):
        db_url = db_url.replace("postgresql://", "postgresql+psycopg2://", 1)
    elif db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql+psycopg2://", 1)
    connect_args = {}
elif "sqlite" in db_url:
    connect_args = {"check_same_thread": False}
else:
    connect_args = {}

engine = create_engine(
    db_url,
    connect_args=connect_args,
    pool_pre_ping=True,
    pool_recycle=300,
    echo=False
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
