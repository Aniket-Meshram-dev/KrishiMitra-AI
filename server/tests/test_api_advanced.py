import io
import time
import pytest
import subprocess
import sys
import os
from PIL import Image
from fastapi.testclient import TestClient

from server.app.main import app
from server.app.core.security import create_access_token

client = TestClient(app)

def test_malformed_json():
    """Verify that malformed JSON payloads return 422 Unprocessable Entity and never unhandled 500."""
    response = client.post(
        "/api/v1/recommendation/crop",
        content="{\"nitrogen\": 80, \"phosphorus\": invalid_json}",
        headers={"Content-Type": "application/json"}
    )
    assert response.status_code == 422
    assert "detail" in response.json()

def test_invalid_boundary_values_crop_recommendation():
    """Verify that inputs outside valid agronomic ranges (e.g. pH > 14, negative rainfall) return 422."""
    payload = {
        "nitrogen": -50.0,       # Invalid: negative
        "phosphorus": 45.0,
        "potassium": 40.0,
        "temperature": 120.0,    # Unrealistic temperature
        "humidity": 150.0,       # Invalid: > 100%
        "ph": 16.0,              # Invalid: pH > 14
        "rainfall": -10.0        # Invalid: negative
    }
    response = client.post("/api/v1/recommendation/crop", json=payload)
    assert response.status_code == 422

def test_auth_unauthorized_access():
    """Verify that protected endpoints reject missing or invalid JWT tokens with 401."""
    # 1. No token
    response_no_token = client.get("/api/v1/disease/history")
    assert response_no_token.status_code in (401, 403)

    # 2. Forged / invalid token
    response_invalid_token = client.get(
        "/api/v1/disease/history",
        headers={"Authorization": "Bearer forged_invalid_jwt_signature_xyz"}
    )
    assert response_invalid_token.status_code in (401, 403)

def test_role_based_permission_guard():
    """Verify that a farmer cannot call officer prescription endpoints."""
    # Create valid farmer token
    farmer_token = create_access_token(data={"sub": "7028143749", "role": "farmer", "name": "Aniket Meshram"})
    
    # Attempt to submit an officer prescription
    review_payload = {
        "ticket_id": 1,
        "officer_response": "Unauthorized prescription attempt by farmer",
        "status": "resolved"
    }
    response = client.post(
        "/api/v1/consultation/review",
        json=review_payload,
        headers={"Authorization": f"Bearer {farmer_token}"}
    )
    # Must be forbidden (403)
    assert response.status_code == 403
    assert "officer" in response.json().get("detail", "").lower() or "forbidden" in response.json().get("detail", "").lower()

def test_non_image_upload_rejection():
    """Verify that non-image binary or text files uploaded to disease detection fail gracefully."""
    fake_txt_file = io.BytesIO(b"Hello world, this is a plain text file pretending to be an image")
    response = client.post(
        "/api/v1/disease/detect",
        files={"file": ("malicious.txt", fake_txt_file, "text/plain")},
        data={"crop_hint": "Tomato"}
    )
    assert response.status_code in (400, 415, 422) or (
        response.status_code == 200 and response.json().get("status") in ("rejected", "error")
    )

def test_oversized_payload_handling():
    """Verify that oversized files (e.g. >10MB) are rejected without crashing the worker."""
    # Create a dummy payload simulating oversized upload
    oversized_data = io.BytesIO(b"0" * (11 * 1024 * 1024)) # 11 MB
    response = client.post(
        "/api/v1/disease/detect",
        files={"file": ("huge_file.jpg", oversized_data, "image/jpeg")},
        data={"crop_hint": "Tomato"}
    )
    assert response.status_code in (400, 413, 422) or (
        response.status_code == 200 and response.json().get("status") in ("rejected", "error")
    )

def test_production_seed_safety():
    """Verify that seed_demo_users.py strictly aborts with code 1 when ENV=production."""
    env = os.environ.copy()
    env["ENV"] = "production"
    
    script_path = os.path.join(os.path.dirname(__file__), "..", "scripts", "seed_demo_users.py")
    res = subprocess.run([sys.executable, script_path], env=env, capture_output=True, text=True)
    
    assert res.returncode == 1
    assert "Refusing to run seed_demo_users.py in PRODUCTION environment" in res.stdout

def test_benchmark_latency_chat():
    """Measure exact CPU response time for chat RAG against <3.0s target."""
    payload = {
        "message": "टोमॅटो करपा रोगाची लक्षणे काय आहेत?",
        "language": "mr",
        "crop_context": "Tomato"
    }
    t0 = time.perf_counter()
    response = client.post("/api/v1/chat/query", json=payload)
    elapsed = time.perf_counter() - t0
    
    assert response.status_code == 200
    print(f"\n[LATENCY BENCHMARK] Chat RAG Latency: {elapsed*1000:.1f}ms (Target: < 3000ms)")
    assert elapsed < 3.0, f"Chat response took {elapsed:.2f}s, exceeding 3.0s target"

def test_benchmark_latency_disease_prediction():
    """Measure exact CPU response time for disease detector inference against <10.0s cold-CPU target."""
    import numpy as np
    np.random.seed(42)
    arr = np.zeros((224, 224, 3), dtype=np.uint8)
    arr[:, :, 0] = np.random.randint(25, 55, size=(224, 224))
    arr[:, :, 1] = np.random.randint(110, 175, size=(224, 224))
    arr[:, :, 2] = np.random.randint(25, 55, size=(224, 224))
    img = Image.fromarray(arr)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    buf.seek(0)
    
    t0 = time.perf_counter()
    response = client.post(
        "/api/v1/disease/detect",
        files={"file": ("leaf.jpg", buf, "image/jpeg")},
        data={"crop_hint": "Tomato"}
    )
    elapsed = time.perf_counter() - t0
    
    assert response.status_code == 200
    print(f"\n[LATENCY BENCHMARK] Disease Predictor Latency: {elapsed*1000:.1f}ms (Target: < 10000ms)")
    assert elapsed < 10.0, f"Disease inference took {elapsed:.2f}s, exceeding 10.0s target"
