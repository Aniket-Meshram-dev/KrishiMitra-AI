import pytest
import io
from PIL import Image
from fastapi.testclient import TestClient
from server.app.main import app

client = TestClient(app)

def _create_sample_leaf():
    img = Image.new("RGB", (224, 224), color=(34, 139, 34))
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    return buf

def test_weather_multilingual():
    for lang, expected_district in [("mr", "नाशिक"), ("hi", "नासिक"), ("en", "Nashik")]:
        resp = client.get("/api/v1/weather-mandi/weather?district=Nashik", headers={"Accept-Language": lang})
        assert resp.status_code == 200
        data = resp.json()
        assert data["district"] == expected_district
        if data["is_live"]:
            assert len(data["forecast_7day"]) >= 5

def test_mandi_multilingual():
    for lang, expected_district in [("mr", "नाशिक"), ("hi", "नासिक"), ("en", "Nashik")]:
        resp = client.get("/api/v1/weather-mandi/mandi?district=Nashik", headers={"Accept-Language": lang})
        assert resp.status_code == 200
        data = resp.json()
        assert data["district"] == expected_district
        assert isinstance(data["commodities"], list)

def test_schemes_multilingual():
    for lang in ["mr", "hi", "en"]:
        resp = client.get("/api/v1/schemes", headers={"Accept-Language": lang})
        assert resp.status_code == 200
        data = resp.json()
        assert data["total"] >= 5
        for s in data["schemes"]:
            assert s["name"]
            assert s["benefits"]
            assert s["department"]

def test_crop_recommendation_multilingual():
    payload = {
        "nitrogen": 85.0,
        "phosphorus": 45.0,
        "potassium": 40.0,
        "temperature": 27.5,
        "humidity": 68.0,
        "ph": 6.8,
        "rainfall": 180.0
    }
    for lang in ["mr", "hi", "en"]:
        resp = client.post("/api/v1/recommendation/crop", json=payload, headers={"Accept-Language": lang})
        assert resp.status_code == 200
        data = resp.json()
        assert "display_name" in data
        assert "agronomic_advice" in data
        assert len(data["rankings"]) > 0

def test_fertilizer_multilingual():
    payload = {
        "crop": "Tomato",
        "growth_stage": "vegetative",
        "nitrogen": 40.0,
        "phosphorus": 20.0,
        "potassium": 150.0
    }
    for lang in ["mr", "hi", "en"]:
        resp = client.post("/api/v1/recommendation/fertilizer", json=payload, headers={"Accept-Language": lang})
        assert resp.status_code == 200
        data = resp.json()
        assert len(data["fertilizer_plan"]) > 0

def test_chat_multilingual():
    queries = {
        "mr": "द्राक्षांवर भुरी रोगाचे नियंत्रण कसे करावे?",
        "hi": "अंगूर में भूरी रोग का नियंत्रण कैसे करें?",
        "en": "How to manage powdery mildew in grapes?"
    }
    for lang, q in queries.items():
        resp = client.post("/api/v1/chat/query", json={"message": q, "language": lang, "crop_context": "Grape"})
        assert resp.status_code == 200
        data = resp.json()
        assert data["refused"] is False
        assert len(data["sources"]) > 0
        assert data["reply"]

def test_soil_card_calculate_multilingual():
    payload = {
        "nitrogen_kg_ha": 210.0,
        "phosphorus_kg_ha": 16.5,
        "potassium_kg_ha": 295.0,
        "ph": 7.6,
        "ec": 0.45,
        "organic_carbon_percent": 0.48,
        "is_example": False
    }
    for lang in ["mr", "hi", "en"]:
        resp = client.post("/api/v1/soil-card/calculate", json=payload, headers={"Accept-Language": lang})
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "success"
        assert len(data["recommended_amendments"]) > 0
        assert len(data["suggested_crops"]) > 0

def test_disease_detection_multilingual_rejection():
    # Test non-leaf image rejection message in mr, hi, en
    flat_buf = io.BytesIO()
    Image.new("RGB", (200, 200), (0, 0, 255)).save(flat_buf, format="JPEG")
    flat_buf.seek(0)

    for lang, expected_snippet in [
        ("mr", "पानाचे स्पष्ट छायाचित्र नाही"),
        ("hi", "स्पष्ट पत्ती का चित्र नहीं"),
        ("en", "Not a clear leaf image")
    ]:
        flat_buf.seek(0)
        resp = client.post(
            "/api/v1/disease/detect",
            files={"file": ("blue.jpg", flat_buf, "image/jpeg")},
            data={"crop_hint": "Tomato", "lang": lang}
        )
        assert resp.status_code == 200
        data = resp.json()
        assert data["status"] == "rejected"
        assert expected_snippet in data["message"]
