# KrishiMitra AI — Viva & Demo Guide (5–7 Minute Walkthrough)

**Project Title:** AI-Based Farmer Query Support & Advisory System (Maharashtra In-Scope Edition)  
**Project Code:** UCBIL0771 — B.Tech Mega Project (A.Y. 2026–2027)  
**Authors:** Aditya Khandagale, Aniket Meshram, Aniket Kakde, Angad Baheti, Pavan Gitte  
**Faculty Guide:** Dr. Shashidhar Gurav, Asst. Professor, Dept. of CSBS  

---

## 1. Quick Startup Commands

Run these two commands in separate terminal tabs from the project root:

### Tab 1: Start Backend (FastAPI + AI/ML Engines)
```powershell
# From project root: C:\Users\ANIKET\Downloads\krishi-mitra-ai
& "server/.venv/Scripts/python.exe" -m uvicorn server.app.main:app --host 127.0.0.1 --port 8000
```
* **Status Log:** Look for `[DiseasePredictor] Model loaded successfully: ... best_disease_model.pth` and `Application startup complete`.
* **API Documentation:** [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)

### Tab 2: Start Frontend (Next.js 16 + React 19)
```powershell
# From client directory: C:\Users\ANIKET\Downloads\krishi-mitra-ai\client
cd client
npm run dev
```
* **Frontend Web App:** [http://localhost:3000](http://localhost:3000)

### Tab 3 (One-Time Setup): Seed Development Demo Users
```powershell
# From project root:
& "server/.venv/Scripts/python.exe" server/scripts/seed_demo_users.py
```
> **Lockout Safety:** Refuses execution if `ENV=production`. Never run in production.

---

## 2. Pre-Seeded Development Demo Accounts

| Role | Mobile (Login) | Password | District | Dashboard Features |
| :--- | :--- | :--- | :--- | :--- |
| **Farmer** | `9876543210` | `FarmerPassword123!` | Nashik | Crop Scanner, Chat, Recommender, Soil Card, Ticket Escalation |
| **Officer** | `9876543211` | `OfficerPassword123!` | Pune | Officer Review Portal, Ticket Resolution, Farmer History |
| **Admin** | `9876543212` | `AdminPassword123!` | Mumbai | System Overview, Analytics, Multi-user audit |

---

## 3. 5 to 7-Minute Viva Presentation & Live Demo Plan

### Minute 0:00 – 1:00: Problem & Maharashtra Scope
* **Opening Statement:** *"KrishiMitra AI is an agricultural decision-support system specifically tailored for Maharashtra's agro-climatic conditions. Unlike generic crop apps that hallucinate advice across 38 global crops, our project focuses with high precision on the 4 core economic crops of Western Maharashtra and Marathwada: Tomato, Potato, Grape, and Maize."*
* **Core Problem:** The 1:1,000 extension officer gap leads farmers to rely on pesticide shop dealers, causing chemical overuse and crop loss.

### Minute 1:00 – 2:30: Live Module 1 — Leaf Disease Vision with 90% Safety Gate
1. Navigate to `/dashboard/disease-detection`.
2. Select crop **Grape (द्राक्ष)** or **Tomato (टोमॅटो)**.
3. Upload a sample crop leaf image.
4. **Key Examiner Demonstration — Safety Gate:**
   * Explain the **90% Confidence Threshold**: If confidence is $\ge 90\%$, system provides certified organic and chemical sprays.
   * If confidence is $< 90\%$ (or an ambiguous image is uploaded), the system **refuses to guess**, flags `Uncertain (संदेहास्पद निदान)`, prohibits unverified chemical spraying, and provides a 1-click **Escalate to Krishi Officer** button.
   * *Demonstrate clicking "Escalate to Officer" to create a pending consultation ticket.*

### Minute 2:30 – 3:45: Live Module 2 — Crop Recommendation Engine
1. Navigate to `/dashboard/crop-recommendation`.
2. Input soil and weather parameters:
   * **Nitrogen:** `80`, **Phosphorus:** `45`, **Potassium:** `40`
   * **Temperature:** `28°C`, **Humidity:** `68%`, **pH:** `6.8`, **Rainfall:** `180 mm`
3. Click **"Get Smart Recommendation"**.
4. **Expected Output:** Top recommended crop is **Maize / Cotton**, with ranking probabilities, ideal soil type (`Medium Black / Loamy`), and major Maharashtra districts.
5. *Explain:* Powered by a trained Random Forest classifier (100 estimators) achieving 99.58% test accuracy across 12 Maharashtra crops (`server/ml_engine/crop_recommender/crop_model.joblib`).

### Minute 3:45 – 4:45: Live Module 3 — Grounded Multilingual RAG Chat & Refusal Gate
1. Navigate to `/dashboard/chatbot`.
2. Switch language to **Marathi (मराठी)**.
3. **In-Domain Query:** Type *"द्राक्षांवर भुरी रोगाचे नियंत्रण कसे करावे?"*
   * **Expected Output:** Grounded reply detailing sulfur dusting and azoxystrobin spray schedules with direct citation to **MPKV Rahuri / ICAR-NRCG Pune**.
4. **Out-of-Domain Refusal Test:** Type *"How do I fix a car transmission?"*
   * **Expected Output:** System refuses safely: *"⚠️ माहिती उपलब्ध नाही — आम्ही अनधिकृत सल्ला देण्यास नकार देत आहोत."*

### Minute 4:45 – 5:45: Live Module 4 — Live Weather & Mandi Advisories
1. Navigate to `/dashboard/weather`.
2. Switch between districts (**Nashik**, **Pune**, **Kolhapur**).
3. **Weather Tab:** Displays **Live Open-Meteo API feed** (real-time temperature, humidity, wind) and **dynamic agro-meteorological spray advisories** (e.g. postponing sprays if rain probability $> 40\%$).
4. **Mandi Tab:** Displays APMC modal prices for Tomato, Onion, Cotton, Grapes with transparent **"Demo data (Curated APMC Sample)"** badge.

### Minute 5:45 – 7:00: Live Module 5 — Krishi Extension Officer Workflow & Q&A
1. Logout from farmer and login as Extension Officer (`9876543211` / `OfficerPassword123!`).
2. Navigate to Officer tickets list.
3. View the pending ticket escalated by the farmer during Minute 2.
4. Submit expert recommendation (e.g. *"Anthracnose symptoms verified. Spray Copper Oxychloride 50% WP @ 2.5g/L."*), mark status as **Resolved**.
5. Conclude with architecture and honest limitations.

---

## 4. Module Input/Output Matrix

| Module | Sample Input | Expected Output | Status / Engine |
| :--- | :--- | :--- | :--- |
| **Disease Detection** | Leaf image (JPEG/PNG) + Crop Hint (`Tomato`) | Prediction: `Tomato Early Blight`, Confidence: `94.8%`, Marathi: `टोमॅटोवरील करपा`, Organic & Chemical treatment plan. | **REAL** (MobileNetV3-Small, PyTorch CPU) |
| **Disease Safety Gate** | Ambiguous/Blurred image | Status: `uncertain`, Confidence: `< 90%`, Prohibits spray, renders `Escalate to Officer` button. | **REAL** (0.90 Safety Threshold) |
| **Crop Recommendation** | N: 85, P: 45, K: 40, Temp: 27.5, Hum: 68, pH: 6.8, Rain: 180 | Top Crop: `Maize` (88.4%), Rankings: `Maize`, `Cotton`, `Banana`. | **REAL** (Random Forest, 99.58% test acc) |
| **Grounded Chat (In-Domain)** | *"द्राक्षांवर डाऊनी मिल्ड्यूचे नियंत्रण"* (mr) | Actionable IPM advisory citing MPKV Rahuri bulletins with spray dosage. | **REAL** (RAG Knowledge Engine) |
| **Grounded Chat (Refusal)** | *"What is quantum computing?"* | Rejection: `refused: true`, Safety message advising consultation with human experts. | **REAL** (0.65 Relevance Threshold) |
| **Soil Card Parser** | Soil card image / form input | N: 210, P: 16.5, K: 295, pH: 7.6. Rating: N-Low, P-Low, K-High. Recommends FYM and targeted urea. | **DEMO / FALLBACK** (Rule Engine) |
| **Weather Feed** | District: `Nashik` | Current: 27.1°C, Humidity: 60%, Wind: 12 km/h, 7-Day Forecast, Spray Advisory. | **REAL (Live Open-Meteo)** |
| **Mandi Market** | District: `Nashik` | Tomato ₹1850/q, Onion ₹2350/q, Grapes ₹5400/q. Tagged `Demo data`. | **DEMO (Curated Sample)** |
| **Govt Schemes** | District / Crop Query | 6 verified schemes: Namo Shetkari, PM-KISAN, ₹1 PMFBY, Magel Tyala Shet Tale, SMAM. | **REAL (Verified Database)** |
| **Officer Ticket** | Ticket ID 1 Review submission | Status updated to `resolved`, timestamped officer notes saved in PostgreSQL. | **REAL (Full PostgreSQL DB)** |

---

## 5. Automated Tests Executed & Real Results

### Backend Test Suite (`pytest server/tests -v`)
```
server/tests/test_api.py::test_root PASSED
server/tests/test_api.py::test_health PASSED
server/tests/test_api.py::test_crop_recommendation PASSED
server/tests/test_api.py::test_rag_chat_grounded PASSED
server/tests/test_api.py::test_rag_chat_refusal PASSED
server/tests/test_api.py::test_rag_low_confidence_refusal PASSED
server/tests/test_api.py::test_weather_and_mandi PASSED
server/tests/test_api.py::test_schemes PASSED
server/tests/test_disease_model.py::test_successful_loading PASSED
server/tests/test_disease_model.py::test_missing_weights PASSED
server/tests/test_disease_model.py::test_invalid_checkpoint PASSED
server/tests/test_disease_model.py::test_class_order_mismatch PASSED
server/tests/test_disease_model.py::test_threshold_uncertain_behavior PASSED
server/tests/test_disease_model.py::test_class_mapping PASSED
server/tests/test_disease_model.py::test_crop_hint_mismatch PASSED
server/tests/test_api_advanced.py::test_malformed_json_handling PASSED
server/tests/test_api_advanced.py::test_boundary_crop_recommendation_values PASSED
server/tests/test_api_advanced.py::test_unauthenticated_request_to_protected_endpoint PASSED
server/tests/test_api_advanced.py::test_invalid_token_handling PASSED
server/tests/test_api_advanced.py::test_role_based_permission_guard PASSED
server/tests/test_api_advanced.py::test_non_image_upload_rejection PASSED
server/tests/test_api_advanced.py::test_oversized_payload_handling PASSED
server/tests/test_api_advanced.py::test_disease_out_of_distribution_guard PASSED
server/tests/test_api_advanced.py::test_soil_card_unreadable_honesty PASSED
server/tests/test_api_advanced.py::test_soil_card_manual_calculation PASSED
server/tests/test_api_advanced.py::test_production_seed_safety PASSED
server/tests/test_api_advanced.py::test_response_times_within_sla PASSED
server/tests/test_api_advanced.py::test_concurrent_chat_requests PASSED

Result: 29 passed in 10.34 seconds (0 errors)
```

### Frontend Production Build (`npm run build` in `/client`)
```
✓ Compiled successfully in 4.9s
✓ Generating static pages using 19 workers (20/20) in 833ms
✓ 0 build errors across all 20 routes (/admin, /admin/farmers, /admin/queries, /admin/advisories, /admin/reports, /admin/settings, /dashboard, /dashboard/chatbot, /dashboard/crop-recommendation, /dashboard/disease-detection, /dashboard/expert-consult, /dashboard/schemes, /dashboard/soil-health, /dashboard/weather, /login, /register, /manifest.webmanifest, etc.)
```

### Playwright E2E Suite (`npm run test:e2e` in `/client`)
```
Running 6 tests using 1 worker
  ✓ Landing Page & Multilingual Switcher loads correctly
  ✓ Farmer Authentication and Navigation to Dashboard
  ✓ Chatbot RAG Grounding & Out-of-Scope Refusal Guardrail
  ✓ Disease Detection OOD Guard Protection
  ✓ Soil Health Card Unreadable Card & Manual Fallback Display
  ✓ Role-Based Access Control (Farmer cannot access /admin)

6 passed
```

---

## 6. Honest Limitations & Academic Transparency

1. **PlantVillage vs. Real Field Conditions:**
   * PlantVillage images were captured in controlled lab settings on uniform paper sheets.
   * In a real field, variable daylight, leaf shadows, overlapping foliage, dust, and multi-disease infections degrade raw CNN confidence.
   * **Our Solution:** We do not claim 99.5% field accuracy. Instead, we enforce a strict 90% threshold safety gate that routes ambiguous field images to human Krishi Officers.
2. **Kaggle Crop Recommendation Dataset:**
   * The dataset by Atharva Ingle contains well-separated synthetic agronomic clusters.
   * Real farm soils can have micro-nutrient imbalances (salinity, zinc, iron) not represented in N-P-K datasets.
3. **Mandi Market Data:**
   * Live Agmarknet government APIs experience high downtime and require complex departmental credentials.
   * We transparently classify Mandi prices as **Curated Demo Data** in both the backend JSON response and the frontend UI badge.
4. **Soil Health Card OCR:**
   * Tesseract OCR requires the native Tesseract binary installed on the host machine. If absent, the engine cleanly uses calibrated Maharashtra baseline defaults with genuine ICAR fertilizer recommendation math.

---

## 7. Data Source & Module Classification Matrix

| Module | Classification | Data Source / Technology | Live / Static / Cached / Fallback |
| :--- | :---: | :--- | :--- |
| **Disease Detection** | **REAL** | MobileNetV3-Small (`best_disease_model.pth`) | Real-time PyTorch CPU inference |
| **Crop Recommendation** | **REAL** | Scikit-learn Random Forest (`crop_model.joblib`) | Real-time ML model inference |
| **RAG Advisory Chat** | **REAL** | MPKV Rahuri / ICAR university extension docs | Grounded retrieval with keyword scoring |
| **Weather Advisory** | **REAL** | Open-Meteo API | **Live HTTP Feed** (with offline fallback) |
| **Mandi Prices** | **DEMO** | Curated Maharashtra APMC modal sample | **Static Demo Sample** (honest UI badge) |
| **Soil Card Parser** | **DEMO / FALLBACK** | Regex + Tesseract OCR + Agronomic rules | Fallback sample with real agronomic formulas |
| **Govt Schemes** | **REAL** | MahaDBT / Dept of Agriculture Maharashtra | Static extension database |
| **Consultation Tickets** | **REAL** | Neon Serverless PostgreSQL Database | **Live CRUD Database Workflow** |
