from fastapi.testclient import TestClient
from server.app.main import app
from server.ml_engine.disease_detector.labels import get_localized_disease_details

client = TestClient(app)


def test_all_36_maharashtra_districts():
    resp = client.get("/api/v1/weather-mandi/districts")
    assert resp.status_code == 200
    data = resp.json()
    assert data["total"] == 36
    names = {d["key"] for d in data["districts"]}
    assert "nashik" in names
    assert "chhatrapati sambhajinagar" in names
    assert "gadchiroli" in names


def test_district_alias_weather_resolution():
    resp = client.get("/api/v1/weather-mandi/weather?district=Aurangabad&lang=en")
    assert resp.status_code == 200
    assert "Sambhajinagar" in resp.json()["district"]


def test_dynamic_fertilizer_changes_with_soil_npk():
    low_npk = {
        "crop": "Wheat",
        "growth_stage": "basal",
        "nitrogen": 20.0,
        "phosphorus": 10.0,
        "potassium": 15.0,
        "soil_type": "Black Soil",
    }
    high_npk = {
        "crop": "Wheat",
        "growth_stage": "basal",
        "nitrogen": 180.0,
        "phosphorus": 120.0,
        "potassium": 180.0,
        "soil_type": "Black Soil",
    }
    r1 = client.post("/api/v1/recommendation/fertilizer?lang=en", json=low_npk)
    r2 = client.post("/api/v1/recommendation/fertilizer?lang=en", json=high_npk)
    assert r1.status_code == 200 and r2.status_code == 200
    g1 = r1.json()["nutrient_gap_kg_per_acre"]
    g2 = r2.json()["nutrient_gap_kg_per_acre"]
    assert g1["N"] > g2["N"]
    assert g1["P2O5"] > g2["P2O5"]


def test_30_crop_recommendation_includes_new_crops():
    # Wheat profile (cool temp, moderate rain)
    resp = client.post(
        "/api/v1/recommendation/crop?lang=mr",
        json={
            "nitrogen": 95,
            "phosphorus": 50,
            "potassium": 40,
            "temperature": 18,
            "humidity": 52,
            "ph": 7.0,
            "rainfall": 65,
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["top_crop"] == "wheat"
    assert "गहू" in data["display_name"]


def test_soil_health_score_micronutrients_and_prefill():
    resp = client.post(
        "/api/v1/soil-card/calculate?lang=mr",
        json={
            "nitrogen_kg_ha": 190.0,
            "phosphorus_kg_ha": 15.0,
            "potassium_kg_ha": 240.0,
            "ph": 7.2,
            "ec": 0.4,
            "organic_carbon_percent": 0.42,
            "sulphur_ppm": 7.5,
            "zinc_ppm": 0.4,
            "iron_ppm": 3.5,
            "boron_ppm": 0.3,
            "district": "Pune",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "success"
    assert 10 <= data["soil_health_score"] <= 100
    assert len(data["micronutrient_status"]) == 4
    assert data["crop_reco_prefill"]["district"] == "Pune"


def test_mandi_real_trend_from_history():
    resp = client.get("/api/v1/weather-mandi/mandi?district=Nashik&lang=en")
    assert resp.status_code == 200
    data = resp.json()
    assert "Lasalgaon" in data.get("available_markets", [])
    commodities = data["commodities"]
    onion = next((c for c in commodities if c["raw_crop"] == "Onion"), None)
    assert onion is not None
    assert onion["prev_modal_price"] == 2000
    assert onion["change_pct"] == 10.0
    assert onion["trend"] == "up"


def test_mandi_market_filter():
    resp = client.get("/api/v1/weather-mandi/mandi?district=Nashik&market=Lasalgaon&lang=en")
    assert resp.status_code == 200
    data = resp.json()
    assert len(data["commodities"]) >= 1
    assert all(c["market"] == "Lasalgaon" for c in data["commodities"])


def test_weather_offline_no_fake_numbers(monkeypatch):
    from server.app.api.v1 import weather_mandi as wm

    wm._WEATHER_CACHE.clear()
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_openweather_fallback", lambda *a, **k: None)

    resp = client.get("/api/v1/weather-mandi/weather?district=Satara&lang=en&force_refresh=true")
    assert resp.status_code == 200
    data = resp.json()
    assert data["is_live"] is False
    assert data["current"] is None
    assert data["forecast_7day"] == []
    assert data["hourly_24h"] == []
    assert data["agro_alerts"] is None


def test_weather_gps_nearest_district(monkeypatch):
    from server.app.api.v1 import weather_mandi as wm

    wm._WEATHER_CACHE.clear()
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_openweather_fallback", lambda *a, **k: None)

    resp = client.get("/api/v1/weather-mandi/weather?district=Nashik&lat=18.52&lon=73.85&lang=en&force_refresh=true")
    assert resp.status_code == 200
    assert resp.json()["district"] == "Pune"


def test_agmarknet_live_spellings_resolve():
    from server.app.core.maharashtra_districts import resolve_district_key

    assert resolve_district_key("Amarawati") == "amravati"
    assert resolve_district_key("Chattrapati Sambhajinagar") == "chhatrapati sambhajinagar"
    assert resolve_district_key("Ahilyanagar") == "ahmednagar"
    assert resolve_district_key("Gondiya") == "gondia"


def test_trilingual_disease_details():
    mr = get_localized_disease_details("Tomato___Early_blight", "mr")
    hi = get_localized_disease_details("Tomato___Early_blight", "hi")
    en = get_localized_disease_details("Tomato___Early_blight", "en")
    assert mr["symptoms"] != en["symptoms"]
    assert hi["symptoms"] != en["symptoms"]
    assert mr["chemical_treatment"] != hi["chemical_treatment"]


def test_soil_card_no_fake_ec_oc_or_amendment_defaults():
    resp = client.post(
        "/api/v1/soil-card/calculate?lang=en",
        json={
            "nitrogen_kg_ha": 320.0,
            "phosphorus_kg_ha": 30.0,
            "potassium_kg_ha": 200.0,
            "ph": 7.0,
            "district": "Nashik",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    ev = data["extracted_values"]
    assert ev["ec"] is None
    assert ev["organic_carbon_percent"] is None
    assert data["soil_rating"]["ec"] == "Not measured"
    assert data["soil_rating"]["organic_carbon"] == "Not measured"
    assert isinstance(data["score_breakdown"], list)
    assert len(data["score_breakdown"]) == 4  # N, P, K, pH only — zero fake OC/EC items
    assert not any("Vermicompost" in a for a in data["recommended_amendments"])


def test_soil_ocr_devanagari_and_unit_labels():
    from server.ml_engine.ocr_engine.parser import soil_card_parser

    raw_text = (
        "Card No: SHC-MH-2026-8812\n"
        "Available Nitrogen (kg/ha): २४५.५\n"
        "Phosphorus (P2O5) kg/ha 18.2\n"
        "Potassium (K) kg/ha: 260\n"
        "Soil pH (1:2.5): ७.१\n"
        "Sulphur (ppm): 8.5\n"
    )
    vals = soil_card_parser._extract_from_text(raw_text)
    assert vals["nitrogen_kg_ha"] == 245.5
    assert vals["phosphorus_kg_ha"] == 18.2
    assert vals["potassium_kg_ha"] == 260.0
    assert vals["ph"] == 7.1
    assert vals["sulphur_ppm"] == 8.5


def test_crop_recommendation_season_and_rainfed_filter():
    # High N, high rainfall, warm temp normally leans Rice/Sugarcane/Papaya — rainfed + rabi must filter them out
    resp = client.post(
        "/api/v1/recommendation/crop?lang=en",
        json={
            "nitrogen": 90,
            "phosphorus": 40,
            "potassium": 40,
            "temperature": 26,
            "humidity": 75,
            "ph": 6.8,
            "rainfall": 220,
            "season": "rabi",
            "irrigation": "rainfed",
        },
    )
    assert resp.status_code == 200
    data = resp.json()
    ranked_crops = {r["crop"] for r in data["rankings"]}
    assert "sugarcane" not in ranked_crops
    assert "rice" not in ranked_crops
    assert "apple" not in ranked_crops


def test_fertilizer_bags_and_unit_consistency():
    # Soil Health raw kg/ha (180, 16, 240) and its normalized index (54, 32, 84) must compute equivalent gaps
    r_ha = client.post(
        "/api/v1/recommendation/fertilizer?lang=en",
        json={
            "crop": "Cotton",
            "growth_stage": "basal",
            "nitrogen": 180.0,
            "phosphorus": 16.0,
            "potassium": 240.0,
            "input_unit": "kg_ha",
        },
    )
    r_idx = client.post(
        "/api/v1/recommendation/fertilizer?lang=en",
        json={
            "crop": "Cotton",
            "growth_stage": "basal",
            "nitrogen": 54.0,
            "phosphorus": 32.0,
            "potassium": 84.0,
            "input_unit": "index",
        },
    )
    assert r_ha.status_code == 200 and r_idx.status_code == 200
    d_ha = r_ha.json()
    d_idx = r_idx.json()
    assert d_ha["nutrient_gap_kg_per_acre"] == d_idx["nutrient_gap_kg_per_acre"]
    assert any("bags" in (dose.get("bags_label") or "") for dose in d_ha["fertilizer_plan"])


def test_register_prevents_admin_escalation_and_stats():
    import uuid
    uniq_phone = f"99{str(uuid.uuid4().int)[:8]}"
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "phone": uniq_phone,
            "name": "Test Farmer",
            "password": "Password123!",
            "role": "admin",
            "district": "Pune",
        },
    )
    assert resp.status_code == 201
    assert resp.json()["user"]["role"] == "farmer"

    stats = client.get("/api/v1/public/stats").json()
    assert stats["districts_covered"] == 36
    assert stats["supported_crops"] == 30


def test_health_reports_model_and_thresholds():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["disease_classes"] == 66
    assert data["disease_model_status"] == "trained_pytorch_model_loaded"


def test_disease_roi_and_affected_area_estimation():
    import io
    import numpy as np
    from PIL import Image
    from server.ml_engine.disease_detector.predictor import disease_predictor

    # Synthesize a green leaf on dark neutral soil with a yellow/amber lesion patch
    arr = np.full((240, 240, 3), [55, 45, 42], dtype=np.uint8)
    arr[40:200, 50:190] = [40, 145, 45]     # Healthy green leaf body
    arr[80:130, 90:145] = [185, 165, 35]    # Yellow/amber diseased lesion (~12% of leaf)
    pil = Image.fromarray(arr)
    roi, affected_pct = disease_predictor._extract_leaf_roi_and_severity(pil)
    assert roi.size[0] < 240 or roi.size[1] < 240  # Tight ROI cropped out soil background
    assert 5.0 <= affected_pct <= 60.0
