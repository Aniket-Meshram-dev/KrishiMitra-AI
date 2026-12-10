import json
import os
import tempfile
from datetime import datetime, timezone
import pytest

# Force isolated SQLite database for automated tests BEFORE importing app/database
_test_db_fd, _test_db_path = tempfile.mkstemp(prefix="krishimitra_test_", suffix=".db")
os.close(_test_db_fd)
os.environ["DATABASE_URL"] = f"sqlite:///{_test_db_path}"

from server.app.core.database import Base, engine, SessionLocal  # noqa: E402
from server.app.core.security import get_password_hash  # noqa: E402
from server.app.models.user import User  # noqa: E402
from server.app.models.mandi import MandiPriceCache, MandiPriceHistory  # noqa: E402


@pytest.fixture(scope="session", autouse=True)
def setup_test_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Seed test farmer for RBAC tests
        if not db.query(User).filter(User.phone == "7028143749").first():
            db.add(
                User(
                    phone="7028143749",
                    name="Test Farmer",
                    hashed_password=get_password_hash("TestPass123!"),
                    role="farmer",
                    district="Nashik",
                    preferred_language="mr",
                )
            )

        # Seed Nashik Mandi cache + multi-day history for offline cache & trend tests
        if not db.query(MandiPriceCache).filter(MandiPriceCache.district == "Nashik").first():
            sample_commodities = [
                {
                    "raw_crop": "Onion",
                    "crop": "Onion",
                    "variety": "Red",
                    "market": "Lasalgaon",
                    "arrival_date": "10/12/2026",
                    "min_price": 1800,
                    "max_price": 2600,
                    "modal_price": 2200,
                    "unit": "₹ / Quintal",
                    "trend": "up",
                    "change_pct": 10.0,
                },
                {
                    "raw_crop": "Tomato",
                    "crop": "Tomato",
                    "variety": "Hybrid",
                    "market": "Nashik",
                    "arrival_date": "10/12/2026",
                    "min_price": 1400,
                    "max_price": 2000,
                    "modal_price": 1700,
                    "unit": "₹ / Quintal",
                    "trend": "stable",
                    "change_pct": 0.0,
                },
            ]
            db.add(
                MandiPriceCache(
                    district="Nashik",
                    market="Nashik APMC Market",
                    record_count=len(sample_commodities),
                    last_api_arrival_date="10/12/2026",
                    commodities_json=json.dumps(sample_commodities),
                    updated_at=datetime.now(timezone.utc),
                )
            )
            db.add_all(
                [
                    MandiPriceHistory(
                        district="Nashik",
                        market="Lasalgaon",
                        commodity="Onion",
                        variety="Red",
                        arrival_date="09/12/2026",
                        min_price=1600,
                        max_price=2300,
                        modal_price=2000,
                    ),
                    MandiPriceHistory(
                        district="Nashik",
                        market="Lasalgaon",
                        commodity="Onion",
                        variety="Red",
                        arrival_date="10/12/2026",
                        min_price=1800,
                        max_price=2600,
                        modal_price=2200,
                    ),
                ]
            )
        db.commit()
    finally:
        db.close()

    yield
    engine.dispose()
    try:
        if os.path.exists(_test_db_path):
            os.remove(_test_db_path)
    except OSError:
        pass
