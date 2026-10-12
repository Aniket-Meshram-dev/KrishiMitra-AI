"""
Development-Only Demo User Seeding Script — KrishiMitra AI
Creates one Farmer, one Agricultural Extension Officer, and one Administrator for development & viva demo.

CRITICAL SAFETY RULE:
This script strictly refuses execution when ENV=production or ENVIRONMENT=production.
These credentials are development/demo only and are never invoked during app startup.
"""

import os
import sys

# Ensure server root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from server.app.core.config import settings
from server.app.core.database import SessionLocal, Base, engine
from server.app.core.security import get_password_hash
from server.app.models.user import User, Farm


DEMO_USERS = [
    {
        "phone": "9876543210",
        "name": "Ramesh Patil",
        "password": "FarmerPassword123!",
        "role": "farmer",
        "district": "Nashik",
        "taluka": "Niphad",
        "preferred_language": "mr",
        "crops": ["Grape", "Tomato", "Onion"]
    },
    {
        "phone": "9876543211",
        "name": "Dr. Sunita Deshmukh",
        "password": "OfficerPassword123!",
        "role": "officer",
        "district": "Pune",
        "taluka": "Haveli",
        "preferred_language": "mr",
        "crops": []
    },
    {
        "phone": "9876543212",
        "name": "System Administrator",
        "password": "AdminPassword123!",
        "role": "admin",
        "district": "Mumbai",
        "taluka": "Headquarters",
        "preferred_language": "en",
        "crops": []
    }
]


def seed_demo_users():
    # 1. Environment Safety Check
    env_mode = os.getenv("ENV", os.getenv("ENVIRONMENT", "development")).lower()
    if env_mode == "production":
        print("[ABORT] Refusing to run seed_demo_users.py in PRODUCTION environment.")
        print("Demo seeding is restricted strictly to local development and viva test environments.")
        sys.exit(1)

    print("=" * 65)
    print(f"KrishiMitra AI: Seeding Local Demo Users (Environment: {env_mode})")
    print("=" * 65)

    # Ensure tables exist
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()
    try:
        created_count = 0
        existing_count = 0

        for u_data in DEMO_USERS:
            existing = db.query(User).filter(User.phone == u_data["phone"]).first()
            if existing:
                print(f" -> User {u_data['phone']} ({u_data['role']}) already exists. Updating credentials...")
                existing.name = u_data["name"]
                existing.hashed_password = get_password_hash(u_data["password"])
                existing.role = u_data["role"]
                existing.district = u_data["district"]
                existing.taluka = u_data["taluka"]
                existing_count += 1
            else:
                new_user = User(
                    phone=u_data["phone"],
                    name=u_data["name"],
                    hashed_password=get_password_hash(u_data["password"]),
                    role=u_data["role"],
                    district=u_data["district"],
                    taluka=u_data["taluka"],
                    preferred_language=u_data["preferred_language"]
                )
                db.add(new_user)
                db.flush()

                if u_data["role"] == "farmer":
                    farm = Farm(
                        user_id=new_user.id,
                        farm_name=f"{new_user.name}'s Vineyard & Plot",
                        land_area_acres=3.5,
                        soil_type="Medium Black Soil",
                        irrigation_source="Drip Irrigation (Well)",
                        active_crops_json=str(u_data["crops"])
                    )
                    db.add(farm)

                print(f" -> Created new demo user: {u_data['phone']} | Role: {u_data['role']} | Name: {u_data['name']}")
                created_count += 1

        db.commit()
        print("\n[SUCCESS] Seeding complete.")
        print(f"Created: {created_count} | Updated: {existing_count}")
        print("\nDevelopment Credentials Summary:")
        print("  1. Farmer:  Phone=9876543210  Password=FarmerPassword123!   Role=farmer")
        print("  2. Officer: Phone=9876543211  Password=OfficerPassword123!  Role=officer")
        print("  3. Admin:   Phone=9876543212  Password=AdminPassword123!    Role=admin")
        print("=" * 65)

    except Exception as exc:
        db.rollback()
        print(f"[ERROR] Database seeding failed: {exc}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_demo_users()
