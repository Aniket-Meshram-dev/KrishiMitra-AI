import pytest
from fastapi.testclient import TestClient
from server.app.main import app

client = TestClient(app)

def test_root():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "online"
    assert "Maharashtra" in data["region"]

def test_health():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "healthy"
    assert data["confidence_threshold"] == 0.90

def test_crop_recommendation():
    payload = {
        "nitrogen": 85.0,
        "phosphorus": 45.0,
        "potassium": 40.0,
        "temperature": 27.5,
        "humidity": 68.0,
        "ph": 6.8,
        "rainfall": 180.0
    }
    response = client.post("/api/v1/recommendation/crop", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "top_crop" in data
    assert "rankings" in data
    assert len(data["rankings"]) > 0

def test_rag_chat_grounded():
    payload = {
        "message": "द्राक्षांवर भुरी रोगाचे नियंत्रण कसे करावे?",
        "language": "mr",
        "crop_context": "Grape"
    }
    response = client.post("/api/v1/chat/query", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert "reply" in data
    assert data["refused"] is False
    assert len(data["sources"]) > 0

def test_rag_chat_refusal():
    # Out of domain query should be refused safely
    payload = {
        "message": "How do I fix an airplane jet engine in cold weather?",
        "language": "en"
    }
    response = client.post("/api/v1/chat/query", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["refused"] is True
    assert "Refusal for Safety" in data["reply"]

def test_rag_low_confidence_refusal():
    # Agricultural but completely unknown crop or ungrounded question
    from server.ml_engine.rag_knowledge.rag_engine import RAGEngine
    engine = RAGEngine()
    result = engine.query("How to grow arctic moss in permafrost tundra?", language="mr")
    assert result["refused"] is True
    assert result["confidence"] < 0.65
    assert "माहिती उपलब्ध नाही" in result["reply"] or "तज्ज्ञांचा सल्ला" in result["reply"]

def test_weather_and_mandi():
    resp_weather = client.get("/api/v1/weather-mandi/weather?district=Nashik")
    assert resp_weather.status_code == 200
    w_data = resp_weather.json()
    assert w_data["district"] == "Nashik"
    assert "spray_advisory" in w_data
    assert "data_source" in w_data
    assert "is_live" in w_data

    resp_mandi = client.get("/api/v1/weather-mandi/mandi?district=Nashik")
    assert resp_mandi.status_code == 200
    m_data = resp_mandi.json()
    assert isinstance(m_data["commodities"], list)
    # Database cache returns cached Agmarknet prices with is_live=False and Last updated label
    assert len(m_data["commodities"]) > 0
    assert m_data["is_live"] is False
    assert "Last updated:" in m_data["last_updated"]

    # Test an un-cached district returns empty commodities without hanging
    resp_empty = client.get("/api/v1/weather-mandi/mandi?district=NonExistentDistrict")
    assert resp_empty.status_code == 200
    e_data = resp_empty.json()
    assert e_data["is_live"] is False
    assert len(e_data["commodities"]) == 0

def test_schemes():
    response = client.get("/api/v1/schemes")
    assert response.status_code == 200
    data = response.json()
    assert data["total"] > 0

def test_soil_card_ocr_unreadable_status():
    """Verify that unreadable cards return unreadable status without fabricated baseline values."""
    import io
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (200, 200), (255, 255, 255)).save(buf, format="JPEG")
    buf.seek(0)

    response = client.post(
        "/api/v1/soil-card/parse",
        files={"file": ("blank_card.jpg", buf, "image/jpeg")}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "unreadable"
    assert data["manual_entry_required"] is True
    assert "Could not read the card" in data["message"]
    assert data.get("example_values") is None

def test_soil_card_manual_calculate():
    """Verify that the manual entry calculation endpoint produces accurate ratings and fertilizer advice."""
    payload = {
        "nitrogen_kg_ha": 210.0,
        "phosphorus_kg_ha": 14.0,
        "potassium_kg_ha": 290.0,
        "ph": 7.4,
        "organic_carbon_percent": 0.45
    }
    response = client.post("/api/v1/soil-card/calculate", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "success"
    assert "Low" in data["soil_rating"]["nitrogen"] or "मध्यम" in data["soil_rating"]["nitrogen"] or "कमी" in data["soil_rating"]["nitrogen"]
    assert len(data["recommended_amendments"]) > 0

def test_disease_api_ood_rejection():
    """Verify that non-leaf images uploaded to /api/v1/disease/detect are rejected by OOD guard."""
    import io
    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (224, 224), (0, 0, 255)).save(buf, format="JPEG")
    buf.seek(0)

    response = client.post(
        "/api/v1/disease/detect",
        files={"file": ("blue_box.jpg", buf, "image/jpeg")},
        data={"crop_hint": "Tomato"}
    )
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "rejected"
    assert data["disease_name"] == "Not a clear leaf image"
    assert data["message"] == "Not a clear leaf image, please retake"
    assert data["is_uncertain"] is True

