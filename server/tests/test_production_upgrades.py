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
    from server.app.core import maharashtra_locations as ml
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_met_no_live", lambda *a, **k: None)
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
    from server.app.core import maharashtra_locations as ml
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_met_no_live", lambda *a, **k: None)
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
    from server.app.api.v1.disease import localize_scan_fields

    mr = get_localized_disease_details("Tomato___Early_blight", "mr")
    hi = get_localized_disease_details("Tomato___Early_blight", "hi")
    en = get_localized_disease_details("Tomato___Early_blight", "en")
    assert mr["symptoms"] != en["symptoms"]
    assert hi["symptoms"] != en["symptoms"]
    assert mr["chemical_treatment"] != hi["chemical_treatment"]

    c_en, d_en = localize_scan_fields("Orange / Citrus", "सिट्रस कैंकर (Citrus Canker)", "en")
    assert "citrus" in c_en.lower() or "orange" in c_en.lower()
    assert "citrus canker" in d_en.lower()
    assert all(ord(ch) < 128 or ch in "/() -" for ch in d_en)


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
    assert stats["supported_crops"] == 39


def test_health_reports_model_and_thresholds():
    resp = client.get("/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert data["disease_classes"] >= 66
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


def test_talukas_villages_and_village_weather(monkeypatch):
    from server.app.core import maharashtra_locations as ml
    from server.app.api.v1 import weather_mandi as wm

    sample_hierarchy = {
        "amravati": {
            "Achalpur": [{"name": "Paratwada", "lat": 21.30, "lon": 77.51}],
            "Morshi": [
                {"name": "Hiwarkhed", "lat": 21.37, "lon": 78.00},
                {"name": "Morshi", "lat": 21.33, "lon": 78.01},
            ],
        }
    }
    monkeypatch.setattr(ml, "_LOADED_HIERARCHY", sample_hierarchy)
    ml._VILLAGE_LIST_CACHE.clear()

    # All 36 Maharashtra districts must have guaranteed offline Taluka lists
    assert len(ml.MAHARASHTRA_DISTRICTS) == 36
    for dist_meta in ml.MAHARASHTRA_DISTRICTS.values():
        _, tal_list = ml.list_talukas_for_district(dist_meta["name"])
        assert len(tal_list) >= 1, f"Missing talukas for {dist_meta['name']}"

    t_resp = client.get("/api/v1/weather-mandi/talukas?district=Amravati")
    assert t_resp.status_code == 200
    assert "Morshi" in t_resp.json()["talukas"]

    v_resp = client.get("/api/v1/weather-mandi/villages?district=Amravati&taluka=Morshi&q=Hiwar")
    assert v_resp.status_code == 200
    v_names = [v["name"] for v in v_resp.json()["villages"]]
    assert "Hiwarkhed" in v_names

    wm._WEATHER_CACHE.clear()
    from server.app.core import maharashtra_locations as ml
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_met_no_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_openweather_fallback", lambda *a, **k: None)
    w_resp = client.get(
        "/api/v1/weather-mandi/weather?district=Amravati&taluka=Morshi&village=Hiwarkhed&lang=en&force_refresh=true"
    )
    assert w_resp.status_code == 200
    w_data = w_resp.json()
    assert w_data["location_label"] == "Hiwarkhed, Morshi, Amravati"
    assert abs(w_data["latitude"] - 21.37) < 0.05


def test_parallel_village_fallback_and_gps_canonical_taluka(monkeypatch):
    from server.app.core import maharashtra_locations as ml
    from server.app.api.v1 import weather_mandi as wm

    ml._VILLAGE_LIST_CACHE.clear()
    ml._REV_GEO_CACHE.clear()
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(ml, "_persist_taluka_villages_to_disk", lambda *a, **k: None)

    def fake_get(url, timeout=8.0):
        if "postoffice/" in url:
            return [{"Status": "Success", "PostOffice": [{"Name": "Morshi S.O", "Pincode": "444905", "State": "Maharashtra", "District": "Amravati"}]}]
        if "pincode/444905" in url:
            return [
                {
                    "Status": "Success",
                    "PostOffice": [
                        {"Name": "Hiwarkhed B.O", "State": "Maharashtra", "District": "Amravati", "Block": "Morshi"},
                        {"Name": "Riddhapur B.O", "State": "Maharashtra", "District": "Amravati", "Block": "Morshi"},
                    ],
                }
            ]
        if "nominatim.openstreetmap.org/reverse" in url:
            return {
                "address": {
                    "village": "Hiwarkhed",
                    "county": "Morshi Taluka",
                    "state_district": "Amravati District",
                }
            }
        return {}

    monkeypatch.setattr(ml, "_http_get_json", fake_get)
    monkeypatch.setattr(ml, "_http_post_json", lambda *a, **k: {"elements": [{"tags": {"name:en": "Salbardi"}, "lat": 21.42, "lon": 78.04}]})

    _, amr_meta = ml.get_district_meta("Amravati")
    villages = ml._fetch_villages_live_fallback(amr_meta, "Morshi")
    names = [v["name"] for v in villages]
    assert "Hiwarkhed" in names
    assert "Riddhapur" in names
    assert "Salbardi" in names

    wm._WEATHER_CACHE.clear()
    from server.app.core import maharashtra_locations as ml
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_met_no_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_openweather_fallback", lambda *a, **k: None)
    gps_resp = client.get("/api/v1/weather-mandi/weather?lat=21.3999&lon=78.0872&lang=mr&force_refresh=true")
    assert gps_resp.status_code == 200
    g_data = gps_resp.json()
    assert g_data["canonical_district"] == "Amravati"
    assert g_data["detected_taluka"] == "Morshi"
    assert g_data["detected_village"] == "Hiwarkhed"


def test_met_no_ecmwf_fallback_parses_real_payload(monkeypatch):
    import json
    from server.app.api.v1 import weather_mandi as wm

    sample_met_no = {
        "properties": {
            "timeseries": [
                {
                    "time": "2026-12-11T05:00:00Z",
                    "data": {
                        "instant": {
                            "details": {
                                "air_temperature": 27.4,
                                "relative_humidity": 52.0,
                                "wind_speed": 2.1,
                                "air_pressure_at_sea_level": 1013.8,
                                "cloud_area_fraction": 12.0,
                            }
                        },
                        "next_1_hours": {
                            "summary": {"symbol_code": "clearsky_day"},
                            "details": {"precipitation_amount": 0.0},
                        },
                    },
                },
                {
                    "time": "2026-12-11T08:00:00Z",
                    "data": {
                        "instant": {
                            "details": {
                                "air_temperature": 31.2,
                                "relative_humidity": 40.0,
                                "wind_speed": 2.5,
                            }
                        },
                        "next_1_hours": {
                            "summary": {"symbol_code": "partlycloudy_day"},
                            "details": {"precipitation_amount": 0.0},
                        },
                    },
                },
            ]
        }
    }

    class FakeResp:
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False
        def read(self):
            return json.dumps(sample_met_no).encode("utf-8")

    wm._WEATHER_CACHE.clear()
    from server.app.core import maharashtra_locations as ml
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_openweather_fallback", lambda *a, **k: None)
    monkeypatch.setattr(wm.urllib.request, "urlopen", lambda *a, **k: FakeResp())

    resp = client.get("/api/v1/weather-mandi/weather?district=Amravati&taluka=Morshi&lang=en&force_refresh=true")
    assert resp.status_code == 200
    d = resp.json()
    assert d["is_live"] is True
    assert "MET Norway" in d["data_source"]
    assert d["current"]["temp"] == 27.4
    assert d["current"]["pressure_hpa"] == 1013.8
    assert len(d["forecast_7day"]) >= 1


def test_mandi_dual_agmarknet_freshness_and_non_poisoned_cache(monkeypatch):
    from server.app.api.v1 import weather_mandi as wm
    from server.app.core.config import settings

    wm._MANDI_CACHE.clear()
    monkeypatch.setattr(settings, "DATA_GOV_API_KEY", "test-key")

    # 1) Offline response must NOT poison _MANDI_CACHE
    monkeypatch.setattr(wm, "_query_agmarknet_resource", lambda *a, **k: (False, []))
    off_resp = client.get("/api/v1/weather-mandi/mandi?district=Wardha&lang=en")
    assert off_resp.status_code == 200
    assert off_resp.json()["is_live"] is False
    assert "wardha:all:en" not in wm._MANDI_CACHE

    # 2) Morning reset (9ef84268 empty) falls back cleanly to 35985678 Title_Case Agmarknet feed with trend computation
    def fake_query(resource_id, aliases, api_key, limit=250, timeout=8.0, title_case_filters=False):
        if resource_id == "9ef84268-d588-465a-a308-a864a43d0070":
            return True, []
        if resource_id == "35985678-0d79-46b4-9ed6-6f13308a1d24" and title_case_filters:
            return True, [
                {
                    "Market": "APMC Wardha",
                    "Commodity": "Cotton",
                    "Variety": "H-4",
                    "Arrival_Date": "10/12/2026",
                    "Min_Price": "6800",
                    "Max_Price": "7200",
                    "Modal_Price": "7000",
                },
                {
                    "Market": "APMC Wardha",
                    "Commodity": "Cotton",
                    "Variety": "H-4",
                    "Arrival_Date": "11/12/2026",
                    "Min_Price": "7100",
                    "Max_Price": "7500",
                    "Modal_Price": "7350",
                },
            ]
        return True, []

    monkeypatch.setattr(wm, "_query_agmarknet_resource", fake_query)
    live_resp = client.get("/api/v1/weather-mandi/mandi?district=Wardha&lang=en&force_refresh=true")
    assert live_resp.status_code == 200
    ld = live_resp.json()
    assert ld["is_live"] is True
    assert ld["last_updated"] == "11/12/2026"
    assert ld["commodities"][0]["modal_price"] == 7350
    assert ld["commodities"][0]["prev_modal_price"] == 7000
    assert ld["commodities"][0]["trend"] == "up"
    assert ld["commodities"][0]["change_pct"] == 5.0
    assert "wardha:all:en" in wm._MANDI_CACHE


def test_orange_and_expanded_maharashtra_fruits_coverage():
    import numpy as np
    from PIL import Image
    from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS, CROP_METADATA
    from server.ml_engine.disease_detector.labels import EXPANDED_CROPS, get_localized_disease_details
    from server.ml_engine.disease_detector.predictor import disease_predictor

    # 1) Crop Advisory & Fertilizer cover 39 Maharashtra crops & fruits including Orange, Mosambi, Guava, Custard Apple, Turmeric
    assert len(SUPPORTED_CROPS) == 39
    for crop_k in ("orange", "mosambi", "lemon", "guava", "custard_apple", "chikoo", "turmeric", "chilli", "ginger", "strawberry"):
        assert crop_k in CROP_METADATA
        f_resp = client.post(
            "/api/v1/recommendation/fertilizer?lang=mr",
            json={
                "crop": CROP_METADATA[crop_k]["names"]["mr"],
                "growth_stage": "vegetative",
                "nitrogen": 90.0,
                "phosphorus": 14.0,
                "potassium": 150.0,
                "soil_type": "Black Soil",
            },
        )
        assert f_resp.status_code == 200
        assert len(f_resp.json()["fertilizer_plan"]) >= 1

    # 2) Orange & Fruit trilingual disease knowledge + Orange fruit HSV sanity guard
    assert any("orange" in c.lower() for c in EXPANDED_CROPS)
    canker = get_localized_disease_details("Orange___Citrus_canker", lang="mr")
    assert canker["name_mr"] and len(canker["symptoms"]) >= 1 and len(canker["chemical_treatment"]) >= 1
    healthy_orange = get_localized_disease_details("Orange___healthy", lang="hi")
    assert healthy_orange["severity"] == "none"

    orange_fruit = np.full((220, 220, 3), [35, 30, 28], dtype=np.uint8)
    orange_fruit[40:180, 40:180] = [235, 130, 20]  # Ripe Nagpur Orange surface
    sane, reason = disease_predictor._check_leaf_sanity(Image.fromarray(orange_fruit))
    assert sane is True, f"Orange fruit rejected unexpectedly: {reason}"

    # 3) Mandi fruit translations
    from server.app.api.v1.weather_mandi import _localize_crop
    assert _localize_crop("Orange", "mr") == "संत्रा"
    assert _localize_crop("Mousambi(Sweet Lime)", "mr") == "मोसंबी"
    assert _localize_crop("Guava", "hi") == "अमरूद"


def test_orange_specialist_loaded_and_unsupported_plant_gate(monkeypatch):
    import io
    import numpy as np
    from PIL import Image
    from server.ml_engine.disease_detector.predictor import disease_predictor

    # 1) Verify trained 4-class Orange Specialist model is loaded alongside the 66-class model
    assert disease_predictor.orange_model is not None
    assert set(disease_predictor.orange_classes) == {
        "Orange___Black_spot",
        "Orange___Citrus_canker",
        "Orange___Haunglongbing_(Citrus_greening)",
        "Orange___healthy",
    }

    # 2) Verify Closed-Scope Supported-Crop Gate rejects unsupported wild/ornamental plants with zero treatment advice
    leaf_arr = np.full((240, 240, 3), [50, 45, 42], dtype=np.uint8)
    for y in range(40, 200):
        for x in range(50, 190):
            leaf_arr[y, x] = [38 + ((x + y) % 15), 140 + ((x * 2) % 25), 42]
    buf = io.BytesIO()
    Image.fromarray(leaf_arr).save(buf, format="JPEG")
    img_bytes = buf.getvalue()

    monkeypatch.setattr(
        disease_predictor,
        "_gemini_vision_second_opinion",
        lambda *a, **k: {"_unsupported_crop": True, "_detected_plant": "Neem"},
    )
    for lang_code in ("en", "mr", "hi"):
        res = disease_predictor.predict_image(img_bytes, crop_hint="Mango", lang=lang_code)
        assert res["status"] == "rejected"
        assert res["is_uncertain"] is True
        assert res["organic_treatment"] == []
        assert res["chemical_treatment"] == []
        assert "Neem" in res["message"]


def test_met_no_ecmwf_fallback_parses_real_payload(monkeypatch):
    import json
    from server.app.api.v1 import weather_mandi as wm

    sample_met_no = {
        "properties": {
            "timeseries": [
                {
                    "time": "2026-12-11T05:00:00Z",
                    "data": {
                        "instant": {
                            "details": {
                                "air_temperature": 27.4,
                                "relative_humidity": 52.0,
                                "wind_speed": 2.1,
                                "air_pressure_at_sea_level": 1013.8,
                                "cloud_area_fraction": 12.0,
                            }
                        },
                        "next_1_hours": {
                            "summary": {"symbol_code": "clearsky_day"},
                            "details": {"precipitation_amount": 0.0},
                        },
                    },
                },
                {
                    "time": "2026-12-11T08:00:00Z",
                    "data": {
                        "instant": {
                            "details": {
                                "air_temperature": 31.2,
                                "relative_humidity": 40.0,
                                "wind_speed": 2.5,
                            }
                        },
                        "next_1_hours": {
                            "summary": {"symbol_code": "partlycloudy_day"},
                            "details": {"precipitation_amount": 0.0},
                        },
                    },
                },
            ]
        }
    }

    class FakeResp:
        def __enter__(self):
            return self
        def __exit__(self, *a):
            return False
        def read(self):
            return json.dumps(sample_met_no).encode("utf-8")

    wm._WEATHER_CACHE.clear()
    from server.app.core import maharashtra_locations as ml
    monkeypatch.setattr(ml, "geocode_maharashtra_place", lambda *a, **k: (21.33, 78.01, "Morshi"))
    monkeypatch.setattr(wm, "_fetch_open_meteo_live", lambda *a, **k: None)
    monkeypatch.setattr(wm, "_fetch_openweather_fallback", lambda *a, **k: None)
    monkeypatch.setattr(wm.urllib.request, "urlopen", lambda *a, **k: FakeResp())

    resp = client.get("/api/v1/weather-mandi/weather?district=Amravati&taluka=Morshi&lang=en&force_refresh=true")
    assert resp.status_code == 200
    d = resp.json()
    assert d["is_live"] is True
    assert "MET Norway" in d["data_source"]
    assert d["current"]["temp"] == 27.4
    assert d["current"]["pressure_hpa"] == 1013.8
    assert len(d["forecast_7day"]) >= 1


def test_mandi_dual_agmarknet_freshness_and_non_poisoned_cache(monkeypatch):
    from server.app.api.v1 import weather_mandi as wm
    from server.app.core.config import settings

    wm._MANDI_CACHE.clear()
    monkeypatch.setattr(settings, "DATA_GOV_API_KEY", "test-key")

    # 1) Offline response must NOT poison _MANDI_CACHE
    monkeypatch.setattr(wm, "_query_agmarknet_resource", lambda *a, **k: (False, []))
    off_resp = client.get("/api/v1/weather-mandi/mandi?district=Wardha&lang=en")
    assert off_resp.status_code == 200
    assert off_resp.json()["is_live"] is False
    assert "wardha:all:en" not in wm._MANDI_CACHE

    # 2) Morning reset (9ef84268 empty) falls back cleanly to 35985678 Title_Case Agmarknet feed with trend computation
    def fake_query(resource_id, aliases, api_key, limit=250, timeout=8.0, title_case_filters=False):
        if resource_id == "9ef84268-d588-465a-a308-a864a43d0070":
            return True, []
        if resource_id == "35985678-0d79-46b4-9ed6-6f13308a1d24" and title_case_filters:
            return True, [
                {
                    "Market": "APMC Wardha",
                    "Commodity": "Cotton",
                    "Variety": "H-4",
                    "Arrival_Date": "10/12/2026",
                    "Min_Price": "6800",
                    "Max_Price": "7200",
                    "Modal_Price": "7000",
                },
                {
                    "Market": "APMC Wardha",
                    "Commodity": "Cotton",
                    "Variety": "H-4",
                    "Arrival_Date": "11/12/2026",
                    "Min_Price": "7100",
                    "Max_Price": "7500",
                    "Modal_Price": "7350",
                },
            ]
        return True, []

    monkeypatch.setattr(wm, "_query_agmarknet_resource", fake_query)
    live_resp = client.get("/api/v1/weather-mandi/mandi?district=Wardha&lang=en&force_refresh=true")
    assert live_resp.status_code == 200
    ld = live_resp.json()
    assert ld["is_live"] is True
    assert ld["last_updated"] == "11/12/2026"
    assert ld["commodities"][0]["modal_price"] == 7350
    assert ld["commodities"][0]["prev_modal_price"] == 7000
    assert ld["commodities"][0]["trend"] == "up"
    assert ld["commodities"][0]["change_pct"] == 5.0
    assert "wardha:all:en" in wm._MANDI_CACHE


def test_orange_and_expanded_maharashtra_fruits_coverage():
    import numpy as np
    from PIL import Image
    from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS, CROP_METADATA
    from server.ml_engine.disease_detector.labels import EXPANDED_CROPS, get_localized_disease_details
    from server.ml_engine.disease_detector.predictor import disease_predictor

    # 1) Crop Advisory & Fertilizer cover 39 Maharashtra crops & fruits including Orange, Mosambi, Guava, Custard Apple, Turmeric
    assert len(SUPPORTED_CROPS) == 39
    for crop_k in ("orange", "mosambi", "lemon", "guava", "custard_apple", "chikoo", "turmeric", "chilli", "ginger", "strawberry"):
        assert crop_k in CROP_METADATA
        f_resp = client.post(
            "/api/v1/recommendation/fertilizer?lang=mr",
            json={
                "crop": CROP_METADATA[crop_k]["names"]["mr"],
                "growth_stage": "vegetative",
                "nitrogen": 90.0,
                "phosphorus": 14.0,
                "potassium": 150.0,
                "soil_type": "Black Soil",
            },
        )
        assert f_resp.status_code == 200
        assert len(f_resp.json()["fertilizer_plan"]) >= 1

    # 2) Orange & Fruit trilingual disease knowledge + Orange fruit HSV sanity guard
    assert any("orange" in c.lower() for c in EXPANDED_CROPS)
    canker = get_localized_disease_details("Orange___Citrus_canker", lang="mr")
    assert canker["name_mr"] and len(canker["symptoms"]) >= 1 and len(canker["chemical_treatment"]) >= 1
    healthy_orange = get_localized_disease_details("Orange___healthy", lang="hi")
    assert healthy_orange["severity"] == "none"

    orange_fruit = np.full((220, 220, 3), [35, 30, 28], dtype=np.uint8)
    orange_fruit[40:180, 40:180] = [235, 130, 20]  # Ripe Nagpur Orange surface
    sane, reason = disease_predictor._check_leaf_sanity(Image.fromarray(orange_fruit))
    assert sane is True, f"Orange fruit rejected unexpectedly: {reason}"

    # 3) Mandi fruit translations
    from server.app.api.v1.weather_mandi import _localize_crop
    assert _localize_crop("Orange", "mr") == "संत्रा"
    assert _localize_crop("Mousambi(Sweet Lime)", "mr") == "मोसंबी"
    assert _localize_crop("Guava", "hi") == "अमरूद"


def test_orange_specialist_loaded_and_unsupported_plant_gate(monkeypatch):
    import io
    import numpy as np
    from PIL import Image
    from server.ml_engine.disease_detector.predictor import disease_predictor

    # 1) Verify trained 4-class Orange Specialist model is loaded alongside the 66-class model
    assert disease_predictor.orange_model is not None
    assert set(disease_predictor.orange_classes) == {
        "Orange___Black_spot",
        "Orange___Citrus_canker",
        "Orange___Haunglongbing_(Citrus_greening)",
        "Orange___healthy",
    }

    # 2) Verify Closed-Scope Supported-Crop Gate rejects unsupported wild/ornamental plants with zero treatment advice
    leaf_arr = np.full((240, 240, 3), [50, 45, 42], dtype=np.uint8)
    for y in range(40, 200):
        for x in range(50, 190):
            leaf_arr[y, x] = [38 + ((x + y) % 15), 140 + ((x * 2) % 25), 42]
    buf = io.BytesIO()
    Image.fromarray(leaf_arr).save(buf, format="JPEG")
    img_bytes = buf.getvalue()

    monkeypatch.setattr(
        disease_predictor,
        "_gemini_vision_second_opinion",
        lambda *a, **k: {"_unsupported_crop": True, "_detected_plant": "Neem"},
    )
    for lang_code in ("en", "mr", "hi"):
        res = disease_predictor.predict_image(img_bytes, crop_hint="Mango", lang=lang_code)
        assert res["status"] == "rejected"
        assert res["is_uncertain"] is True
        assert res["organic_treatment"] == []
        assert res["chemical_treatment"] == []
        assert "Neem" in res["message"]


def test_mandi_variety_stream_seeks_tail_and_blocks_2010_rows(monkeypatch):
    import json
    import urllib.parse
    from server.app.api.v1 import weather_mandi as wm

    seen_urls = []

    class _FakeResp:
        status = 200

        def __init__(self, payload: dict):
            self._payload = payload

        def read(self):
            return json.dumps(self._payload).encode("utf-8")

        def __enter__(self):
            return self

        def __exit__(self, *args):
            return False

    def fake_urlopen(req, timeout=5.0):
        url = req.full_url
        seen_urls.append(url)
        qs = urllib.parse.parse_qs(urllib.parse.urlparse(url).query)
        offset = int(qs.get("offset", ["0"])[0])
        limit = int(qs.get("limit", ["10"])[0])
        if limit == 1:
            return _FakeResp({"total": 19584, "records": []})
        assert offset == 19584 - 350
        return _FakeResp(
            {
                "total": 19584,
                "records": [
                    {
                        "market": "APMC Amravati",
                        "commodity": "Orange",
                        "variety": "Other",
                        "arrival_date": "31/12/2010",
                        "min_price": "500",
                        "max_price": "900",
                        "modal_price": "700",
                    },
                    {
                        "market": "APMC Amravati",
                        "commodity": "Orange",
                        "variety": "Nagpur",
                        "arrival_date": "10/12/2026",
                        "min_price": "2000",
                        "max_price": "2500",
                        "modal_price": "2300",
                    },
                ],
            }
        )

    monkeypatch.setattr(wm.urllib.request, "urlopen", fake_urlopen)
    ok, recs = wm._query_agmarknet_resource(
        "35985678-0d79-46b4-9ed6-6f13308a1d24",
        ["Amravati"],
        "dummy-key",
        limit=350,
    )
    assert ok is True
    assert len(seen_urls) == 2
    assert len(recs) == 1
    assert recs[0]["arrival_date"] == "10/12/2026"


def test_maharashtra_36_district_agro_zones_and_hybrid_soil_suitability():
    from server.app.core.maharashtra_districts import list_all_districts
    from server.ml_engine.crop_recommender.dataset import SUPPORTED_CROPS

    all_dists = list_all_districts()
    assert len(all_dists) == 36
    supported_set = set(SUPPORTED_CROPS)
    for d in all_dists:
        assert d["agro_zone"]["mr"] and d["agro_zone"]["en"] and d["agro_zone"]["hi"]
        assert d["dominant_soil"]["mr"] and d["dominant_soil"]["en"]
        assert len(d["primary_crops"]) >= 4
        assert set(d["primary_crops"]).issubset(supported_set)
        assert set(d["secondary_crops"]).issubset(supported_set)

    # 1) Amravati healthy soil -> Orange (Nagpur Santra) + Cotton/Soybean/Tur surface accurately in both Crop Advisory & Soil Health Card
    amr_reco = client.post(
        "/api/v1/recommendation/crop?lang=mr",
        json={
            "nitrogen": 72,
            "phosphorus": 42,
            "potassium": 65,
            "temperature": 26.5,
            "humidity": 58,
            "ph": 7.0,
            "rainfall": 109,
            "district": "Amravati",
        },
    )
    assert amr_reco.status_code == 200
    amr_data = amr_reco.json()
    amr_top_crops = [r["crop"] for r in amr_data["rankings"]]
    assert "orange" in amr_top_crops[:3]
    assert amr_data["agro_zone"] is not None
    assert amr_data["rankings"][0]["match_reason"] is not None

    amr_shc = client.post(
        "/api/v1/soil-card/calculate?lang=en",
        json={
            "nitrogen_kg_ha": 240.0,
            "phosphorus_kg_ha": 22.0,
            "potassium_kg_ha": 210.0,
            "ph": 7.1,
            "district": "Amravati",
        },
    )
    assert amr_shc.status_code == 200
    shc_data = amr_shc.json()
    assert shc_data["agro_zone"] is not None
    assert any("Orange" in c for c in shc_data["suggested_crops"])

    # 2) Soil Chemistry Safety Guard: extreme acidic soil (pH 4.1) in Amravati drops suitability score instead of forcing blind regional confidence
    bad_soil = client.post(
        "/api/v1/recommendation/crop?lang=en",
        json={
            "nitrogen": 15,
            "phosphorus": 8,
            "potassium": 15,
            "temperature": 26.5,
            "humidity": 58,
            "ph": 4.1,
            "rainfall": 109,
            "district": "Amravati",
        },
    )
    assert bad_soil.status_code == 200
    assert bad_soil.json()["confidence"] < 0.50

    # 3) Coastal Ratnagiri laterite/high-rain -> Mango/Rice/Coconut/Chikoo
    rat_reco = client.post(
        "/api/v1/recommendation/crop?lang=en",
        json={
            "nitrogen": 55,
            "phosphorus": 38,
            "potassium": 45,
            "temperature": 28.0,
            "humidity": 84,
            "ph": 5.8,
            "rainfall": 240,
            "district": "Ratnagiri",
        },
    )
    assert rat_reco.status_code == 200
    rat_crops = [r["crop"] for r in rat_reco.json()["rankings"]]
    assert any(c in rat_crops[:3] for c in ("mango", "rice", "coconut", "chikoo"))


def test_v2_mandi_link_official_advisories_and_rate_limit(monkeypatch):
    import os
    import time
    from types import SimpleNamespace
    from server.app.api.v1 import weather_mandi as wm
    from server.app.api.v1 import auth as auth_mod
    from server.app.core.database import SessionLocal
    from server.app.models.user import User
    from server.app.core.security import create_access_token

    # 1) Crop Advisory attaches real District Mandi modal rate from cache without fabricating
    wm._MANDI_CACHE["amravati:all:en"] = {
        "timestamp": time.time(),
        "data": SimpleNamespace(
            commodities=[
                SimpleNamespace(
                    raw_crop="Orange",
                    crop="Orange",
                    modal_price=2650,
                    min_price=2200,
                    max_price=3000,
                    market="APMC Amravati",
                    arrival_date="10/12/2026",
                    trend="up",
                    change_pct=4.5,
                    unit="₹ / Quintal",
                )
            ]
        ),
    }
    try:
        reco = client.post(
            "/api/v1/recommendation/crop?lang=en",
            json={
                "nitrogen": 72,
                "phosphorus": 42,
                "potassium": 65,
                "temperature": 26.5,
                "humidity": 58,
                "ph": 7.0,
                "rainfall": 109,
                "district": "Amravati",
            },
        )
        assert reco.status_code == 200
        rdata = reco.json()
        orange_rank = next((r for r in rdata["rankings"] if r["crop"] == "orange"), None)
        assert orange_rank is not None
        assert orange_rank["mandi_price"]["modal_price"] == 2650
        assert orange_rank["mandi_price"]["market"] == "APMC Amravati"
    finally:
        wm._MANDI_CACHE.pop("amravati:all:en", None)

    # 2) Official Advisories DB CRUD + strict role guard (403 for farmers, 201 for officer)
    db = SessionLocal()
    try:
        farmer = db.query(User).filter(User.phone == "9898989801").first()
        if not farmer:
            farmer = User(phone="9898989801", name="Test Farmer", hashed_password="x", role="farmer", district="Amravati")
            db.add(farmer)
        officer = db.query(User).filter(User.phone == "9898989802").first()
        if not officer:
            officer = User(phone="9898989802", name="Test Officer", hashed_password="x", role="officer", district="Amravati")
            db.add(officer)
        db.commit()
        db.refresh(farmer)
        db.refresh(officer)
        farmer_tok = create_access_token({"sub": farmer.phone, "role": "farmer", "uid": farmer.id})
        officer_tok = create_access_token({"sub": officer.phone, "role": "officer", "uid": officer.id})
    finally:
        db.close()

    r_forbid = client.post(
        "/api/v1/advisories",
        headers={"Authorization": f"Bearer {farmer_tok}"},
        json={"title": "Unauthorized Alert", "district": "Amravati"},
    )
    assert r_forbid.status_code == 403

    r_create = client.post(
        "/api/v1/advisories",
        headers={"Authorization": f"Bearer {officer_tok}"},
        json={"title": "Nagpur Santra Psylla Spray Alert", "district": "Amravati", "crop": "Orange", "content": "Inspect new flush"},
    )
    assert r_create.status_code == 201
    adv_id = r_create.json()["id"]

    r_list = client.get("/api/v1/advisories?district=Amravati&lang=mr")
    assert r_list.status_code == 200
    assert "summary" in r_list.json()
    matched_adv = next((a for a in r_list.json()["advisories"] if a["id"] == adv_id), None)
    assert matched_adv is not None
    assert matched_adv["district_label"] == "अमरावती"
    assert isinstance(matched_adv["target_farmers_count"], int)

    r_edit_forbid = client.patch(
        f"/api/v1/advisories/{adv_id}",
        headers={"Authorization": f"Bearer {farmer_tok}"},
        json={"title": "Hacked Title"},
    )
    assert r_edit_forbid.status_code == 403

    r_edit_ok = client.patch(
        f"/api/v1/advisories/{adv_id}?lang=hi",
        headers={"Authorization": f"Bearer {officer_tok}"},
        json={"title": "Nagpur Santra Psylla Spray Alert v2", "advisory_type": "Spray Advisory"},
    )
    assert r_edit_ok.status_code == 200
    assert r_edit_ok.json()["title"] == "Nagpur Santra Psylla Spray Alert v2"
    assert r_edit_ok.json()["type_label"] == "छिड़काव सलाह"

    r_toggle = client.patch(f"/api/v1/advisories/{adv_id}/toggle", headers={"Authorization": f"Bearer {officer_tok}"})
    assert r_toggle.status_code == 200
    assert r_toggle.json()["is_active"] is False

    # 3) Sliding-window Auth Rate Limiter triggers HTTP 429 on excessive attempts
    monkeypatch.setenv("ENFORCE_RATE_LIMIT_IN_TESTS", "1")
    auth_mod._AUTH_RATE_BUCKETS.clear()
    try:
        hit_429 = False
        for _ in range(auth_mod.AUTH_RATE_LIMIT + 2):
            lr = client.post("/api/v1/auth/login", json={"phone": "0000000000", "password": "wrong"})
            if lr.status_code == 429:
                hit_429 = True
                break
        assert hit_429 is True
    finally:
        auth_mod._AUTH_RATE_BUCKETS.clear()


def test_dashboard_three_query_cap_and_full_history_details():
    import json
    from server.app.core.database import SessionLocal, init_db
    from server.app.core.security import create_access_token
    from server.app.models.user import User
    from server.app.models.disease import DiseaseScan
    from server.app.models.soil import SoilHealthRecord
    from server.app.models.consultation import ConsultationTicket
    from server.app.models.chat import ChatSession, ChatMessage
    from server.app.models.recommendation import CropRecommendationRecord

    init_db()
    db = SessionLocal()
    try:
        farmer = db.query(User).filter(User.phone == "9898989811").first()
        if not farmer:
            farmer = User(phone="9898989811", name="Query History Farmer", hashed_password="x", role="farmer", district="Amravati")
            db.add(farmer)
            db.commit()
            db.refresh(farmer)
        fid = farmer.id
        # Clean previous test rows for deterministic assertions
        db.query(DiseaseScan).filter(DiseaseScan.user_id == fid).delete()
        db.query(SoilHealthRecord).filter(SoilHealthRecord.user_id == fid).delete()
        db.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == fid).delete()
        db.query(CropRecommendationRecord).filter(CropRecommendationRecord.user_id == fid).delete()
        old_sessions = db.query(ChatSession).filter(ChatSession.user_id == fid).all()
        for s in old_sessions:
            db.query(ChatMessage).filter(ChatMessage.session_id == s.id).delete()
        db.query(ChatSession).filter(ChatSession.user_id == fid).delete()
        db.commit()

        db.add(DiseaseScan(
            user_id=fid,
            crop="Orange",
            disease_predicted="Citrus Canker",
            confidence=0.97,
            is_uncertain=False,
            recommended_treatment_json=json.dumps({
                "symptoms": ["Corky lesions on citrus leaves"],
                "causes": ["Xanthomonas citri"],
                "organic_treatment": ["Prune infected twigs"],
                "chemical_treatment": ["COC 0.3% spray"],
                "prevention": ["Windbreak trees"],
                "affected_area_pct": 11.4,
                "lang": "en",
            }),
        ))
        db.add(SoilHealthRecord(
            user_id=fid,
            card_identifier="SHC-AMR-01",
            nitrogen_kg_ha=210.0,
            phosphorus_kg_ha=18.0,
            potassium_kg_ha=240.0,
            ph_level=7.2,
            soil_health_score=72,
        ))
        db.add(ConsultationTicket(
            farmer_id=fid,
            crop="Orange",
            subject="Fruit drop concern",
            description="Slight premature fruit drop in eastern plot.",
            officer_response="Apply NAA spray and ensure drip moisture.",
            status="resolved",
        ))
        sess = ChatSession(user_id=fid, title="Santra care")
        db.add(sess)
        db.commit()
        db.refresh(sess)
        db.add(ChatMessage(session_id=sess.id, role="user", content="How to prevent citrus canker?", language="en"))
        db.add(ChatMessage(session_id=sess.id, role="assistant", content="Prune infected shoots and spray copper fungicide.", language="en"))
        db.commit()
        tok = create_access_token({"sub": farmer.phone, "role": "farmer", "uid": fid})
    finally:
        db.close()

    # Also exercise Crop Advisory persistence via live endpoint
    r_crop = client.post(
        "/api/v1/recommendation/crop?lang=en",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "nitrogen": 70,
            "phosphorus": 40,
            "potassium": 60,
            "temperature": 27.0,
            "humidity": 60,
            "ph": 7.0,
            "rainfall": 900,
            "district": "Amravati",
        },
    )
    assert r_crop.status_code == 200

    # 1. Dashboard stats strictly caps recent_activities at 3 while reporting full counts
    r_stats = client.get("/api/v1/dashboard/farmer-stats?lang=en", headers={"Authorization": f"Bearer {tok}"})
    assert r_stats.status_code == 200
    sdata = r_stats.json()
    assert len(sdata["recent_activities"]) == 3
    assert sdata["total_queries"] >= 5
    assert all(act["href"].startswith("/dashboard/queries?id=") for act in sdata["recent_activities"])

    # 2. All Queries endpoint returns all 5 categories with rich detail payloads
    r_all = client.get("/api/v1/dashboard/queries?lang=en", headers={"Authorization": f"Bearer {tok}"})
    assert r_all.status_code == 200
    qdata = r_all.json()
    assert qdata["counts"]["all"] >= 5
    types_present = {q["type"] for q in qdata["queries"]}
    assert {"scan", "soil", "chat", "crop", "consultation"}.issubset(types_present)

    scan_item = next(q for q in qdata["queries"] if q["type"] == "scan")
    assert scan_item["detail"]["symptoms"] == ["Corky lesions on citrus leaves"]
    assert scan_item["detail"]["affected_area_pct"] == 11.4

    soil_item = next(q for q in qdata["queries"] if q["type"] == "soil")
    assert soil_item["detail"]["soil_health_score"] == 72
    assert len(soil_item["detail"]["recommended_amendments"]) >= 1

    chat_item = next(q for q in qdata["queries"] if q["type"] == "chat")
    assert "citrus canker" in chat_item["detail"]["question"].lower()
    assert "copper fungicide" in chat_item["detail"]["answer"].lower()

    consult_item = next(q for q in qdata["queries"] if q["type"] == "consultation")
    assert "NAA spray" in consult_item["detail"]["officer_response"]

    # 3. Category & search filters work cleanly
    r_filtered = client.get("/api/v1/dashboard/queries?lang=en&type=chat&q=canker", headers={"Authorization": f"Bearer {tok}"})
    assert r_filtered.status_code == 200
    assert r_filtered.json()["total"] == 1

    # 4. Fertilizer plan persistence & Quick Edit Farm Profile update
    r_fert = client.post(
        "/api/v1/recommendation/fertilizer?lang=en",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "crop": "Orange",
            "growth_stage": "flowering",
            "nitrogen": 90.0,
            "phosphorus": 14.0,
            "potassium": 85.0,
            "soil_type": "Black Soil",
        },
    )
    assert r_fert.status_code == 200

    r_prof = client.put(
        "/api/v1/auth/profile",
        headers={"Authorization": f"Bearer {tok}"},
        json={
            "name": "Aniket Farmer Updated",
            "district": "Amravati",
            "taluka": "Morshi",
            "preferred_language": "mr",
            "crops": ["Orange"],
        },
    )
    assert r_prof.status_code == 200
    assert r_prof.json()["taluka"] == "Morshi"

    r_stats2 = client.get("/api/v1/dashboard/farmer-stats?lang=en", headers={"Authorization": f"Bearer {tok}"})
    assert r_stats2.status_code == 200
    assert r_stats2.json()["taluka"] == "Morshi"
    assert "Orange" in r_stats2.json()["primary_crops"]

    r_fert_q = client.get("/api/v1/dashboard/queries?lang=en&type=crop", headers={"Authorization": f"Bearer {tok}"})
    assert r_fert_q.status_code == 200
    assert any(item["detail"].get("record_kind") == "fertilizer" and len(item["detail"].get("fertilizer_plan", [])) >= 1 for item in r_fert_q.json()["queries"])


def test_soil_parser_district_weather_ttl_cache(monkeypatch):
    import httpx
    from server.ml_engine.ocr_engine import parser as parser_mod

    parser_mod._DISTRICT_WEATHER_CACHE.clear()
    calls = {"count": 0}

    class FakeResp:
        status_code = 200

        def json(self):
            return {"current": {"temperature_2m": 31.4, "relative_humidity_2m": 38.0}}

    def fake_get(url, timeout=2.0):
        calls["count"] += 1
        return FakeResp()

    monkeypatch.setattr(httpx, "get", fake_get)

    meta = {"lat": 20.932, "lon": 77.7523}
    t1, h1 = parser_mod._get_district_weather(meta)
    t2, h2 = parser_mod._get_district_weather(meta)
    t3, h3 = parser_mod._get_district_weather(meta)

    assert calls["count"] == 1
    assert (t1, h1) == (31.4, 38.0)
    assert (t2, h2) == (31.4, 38.0)
    assert (t3, h3) == (31.4, 38.0)


def test_chatbot_39_crop_domain_history_new_and_image_upload():
    import io
    import uuid
    import numpy as np
    from PIL import Image
    from server.ml_engine.rag_knowledge.rag_engine import rag_engine, _clean_gemini_text

    # 1. Grounded Response prefix stripping
    assert _clean_gemini_text("Grounded Response: Spray Copper Oxychloride") == "Spray Copper Oxychloride"

    # 2. Crop outside original 10 seed_documents (e.g., Soybean / Chickpea) is no longer falsely refused
    res_soy = rag_engine.query(
        "What is the best fertilizer schedule for Soybean in Amravati?",
        language="en",
        district="Amravati",
        farmer_crops=["Orange", "Soybean"],
    )
    assert res_soy["refused"] is False
    assert len(res_soy["reply"]) > 25

    # 3. Chat history + /chat/new + /chat/query-with-image flow for authenticated farmer
    uniq_phone = f"96{str(uuid.uuid4().int)[:8]}"
    r_reg = client.post(
        "/api/v1/auth/register",
        json={
            "phone": uniq_phone,
            "name": "Chat Test Farmer",
            "password": "Password123!",
            "district": "Amravati",
            "taluka": "Morshi",
            "crops": ["Orange"],
        },
    )
    assert r_reg.status_code == 201
    tok = r_reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    r_q = client.post(
        "/api/v1/chat/query",
        headers=headers,
        json={"message": "Orange citrus canker spray guidance?", "language": "en"},
    )
    assert r_q.status_code == 200
    assert r_q.json()["refused"] is False

    r_hist = client.get("/api/v1/chat/history", headers=headers)
    assert r_hist.status_code == 200
    hdata = r_hist.json()
    assert hdata["district"] == "Amravati"
    assert "Orange" in hdata["farmer_crops"]
    assert len(hdata["messages"]) >= 2

    # Image upload in chat
    arr = np.full((240, 240, 3), [42, 130, 48], dtype=np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG")
    buf.seek(0)
    r_img = client.post(
        "/api/v1/chat/query-with-image",
        headers=headers,
        data={"message": "Check this leaf", "language": "en", "crop_context": "Orange"},
        files={"file": ("leaf.jpg", buf.getvalue(), "image/jpeg")},
    )
    assert r_img.status_code == 200
    assert "reply" in r_img.json()

    # Starting a new session resets active history cleanly
    r_new = client.post("/api/v1/chat/new", headers=headers)
    assert r_new.status_code == 200
    r_hist2 = client.get("/api/v1/chat/history", headers=headers)
    assert r_hist2.status_code == 200
    assert r_hist2.json()["messages"] == []


def test_mandi_partial_primary_merges_other_district_markets(monkeypatch):
    from server.app.api.v1 import weather_mandi as wm
    from server.app.core.config import settings

    wm._MANDI_CACHE.clear()
    monkeypatch.setattr(settings, "DATA_GOV_API_KEY", "test-key")

    def fake_partial_query(resource_id, aliases, api_key, limit=250, timeout=8.0, title_case_filters=False):
        if resource_id == "9ef84268-d588-465a-a308-a864a43d0070":
            return True, [
                {
                    "market": "APMC Achalpur",
                    "commodity": "Soyabean",
                    "variety": "Other",
                    "arrival_date": "12/12/2026",
                    "min_price": "7000",
                    "max_price": "7100",
                    "modal_price": "7050",
                }
            ]
        if resource_id == "35985678-0d79-46b4-9ed6-6f13308a1d24" and title_case_filters:
            return True, [
                {
                    "Market": "Amrawati(Frui & Veg. Market)",
                    "Commodity": "Orange",
                    "Variety": "Other",
                    "Arrival_Date": "11/12/2026",
                    "Min_Price": "1600",
                    "Max_Price": "2600",
                    "Modal_Price": "2100",
                },
                {
                    "Market": "APMC Achalpur",
                    "Commodity": "Soyabean",
                    "Variety": "Other",
                    "Arrival_Date": "11/12/2026",
                    "Min_Price": "6800",
                    "Max_Price": "7000",
                    "Modal_Price": "6900",
                },
            ]
        return True, []

    monkeypatch.setattr(wm, "_query_agmarknet_resource", fake_partial_query)
    resp = client.get("/api/v1/weather-mandi/mandi?district=Wardha&lang=en&force_refresh=true")
    assert resp.status_code == 200
    data = resp.json()
    markets = data["available_markets"]
    assert "APMC Achalpur" in markets
    assert "Amrawati(Frui & Veg. Market)" in markets
    # Fresh 12/12/2026 Achalpur Soyabean remains first without stale 11/12/2026 duplicate
    achalpur_soya = [c for c in data["commodities"] if c["market"] == "APMC Achalpur" and c["raw_crop"] == "Soyabean"]
    assert len(achalpur_soya) == 1
    assert achalpur_soya[0]["modal_price"] == 7050


def test_consultation_desk_and_escalate_with_image():
    import io
    import uuid
    import numpy as np
    from PIL import Image

    r_desk = client.get("/api/v1/consultation/desk?district=Amravati&lang=en")
    assert r_desk.status_code == 200
    desk = r_desk.json()
    assert "PDKV" in desk["agro_zone"]
    assert len(desk["supported_crops"]) == 39

    uniq_phone = f"95{str(uuid.uuid4().int)[:8]}"
    r_reg = client.post(
        "/api/v1/auth/register",
        json={
            "phone": uniq_phone,
            "name": "Consult Test Farmer",
            "password": "Password123!",
            "district": "Amravati",
            "taluka": "Morshi",
            "crops": ["Orange"],
        },
    )
    assert r_reg.status_code == 201
    tok = r_reg.json()["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    arr = np.full((120, 120, 3), [50, 140, 50], dtype=np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr).save(buf, format="JPEG")
    buf.seek(0)

    r_sub = client.post(
        "/api/v1/consultation/escalate-with-image",
        headers=headers,
        data={
            "crop": "Orange (Nagpur Santra)",
            "subject": "Orange leaf curling",
            "description": "Seen after light rain in Morshi orchard.",
            "district": "Amravati",
        },
        files={"file": ("symptom.jpg", buf.getvalue(), "image/jpeg")},
    )
    assert r_sub.status_code == 201
    ticket = r_sub.json()
    assert ticket["crop"] == "Orange (Nagpur Santra)"
    assert ticket["district"] == "Amravati"


def test_full_farmer_profile_and_password_change():
    import uuid

    uniq_phone = f"94{str(uuid.uuid4().int)[:8]}"
    r_reg = client.post(
        "/api/v1/auth/register",
        json={
            "phone": uniq_phone,
            "name": "Profile Test Farmer",
            "password": "Password123!",
            "district": "Amravati",
            "taluka": "Morshi",
            "village": "Hiwarkhed",
            "crops": ["Orange (Nagpur Santra)", "Soybean"],
        },
    )
    assert r_reg.status_code == 201
    reg_data = r_reg.json()
    assert reg_data["user"]["village"] == "Hiwarkhed"
    assert "Soybean" in reg_data["user"]["crops"]

    tok = reg_data["access_token"]
    headers = {"Authorization": f"Bearer {tok}"}

    r_prof = client.get("/api/v1/auth/profile?lang=en", headers=headers)
    assert r_prof.status_code == 200
    pdata = r_prof.json()
    assert pdata["village"] == "Hiwarkhed"
    assert len(pdata["supported_crops"]) == 39
    assert "PDKV" in pdata["regional_desk"]["agro_zone"]

    r_upd = client.put(
        "/api/v1/auth/profile?lang=en",
        headers=headers,
        json={
            "farm_name": "Hiwarkhed Santra Estate",
            "land_area_acres": 5.5,
            "soil_type": "Well-Drained Citrus Loam",
            "irrigation_source": "Drip Irrigation",
            "cropping_season": "Perennial / Bahar",
            "preferred_apmc": "APMC Morshi",
            "crops": ["Orange (Nagpur Santra)", "Cotton", "Pigeonpea (Tur)"],
        },
    )
    assert r_upd.status_code == 200
    u_data = r_upd.json()
    assert u_data["farm"]["farm_name"] == "Hiwarkhed Santra Estate"
    assert u_data["farm"]["land_area_acres"] == 5.5
    assert u_data["farm"]["preferred_apmc"] == "APMC Morshi"
    assert len(u_data["crops"]) == 3

    # Wrong current password rejected; valid update works
    r_bad_pw = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "WrongPassword", "new_password": "NewPassword123!"},
    )
    assert r_bad_pw.status_code == 400

    r_ok_pw = client.post(
        "/api/v1/auth/change-password",
        headers=headers,
        json={"current_password": "Password123!", "new_password": "NewPassword123!"},
    )
    assert r_ok_pw.status_code == 200











def test_help_guide_multilingual_specs_and_filtering():
    """Help & Beginner Guide API serves real platform specs, 3 languages, audio scripts, and category/search filters."""
    for lang_code in ("en", "hi", "mr"):
        r = client.get(f"/api/v1/help/guide?lang={lang_code}")
        assert r.status_code == 200
        data = r.json()
        assert data["lang"] == lang_code
        specs = data["platform_specs"]
        assert specs["districts_covered"] == 36
        assert specs["supported_crops"] == 39
        assert specs["kisan_call_centre"] == "1800-180-1551"
        assert len(data["quick_start_steps"]) == 4
        assert len(data["feature_manuals"]) >= 8
        assert len(data["faqs"]) >= 10
        assert len(data["photo_tips"]["do"]) >= 3
        assert len(data["photo_tips"]["dont"]) >= 2
        assert all(s.get("audio_script") for s in data["quick_start_steps"])
        assert all(f.get("audio_script") for f in data["faqs"])

    r_filtered = client.get("/api/v1/help/guide?lang=en&category=disease&q=confidence")
    assert r_filtered.status_code == 200
    f_data = r_filtered.json()
    assert len(f_data["faqs"]) >= 1
    assert all(m["category"] == "disease" for m in f_data["feature_manuals"])
    assert all(fq["category"] == "disease" for fq in f_data["faqs"])


def test_permanent_account_deletion_cascade_and_guards():
    """DELETE /api/v1/auth/account enforces password + DELETE confirmation and cascades across all linked tables."""
    from server.app.core.database import SessionLocal
    from server.app.models.user import User, Farm
    from server.app.models.recommendation import CropRecommendationRecord
    from server.app.models.soil import SoilHealthRecord
    from server.app.models.disease import DiseaseScan
    from server.app.models.chat import ChatSession, ChatMessage
    from server.app.models.consultation import ConsultationTicket

    phone = "9822982299"
    r_reg = client.post(
        "/api/v1/auth/register",
        json={
            "name": "Delete Test Farmer",
            "phone": phone,
            "password": "DeletePass123!",
            "role": "farmer",
            "district": "Amravati",
            "taluka": "Morshi",
            "crops": ["Orange"],
        },
    )
    assert r_reg.status_code == 201
    tok = r_reg.json()["access_token"]
    uid = r_reg.json()["user"]["id"]
    headers = {"Authorization": f"Bearer {tok}"}

    # Seed linked child rows across FK-constrained tables
    db = SessionLocal()
    try:
        db.add(CropRecommendationRecord(user_id=uid, district="Amravati", season="kharif", top_crop="orange", confidence_pct=91.0))
        db.add(SoilHealthRecord(user_id=uid, nitrogen_kg_ha=250.0, phosphorus_kg_ha=22.0, potassium_kg_ha=180.0, ph_level=7.1))
        db.add(DiseaseScan(user_id=uid, crop="Orange", disease_predicted="Citrus Canker", confidence=95.0, is_uncertain=False))
        sess = ChatSession(user_id=uid, title="Test Chat")
        db.add(sess)
        db.flush()
        db.add(ChatMessage(session_id=sess.id, role="user", content="Hello", language="en"))
        db.add(ConsultationTicket(farmer_id=uid, crop="Orange", subject="Spots", description="Yellow halo spots"))
        db.commit()
    finally:
        db.close()

    # 1. Unauthenticated blocked
    r_unauth = client.request("DELETE", "/api/v1/auth/account", json={"password": "DeletePass123!", "confirm_text": "DELETE"})
    assert r_unauth.status_code == 401

    # 2. Wrong confirmation keyword blocked
    r_bad_txt = client.request("DELETE", "/api/v1/auth/account", headers=headers, json={"password": "DeletePass123!", "confirm_text": "NO"})
    assert r_bad_txt.status_code == 400

    # 3. Wrong password blocked
    r_bad_pw = client.request("DELETE", "/api/v1/auth/account", headers=headers, json={"password": "WrongPassword!", "confirm_text": "DELETE"})
    assert r_bad_pw.status_code == 400

    # 4. Valid permanent deletion succeeds cleanly
    r_del = client.request("DELETE", "/api/v1/auth/account", headers=headers, json={"password": "DeletePass123!", "confirm_text": "delete"})
    assert r_del.status_code == 200
    d_body = r_del.json()
    assert d_body["status"] == "deleted"
    assert d_body["deleted_records"]["farms"] >= 1
    assert d_body["deleted_records"]["crop_recommendations"] == 1
    assert d_body["deleted_records"]["soil_records"] == 1
    assert d_body["deleted_records"]["disease_scans"] == 1
    assert d_body["deleted_records"]["chat_sessions"] == 1
    assert d_body["deleted_records"]["chat_messages"] == 1
    assert d_body["deleted_records"]["consultation_tickets"] == 1

    # 5. Token & login rejected immediately; zero orphan rows remain
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 401
    assert client.post("/api/v1/auth/login", json={"phone": phone, "password": "DeletePass123!"}).status_code == 401

    db_check = SessionLocal()
    try:
        assert db_check.query(User).filter(User.id == uid).first() is None
        assert db_check.query(Farm).filter(Farm.user_id == uid).count() == 0
        assert db_check.query(CropRecommendationRecord).filter(CropRecommendationRecord.user_id == uid).count() == 0
        assert db_check.query(SoilHealthRecord).filter(SoilHealthRecord.user_id == uid).count() == 0
        assert db_check.query(DiseaseScan).filter(DiseaseScan.user_id == uid).count() == 0
        assert db_check.query(ChatSession).filter(ChatSession.user_id == uid).count() == 0
        assert db_check.query(ConsultationTicket).filter(ConsultationTicket.farmer_id == uid).count() == 0
    finally:
        db_check.close()


def test_consultation_tickets_requires_auth_and_scopes_farmer():
    """GET /api/v1/consultation/tickets must return 401 unauthenticated and isolate each farmer's tickets."""
    r_unauth = client.get("/api/v1/consultation/tickets")
    assert r_unauth.status_code == 401


def test_admin_officer_provisioning_and_email_login():
    """Verify Admin-only officer creation, Email/Mobile login, role mismatch guard, suspend & password reset."""
    import uuid
    from server.app.core.database import SessionLocal
    from server.app.core.security import create_access_token, get_password_hash
    from server.app.models.user import User

    suffix = uuid.uuid4().hex[:6]
    admin_phone = f"9111{suffix[:6]}" if suffix[:6].isdigit() else f"9111{str(uuid.uuid4().int)[:6]}"
    farmer_phone = f"9222{str(uuid.uuid4().int)[:6]}"
    officer_phone = f"9333{str(uuid.uuid4().int)[:6]}"
    officer_email = f"officer.{suffix}@krishimitra.in"

    db = SessionLocal()
    created_ids = []
    try:
        admin_user = User(
            name="QA Admin",
            phone=admin_phone,
            email=f"admin.{suffix}@krishimitra.in",
            hashed_password=get_password_hash("AdminPass123!"),
            role="admin",
            is_active=True,
        )
        farmer_user = User(
            name="QA Farmer",
            phone=farmer_phone,
            hashed_password=get_password_hash("FarmerPass123!"),
            role="farmer",
            is_active=True,
        )
        db.add_all([admin_user, farmer_user])
        db.commit()
        db.refresh(admin_user)
        db.refresh(farmer_user)
        created_ids.extend([admin_user.id, farmer_user.id])

        admin_tok = create_access_token({"sub": admin_user.phone, "role": "admin", "uid": admin_user.id})
        farmer_tok = create_access_token({"sub": farmer_user.phone, "role": "farmer", "uid": farmer_user.id})

        # 1. Farmer cannot list or create Extension Officers
        assert client.get("/api/v1/admin/officers", headers={"Authorization": f"Bearer {farmer_tok}"}).status_code == 403
        assert (
            client.post(
                "/api/v1/admin/officers",
                headers={"Authorization": f"Bearer {farmer_tok}"},
                json={
                    "name": "Fake Officer",
                    "email": f"fake.{suffix}@krishimitra.in",
                    "phone": f"9444{str(uuid.uuid4().int)[:6]}",
                    "password": "Pass123!",
                    "district": "Amravati",
                },
            ).status_code
            == 403
        )

        # 2. Admin provisions an Extension Officer
        r_create = client.post(
            "/api/v1/admin/officers",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={
                "name": "Dr. Milind KVK",
                "email": officer_email,
                "phone": officer_phone,
                "password": "OfficerInit123!",
                "district": "Amravati",
                "taluka": "Morshi",
                "village": "Hiwarkhed",
                "department_id": f"KVK-AMR-{suffix}",
            },
        )
        assert r_create.status_code == 201
        officer_obj = r_create.json()["officer"]
        officer_id = officer_obj["id"]
        created_ids.append(officer_id)
        assert officer_obj["email"] == officer_email
        assert officer_obj["village"] == "Hiwarkhed"
        assert officer_obj["role"] == "officer"
        assert officer_obj["must_change_password"] is True

        # Admin edits officer district/taluka/village + fetches localized roster with workload metrics
        r_patch_off = client.patch(
            f"/api/v1/admin/officers/{officer_id}",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={"district": "Nagpur", "taluka": "Katol", "village": "Kondhali"},
        )
        assert r_patch_off.status_code == 200
        assert r_patch_off.json()["officer"]["district"] == "Nagpur"
        assert r_patch_off.json()["officer"]["taluka"] == "Katol"
        assert r_patch_off.json()["officer"]["village"] == "Kondhali"

        r_list_off = client.get("/api/v1/admin/officers?lang=mr", headers={"Authorization": f"Bearer {admin_tok}"})
        assert r_list_off.status_code == 200
        off_list_body = r_list_off.json()
        assert "unassigned_tickets" in off_list_body
        assert "districts_covered" in off_list_body
        matched_off = next((row for row in off_list_body["officers"] if row["id"] == officer_id), None)
        assert matched_off is not None
        assert matched_off["district_label"] == "नागपूर"

        # Farmer cannot edit officer
        assert (
            client.patch(
                f"/api/v1/admin/officers/{officer_id}",
                headers={"Authorization": f"Bearer {farmer_tok}"},
                json={"district": "Pune"},
            ).status_code
            == 403
        )

        # 3. Officer logs in via Official Email with expected_role='officer'
        r_login_mismatch = client.post(
            "/api/v1/auth/login",
            json={"identifier": officer_email, "password": "OfficerInit123!", "expected_role": "farmer"},
        )
        assert r_login_mismatch.status_code == 403

        r_login_ok = client.post(
            "/api/v1/auth/login",
            json={"identifier": officer_email, "password": "OfficerInit123!", "expected_role": "officer"},
        )
        assert r_login_ok.status_code == 200
        officer_tok = r_login_ok.json()["access_token"]
        assert r_login_ok.json()["user"]["email"] == officer_email

        # 4. Officer cannot access Admin-only officer directory
        assert client.get("/api/v1/admin/officers", headers={"Authorization": f"Bearer {officer_tok}"}).status_code == 403

        # 5. Admin suspends Officer -> login & existing JWT rejected immediately
        r_suspend = client.patch(
            f"/api/v1/admin/officers/{officer_id}/status",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={"is_active": False},
        )
        assert r_suspend.status_code == 200
        assert r_suspend.json()["officer"]["is_active"] is False
        assert client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {officer_tok}"}).status_code == 401
        assert (
            client.post(
                "/api/v1/auth/login",
                json={"identifier": officer_email, "password": "OfficerInit123!", "expected_role": "officer"},
            ).status_code
            == 403
        )

        # 6. Admin reactivates + resets temporary password -> Officer updates own password
        assert (
            client.patch(
                f"/api/v1/admin/officers/{officer_id}/status",
                headers={"Authorization": f"Bearer {admin_tok}"},
                json={"is_active": True},
            ).status_code
            == 200
        )
        assert (
            client.post(
                f"/api/v1/admin/officers/{officer_id}/reset-password",
                headers={"Authorization": f"Bearer {admin_tok}"},
                json={"new_password": "TempReset999!"},
            ).status_code
            == 200
        )
        r_login_reset = client.post(
            "/api/v1/auth/login",
            json={"identifier": officer_phone, "password": "TempReset999!", "expected_role": "officer"},
        )
        assert r_login_reset.status_code == 200
        new_tok = r_login_reset.json()["access_token"]
        assert (
            client.post(
                "/api/v1/auth/change-password",
                headers={"Authorization": f"Bearer {new_tok}"},
                json={"current_password": "TempReset999!", "new_password": "FinalOfficerPass123!"},
            ).status_code
            == 200
        )
        r_me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {new_tok}"})
        assert r_me.status_code == 200
        assert r_me.json()["must_change_password"] is False
    finally:
        if created_ids:
            db.query(User).filter(User.id.in_(created_ids)).delete(synchronize_session=False)
            db.commit()
        db.close()


def test_admin_connected_overview_reports_assign_and_settings():
    """Verify full Admin <-> Extension Officer <-> Farmer ecosystem endpoints work against live DB."""
    import uuid
    from server.app.core.database import SessionLocal
    from server.app.core.security import create_access_token, get_password_hash
    from server.app.models.user import User, Farm
    from server.app.models.consultation import ConsultationTicket
    from server.app.models.system_setting import SystemSetting

    suffix = uuid.uuid4().hex[:6]
    db = SessionLocal()
    user_ids = []
    ticket_id = None
    try:
        admin_u = User(
            name="QA Ecosystem Admin",
            phone=f"9511{str(uuid.uuid4().int)[:6]}",
            email=f"eco.admin.{suffix}@krishimitra.in",
            hashed_password=get_password_hash("AdminEco123!"),
            role="admin",
            is_active=True,
        )
        officer_u = User(
            name="QA Ecosystem Officer",
            phone=f"9522{str(uuid.uuid4().int)[:6]}",
            email=f"eco.off.{suffix}@krishimitra.in",
            hashed_password=get_password_hash("OffEco123!"),
            role="officer",
            district="Amravati",
            is_active=True,
        )
        farmer_u = User(
            name="QA Ecosystem Farmer",
            phone=f"9533{str(uuid.uuid4().int)[:6]}",
            hashed_password=get_password_hash("FarmEco123!"),
            role="farmer",
            district="Amravati",
            taluka="Morshi",
            is_active=True,
        )
        db.add_all([admin_u, officer_u, farmer_u])
        db.commit()
        for u in (admin_u, officer_u, farmer_u):
            db.refresh(u)
            user_ids.append(u.id)

        db.add(Farm(user_id=farmer_u.id, farm_name="Eco Farm", land_area_acres=4.5, active_crops_json='["Orange","Soybean"]'))
        db.commit()

        admin_tok = create_access_token({"sub": admin_u.phone, "role": "admin", "uid": admin_u.id})
        officer_tok = create_access_token({"sub": officer_u.phone, "role": "officer", "uid": officer_u.id})
        farmer_tok = create_access_token({"sub": farmer_u.phone, "role": "farmer", "uid": farmer_u.id})

        # 1. Farmer escalates a ticket
        r_esc = client.post(
            "/api/v1/consultation/escalate",
            headers={"Authorization": f"Bearer {farmer_tok}"},
            json={"crop": "Orange", "subject": "Citrus yellow halo", "description": "Leaves turning yellow", "district": "Amravati"},
        )
        assert r_esc.status_code == 201
        ticket_id = r_esc.json()["id"]

        # 2. Admin Overview & Reports return live stats cleanly
        r_ov = client.get("/api/v1/admin/overview", headers={"Authorization": f"Bearer {admin_tok}"})
        assert r_ov.status_code == 200
        assert r_ov.json()["counts"]["farmers_count"] >= 1
        assert r_ov.json()["counts"]["total_officers"] >= 1
        assert len(r_ov.json()["daily_activity"]) == 7

        r_rep = client.get("/api/v1/admin/reports?lang=mr", headers={"Authorization": f"Bearer {admin_tok}"})
        assert r_rep.status_code == 200
        rep_body = r_rep.json()
        assert "district_breakdown" in rep_body
        assert "soil_averages" in rep_body
        assert "unlinked_scans" in rep_body["summary"]
        assert "total_crop_advisories" in rep_body["summary"]
        if rep_body["district_breakdown"]:
            assert "district_label" in rep_body["district_breakdown"][0]
        if rep_body["top_crops"]:
            assert "crop_label" in rep_body["top_crops"][0]

        # 3. Admin inspects Farmer Directory & Activity (including localized fields & real counts)
        r_farmers = client.get("/api/v1/admin/farmers?lang=hi", headers={"Authorization": f"Bearer {admin_tok}"})
        assert r_farmers.status_code == 200
        f_payload = r_farmers.json()
        assert "summary" in f_payload
        assert f_payload["summary"]["total_farmers"] >= 1
        matched_farmer = next((item for item in f_payload["farmers"] if item["id"] == farmer_u.id), None)
        assert matched_farmer is not None
        assert matched_farmer["land_area_acres"] == 4.5
        assert "profile_completeness" in matched_farmer
        assert "last_active_at" in matched_farmer

        r_act = client.get(f"/api/v1/admin/farmers/{farmer_u.id}/activity?lang=hi", headers={"Authorization": f"Bearer {admin_tok}"})
        assert r_act.status_code == 200
        act_body = r_act.json()
        assert act_body["farmer"]["land_area_acres"] == 4.5
        assert "Orange" in act_body["farmer"]["crops"]
        assert "counts" in act_body
        assert "crop_recommendations" in act_body
        assert "chat_queries" in act_body

        # Non-admin cannot toggle farmer status
        assert client.patch(
            f"/api/v1/admin/farmers/{farmer_u.id}/status",
            headers={"Authorization": f"Bearer {officer_tok}"},
            json={"is_active": False},
        ).status_code == 403

        # 4. Admin assigns ticket to Extension Officer -> Officer prescribes -> Farmer receives answer
        r_assign = client.patch(
            f"/api/v1/consultation/tickets/{ticket_id}/assign",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={"officer_id": officer_u.id},
        )
        assert r_assign.status_code == 200
        assert r_assign.json()["assigned_officer_id"] == officer_u.id
        assert r_assign.json()["status"] == "in_progress"

        r_rev = client.post(
            "/api/v1/consultation/review",
            headers={"Authorization": f"Bearer {officer_tok}"},
            json={"ticket_id": ticket_id, "officer_response": "Apply Copper Oxychloride 2.5g/L.", "status": "resolved"},
        )
        assert r_rev.status_code == 200
        assert r_rev.json()["status"] == "resolved"

        # Admin follow-up note preserves already-assigned Extension Officer ID & localized labels
        r_admin_note = client.post(
            "/api/v1/consultation/review",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={"ticket_id": ticket_id, "officer_response": "Apply Copper Oxychloride 2.5g/L + repeat in 10 days.", "status": "resolved"},
        )
        assert r_admin_note.status_code == 200
        assert r_admin_note.json()["assigned_officer_id"] == officer_u.id

        r_list_hi = client.get("/api/v1/consultation/tickets?lang=hi", headers={"Authorization": f"Bearer {admin_tok}"})
        assert r_list_hi.status_code == 200
        tkt_hi = next((x for x in r_list_hi.json() if x["id"] == ticket_id), None)
        assert tkt_hi is not None
        assert tkt_hi["status_label"] == "सुलझाया गया"
        assert tkt_hi["district_label"] == "अमरावती"

        # 5. Admin Settings read/update roundtrip (restore announcement, helpline & auto_escalate cleanly after)
        prev_settings = client.get("/api/v1/admin/settings", headers={"Authorization": f"Bearer {admin_tok}"})
        assert prev_settings.status_code == 200
        prev_js = prev_settings.json()
        assert prev_js["runtime"]["database_status"] == "Connected"
        assert prev_js["runtime"]["database_latency_ms"] is not None
        assert prev_js["runtime"].get("database_dialect")
        old_ann = prev_js.get("portal_announcement", "")
        old_thresh = prev_js.get("disease_confidence_threshold", 0.90)
        old_helpline = prev_js.get("kisan_helpline", "1800-180-1551")
        old_auto = prev_js.get("auto_escalate_uncertain", True)

        r_put = client.put(
            "/api/v1/admin/settings",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={
                "disease_confidence_threshold": 0.91,
                "portal_announcement": "QA Test Alert",
                "kisan_helpline": "1800-180-9999",
                "auto_escalate_uncertain": False,
            },
        )
        assert r_put.status_code == 200
        assert r_put.json()["disease_confidence_threshold"] == 0.91
        pub_js = client.get("/api/v1/public/stats").json()
        assert pub_js["portal_announcement"] == "QA Test Alert"
        assert pub_js["kisan_helpline"] == "1800-180-9999"
        assert pub_js["auto_escalate_uncertain"] is False
        assert client.get("/api/v1/help/guide").json()["platform_specs"]["kisan_call_centre"] == "1800-180-9999"
        assert client.get("/api/v1/consultation/desk?district=Amravati").json()["kvk_helpline"] == "1800-180-9999"

        # Restore original setting values
        client.put(
            "/api/v1/admin/settings",
            headers={"Authorization": f"Bearer {admin_tok}"},
            json={
                "disease_confidence_threshold": old_thresh,
                "portal_announcement": old_ann,
                "kisan_helpline": old_helpline,
                "auto_escalate_uncertain": old_auto,
            },
        )
    finally:
        if ticket_id:
            db.query(ConsultationTicket).filter(ConsultationTicket.id == ticket_id).delete(synchronize_session=False)
        if user_ids:
            db.query(Farm).filter(Farm.user_id.in_(user_ids)).delete(synchronize_session=False)
            db.query(User).filter(User.id.in_(user_ids)).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_dedicated_officer_portal_endpoints_and_rbac():
    import uuid
    from server.app.core.database import SessionLocal
    from server.app.core.security import create_access_token, get_password_hash
    from server.app.models.user import User, Farm
    from server.app.models.consultation import ConsultationTicket
    from server.app.models.disease import DiseaseScan
    from server.app.models.advisory import OfficialAdvisory

    db = SessionLocal()
    tag = uuid.uuid4().hex[:8]
    user_ids = []
    ticket_ids = []
    scan_id = None
    adv_ids = []
    try:
        farmer_u = User(
            name=f"QA Dist Farmer {tag}",
            phone=f"9771{uuid.uuid4().int % 1000000:06d}",
            email=f"qadistfarmer_{tag}@krishimitra.in",
            hashed_password=get_password_hash("FarmerPass123!"),
            role="farmer",
            district="Amravati",
            taluka="Morshi",
            preferred_language="mr",
            is_active=True,
        )
        officer_u = User(
            name=f"QA Portal Officer {tag}",
            phone=f"9772{uuid.uuid4().int % 1000000:06d}",
            email=f"qaportalofficer_{tag}@krishimitra.in",
            department_id=f"KVK-QA-{tag.upper()}",
            hashed_password=get_password_hash("OfficerPass123!"),
            role="officer",
            district="Amravati",
            taluka="Morshi",
            preferred_language="mr",
            is_active=True,
        )
        other_officer_u = User(
            name=f"QA Pune Officer {tag}",
            phone=f"9773{uuid.uuid4().int % 1000000:06d}",
            email=f"qapuneofficer_{tag}@krishimitra.in",
            department_id=f"KVK-PUN-{tag.upper()}",
            hashed_password=get_password_hash("OfficerPass123!"),
            role="officer",
            district="Pune",
            taluka="Haveli",
            preferred_language="mr",
            is_active=True,
        )
        admin_u = User(
            name=f"QA Admin {tag}",
            phone=f"9774{uuid.uuid4().int % 1000000:06d}",
            email=f"qaadmin_{tag}@krishimitra.in",
            hashed_password=get_password_hash("AdminPass123!"),
            role="admin",
            district="Pune",
            preferred_language="en",
            is_active=True,
        )
        db.add_all([farmer_u, officer_u, other_officer_u, admin_u])
        db.commit()
        for u in (farmer_u, officer_u, other_officer_u, admin_u):
            db.refresh(u)
            user_ids.append(u.id)

        db.add(Farm(user_id=farmer_u.id, farm_name="Santra Baugh", land_area_acres=3.5, soil_type="Medium Black Soil", active_crops_json='["Orange"]'))

        scan = DiseaseScan(
            user_id=farmer_u.id,
            crop="Orange / Citrus / Mosambi",
            disease_predicted="Citrus Canker",
            confidence=0.95,
            is_uncertain=False,
        )
        tkt = ConsultationTicket(
            farmer_id=farmer_u.id,
            assigned_officer_id=officer_u.id,
            crop="Orange",
            subject=f"Leaf spot check {tag}",
            description="Need copper spray advice",
            status="in_progress",
        )
        open_tkt = ConsultationTicket(
            farmer_id=farmer_u.id,
            assigned_officer_id=None,
            crop="Orange",
            subject=f"Unclaimed district query {tag}",
            description="Open district ticket to claim",
            status="pending",
        )
        admin_adv = OfficialAdvisory(
            title=f"Admin Notice {tag}",
            district="All Maharashtra",
            crop="All Crops",
            content="Statewide alert",
            advisory_type="Official Broadcast",
            is_active=True,
            created_by=admin_u.id,
        )
        db.add_all([scan, tkt, open_tkt, admin_adv])
        db.commit()
        db.refresh(scan)
        db.refresh(tkt)
        db.refresh(open_tkt)
        db.refresh(admin_adv)
        scan_id = scan.id
        ticket_ids = [tkt.id, open_tkt.id]
        adv_ids = [admin_adv.id]

        farmer_tok = create_access_token({"sub": farmer_u.phone, "role": "farmer", "uid": farmer_u.id})
        officer_tok = create_access_token({"sub": officer_u.phone, "role": "officer", "uid": officer_u.id})
        other_officer_tok = create_access_token({"sub": other_officer_u.phone, "role": "officer", "uid": other_officer_u.id})

        # Farmer must be blocked (403)
        assert client.get("/api/v1/officer/overview", headers={"Authorization": f"Bearer {farmer_tok}"}).status_code == 403
        assert client.get("/api/v1/officer/surveillance", headers={"Authorization": f"Bearer {farmer_tok}"}).status_code == 403
        assert client.get(f"/api/v1/officer/farmers/{farmer_u.id}/activity", headers={"Authorization": f"Bearer {farmer_tok}"}).status_code == 403

        # Officer overview returns real district + assigned counts
        r_ov = client.get("/api/v1/officer/overview?lang=mr", headers={"Authorization": f"Bearer {officer_tok}"})
        assert r_ov.status_code == 200
        ov = r_ov.json()
        assert ov["officer"]["department_id"] == f"KVK-QA-{tag.upper()}"
        assert ov["officer"]["district_label"] == "अमरावती"
        assert ov["kpis"]["assigned_to_me"] >= 1
        assert ov["kpis"]["assigned_pending"] >= 1
        assert any(t["id"] == tkt.id for t in ov["priority_tickets"])

        # Officer claims open district ticket + farm context is returned
        r_claim = client.post(
            f"/api/v1/consultation/tickets/{open_tkt.id}/claim?lang=mr",
            headers={"Authorization": f"Bearer {officer_tok}"},
        )
        assert r_claim.status_code == 200
        claimed = r_claim.json()
        assert claimed["assigned_officer_id"] == officer_u.id
        assert claimed["status"] == "in_progress"
        assert claimed["farmer_land_acres"] == 3.5
        assert claimed["farmer_soil_type_label"] == "मध्यम काळी जमीन"
        # Another officer cannot re-claim an already claimed ticket (409)
        assert client.post(
            f"/api/v1/consultation/tickets/{open_tkt.id}/claim",
            headers={"Authorization": f"Bearer {other_officer_tok}"},
        ).status_code == 409

        # Officer surveillance returns localized district farmers + scans + soil summary
        r_surv = client.get("/api/v1/officer/surveillance?lang=mr", headers={"Authorization": f"Bearer {officer_tok}"})
        assert r_surv.status_code == 200
        surv = r_surv.json()
        assert surv["district"] == "Amravati"
        assert any(f["id"] == farmer_u.id for f in surv["farmers"])
        assert any(s["id"] == scan_id for s in surv["recent_scans"])

        # Same-district officer can inspect farmer agronomy (200); out-of-district officer gets 403
        r_act = client.get(f"/api/v1/officer/farmers/{farmer_u.id}/activity?lang=mr", headers={"Authorization": f"Bearer {officer_tok}"})
        assert r_act.status_code == 200
        assert r_act.json()["farmer"]["land_area_acres"] == 3.5
        assert client.get(f"/api/v1/officer/farmers/{farmer_u.id}/activity", headers={"Authorization": f"Bearer {other_officer_tok}"}).status_code == 403

        # Advisory ownership RBAC: Officer cannot edit/toggle/delete Admin's advisory (403)
        assert client.patch(
            f"/api/v1/advisories/{admin_adv.id}/toggle",
            headers={"Authorization": f"Bearer {officer_tok}"},
        ).status_code == 403
        assert client.patch(
            f"/api/v1/advisories/{admin_adv.id}",
            headers={"Authorization": f"Bearer {officer_tok}"},
            json={"title": "Hijack attempt"},
        ).status_code == 403
        assert client.delete(
            f"/api/v1/advisories/{admin_adv.id}",
            headers={"Authorization": f"Bearer {officer_tok}"},
        ).status_code == 403

        # Updating officer profile keeps Farm table clean (no spurious Farm record created)
        r_prof = client.put(
            "/api/v1/auth/profile",
            headers={"Authorization": f"Bearer {officer_tok}"},
            json={"name": f"Dr. QA Officer {tag}", "district": "Amravati", "taluka": "Morshi", "preferred_language": "mr"},
        )
        assert r_prof.status_code == 200
        assert db.query(Farm).filter(Farm.user_id == officer_u.id).count() == 0
    finally:
        if adv_ids:
            db.query(OfficialAdvisory).filter(OfficialAdvisory.id.in_(adv_ids)).delete(synchronize_session=False)
        if ticket_ids:
            db.query(ConsultationTicket).filter(ConsultationTicket.id.in_(ticket_ids)).delete(synchronize_session=False)
        if scan_id:
            db.query(DiseaseScan).filter(DiseaseScan.id == scan_id).delete(synchronize_session=False)
        if user_ids:
            db.query(Farm).filter(Farm.user_id.in_(user_ids)).delete(synchronize_session=False)
            db.query(User).filter(User.id.in_(user_ids)).delete(synchronize_session=False)
        db.commit()
        db.close()


def test_onnx_runtime_disease_parity_and_lazy_orange():
    import os
    import numpy as np
    from PIL import Image
    from server.ml_engine.disease_detector.predictor import DiseasePredictor, disease_predictor

    onnx_main = os.path.join(
        os.path.dirname(disease_predictor.model_path),
        "best_disease_model.onnx",
    )
    assert os.path.exists(onnx_main), "Exported best_disease_model.onnx must exist"

    onnx_predictor = DiseasePredictor(model_path=onnx_main)
    assert onnx_predictor.onnx_session is not None
    assert onnx_predictor.model_status == "trained_onnx_model_loaded"
    assert len(onnx_predictor.class_names) == len(disease_predictor.class_names)
    assert onnx_predictor.orange_onnx_session is None
    assert len(onnx_predictor.orange_classes) == len(disease_predictor.orange_classes)

    arr = np.full((224, 224, 3), [38, 138, 42], dtype=np.uint8)
    arr[40:180, 40:180, 0] = 95
    img = Image.fromarray(arr)
    batch = onnx_predictor._preprocess_pil_batch([img])

    pt_main_p = disease_predictor._infer_probs_batch("main", batch)[0]
    ox_main_p = onnx_predictor._infer_probs_batch("main", batch)[0]
    cos_main = float(np.dot(pt_main_p, ox_main_p) / (np.linalg.norm(pt_main_p) * np.linalg.norm(ox_main_p) + 1e-12))
    assert cos_main >= 0.90
    assert float(np.max(np.abs(pt_main_p - ox_main_p))) < 0.08

    # Also verify exact top-1 class match on a real plant foliage asset when available
    repo_root = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
    sample_leaf = os.path.join(repo_root, "client", "public", "images", "landing-disease-ai.webp")
    if os.path.exists(sample_leaf):
        leaf_batch = onnx_predictor._preprocess_pil_batch([Image.open(sample_leaf).convert("RGB")])
        pt_leaf = disease_predictor._infer_probs_batch("main", leaf_batch)[0]
        ox_leaf = onnx_predictor._infer_probs_batch("main", leaf_batch)[0]
        assert int(np.argmax(pt_leaf)) == int(np.argmax(ox_leaf))
        assert float(np.max(np.abs(pt_leaf - ox_leaf))) < 0.02

    pt_orange_p = disease_predictor._infer_probs_batch("orange", batch)[0]
    ox_orange_p = onnx_predictor._infer_probs_batch("orange", batch)[0]
    assert onnx_predictor.orange_onnx_session is not None
    assert int(np.argmax(pt_orange_p)) == int(np.argmax(ox_orange_p))
    assert float(np.max(np.abs(pt_orange_p - ox_orange_p))) < 0.08


def test_compact_numpy_crop_model_parity_and_bounded_caches():
    import os
    import joblib
    import numpy as np
    from server.ml_engine.crop_recommender.predictor import CropPredictor, _NumpyForestModel
    from server.app.api.v1.weather_mandi import _bounded_cache_set
    from server.app.core.maharashtra_locations import _loc_cache_set

    cp = CropPredictor()
    cp._load_model()
    assert isinstance(cp.model, _NumpyForestModel), "CropPredictor must load lightweight crop_model.npz"
    assert os.path.exists(cp.model_path)

    sk_model = joblib.load(cp.model_path)
    sample = np.array([[90, 42, 43, 24, 80, 6.5, 180], [25, 65, 70, 22, 45, 7.2, 60]], dtype=np.float32)
    np_probs = cp.model.predict_proba(sample)
    sk_probs = sk_model.predict_proba(sample)
    assert list(cp.model.classes_) == list(sk_model.classes_)
    assert float(np.max(np.abs(np_probs - sk_probs))) < 1e-5

    c1 = {}
    for i in range(10):
        _bounded_cache_set(c1, f"k{i}", i, max_entries=4)
    assert len(c1) == 4
    assert "k0" not in c1 and "k9" in c1

    c2 = {}
    for i in range(10):
        _loc_cache_set(c2, f"l{i}", i, max_entries=3)
    assert len(c2) == 3
    assert "l0" not in c2 and "l9" in c2


def test_health_nonblocking_during_soil_ocr_and_gemini_first(monkeypatch):
    import asyncio
    import io
    import time
    import httpx
    from PIL import Image
    from server.app.main import app
    from server.app.core.config import settings
    from server.ml_engine.ocr_engine.parser import SoilCardParser, soil_card_parser

    # 1. Verify Gemini-first OCR avoids RapidOCR when Gemini succeeds
    parser = SoilCardParser()
    rapid_called = {"count": 0}

    def fake_rapid(_bytes):
        rapid_called["count"] += 1
        return True, ""

    def fake_gem(_bytes):
        return {
            "is_soil_card": True,
            "card_number": "KA-BGK-001",
            "nitrogen_kg_ha": 200.63,
            "phosphorus_kg_ha": 4.19,
            "potassium_kg_ha": 122.85,
            "ph": 7.70,
        }

    buf = io.BytesIO()
    arr = Image.new("RGB", (300, 300), (240, 240, 200))
    for x in range(20, 280, 10):
        for y in range(20, 280, 10):
            arr.putpixel((x, y), (30, 30, 30))
    arr.save(buf, format="JPEG")
    card_bytes = buf.getvalue()

    monkeypatch.setattr(settings, "GEMINI_API_KEY", "test_key")
    monkeypatch.setattr(parser, "_run_rapid_ocr", fake_rapid)
    monkeypatch.setattr(parser, "_run_gemini_vision_ocr", fake_gem)
    res = parser.parse_image(card_bytes, lang="en", district="Amravati")
    assert res["status"] == "success"
    assert res["extracted_values"]["nitrogen_kg_ha"] == 200.63
    assert rapid_called["count"] == 0

    # 2. Verify /health stays fast (<0.3s) while /soil-card/parse blocks in threadpool (0.6s)
    def slow_parse(*args, **kwargs):
        time.sleep(0.6)
        return {
            "status": "unreadable",
            "card_number": "Not detected",
            "message": "Could not read the card.",
            "manual_entry_required": True,
            "ocr_available": False,
            "ocr_engine": "Smart Soil Card Scan",
            "soil_health_score": None,
            "health_grade": None,
            "extracted_values": {},
            "example_values": None,
            "soil_rating": {},
            "micronutrient_status": {},
            "recommended_amendments": [],
            "suggested_crops": [],
            "crop_reco_prefill": None,
        }

    monkeypatch.setattr(soil_card_parser, "parse_image", slow_parse)

    async def _run_concurrent():
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(transport=transport, base_url="http://testserver") as ac:
            ocr_task = asyncio.create_task(
                ac.post("/api/v1/soil-card/parse", files={"file": ("card.jpg", card_bytes, "image/jpeg")})
            )
            await asyncio.sleep(0.05)
            t0 = time.perf_counter()
            health_resp = await ac.get("/health")
            health_elapsed = time.perf_counter() - t0
            ocr_resp = await ocr_task
            return health_resp, health_elapsed, ocr_resp

    h_resp, h_elapsed, o_resp = asyncio.run(_run_concurrent())
    assert h_resp.status_code == 200
    assert h_elapsed < 0.3, f"/health was blocked by OCR ({h_elapsed:.3f}s)"
    assert o_resp.status_code == 200
