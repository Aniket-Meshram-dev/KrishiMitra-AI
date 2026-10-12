# KrishiMitra AI (कृषी मित्र AI)
### AI-Based Farmer Query Support & Advisory System (Maharashtra Edition)
**B.Tech Mega Project (UCBIL0771) — KIT's College of Engineering (Autonomous), Kolhapur (A.Y. 2026–2027)**  
**Authors:** Aditya Khandagale, Aniket Meshram, Aniket Kakde, Angad Baheti, Pavan Gitte  
**Project Guide:** Dr. Shashidhar Gurav, Assistant Professor, Dept. of Computer Science & Business Systems  
**GitHub Repository:** [Aniket-Meshram-dev/KrishiMitra-AI](https://github.com/Aniket-Meshram-dev/KrishiMitra-AI)

---

## 1. Project Overview & Scope
KrishiMitra AI is an intelligent, grounded agricultural advisory platform built to address the critical 1:1,000 extension officer gap in Maharashtra. Smallholder farmers can access expert-grade advice in **Marathi (मराठी)**, **Hindi (हिंदी)**, and **English** using voice or text.

### In-Scope Agronomic Focus (Maharashtra)
* **Plant Disease Detection (Phase 1 In-Scope):**
  * **Tomato (10 classes):** Bacterial Spot, Early Blight, Late Blight, Leaf Mold, Septoria, Spider Mites, Target Spot, Mosaic Virus, Yellow Leaf Curl, Healthy.
  * **Potato (3 classes):** Early Blight, Late Blight, Healthy.
  * **Grape (4 classes):** Black Rot, Esca (Black Measles), Leaf Blight (Isariopsis), Healthy.
  * **Maize/Corn (4 classes):** Common Rust, Gray Leaf Spot, Northern Leaf Blight, Healthy.
  * *Total: 21 In-Scope Classes (PlantVillage Filtered).*
* **Safety Gate (90% Confidence Threshold):** If top prediction probability is $< 0.90$, the system flags the result as **Uncertain (कमी खात्री)** and recommends consulting a Krishi Officer rather than giving speculative advice.
* **Crop Recommendation:** 12 Maharashtra-adapted crops (`maize, cotton, banana, grapes, pomegranate, mango, orange, chickpea, pigeonpeas, mungbean, blackgram, lentil`).
  * Benchmarked: Random Forest (99.90% CV), Gradient Boosting (99.38% CV), Decision Tree (99.69% CV). Best model serialized with **99.58% held-out test accuracy**.
* **Grounded RAG Knowledge Base:** Verified agronomical literature from **MPKV Rahuri**, **ICAR-NRCG Pune**, and **KVKs**. Out-of-domain queries are safely refused with citations.
* **100% Free Architecture:** Runs locally on CPU with zero mandatory paid cloud services (SQLite, local vector matching, Web Speech API).

---

## 2. Clean Project Architecture

```
krishi-mitra-ai/
├── docs/                                  # Documentation First (Single Source of Truth)
│   ├── PRD.md                             # Product Requirements Document
│   ├── SRS.md                             # IEEE 830 Software Requirements Specification
│   ├── ARCHITECTURE.md                    # System Architecture with Mermaid Diagrams
│   ├── API_SPECIFICATION.md               # Complete REST API Contract
│   ├── DATABASE_SCHEMA.md                 # SQLAlchemy & SQLite DDL Specification
│   ├── ML_AI_PIPELINE.md                  # Machine Learning & AI Pipeline Specification
│   └── ROADMAP.md                         # Milestones and Verification Roadmap
│
├── server/                                # Backend Server (FastAPI + AI/ML Engines)
│   ├── app/
│   │   ├── api/v1/                        # REST API routes (Auth, Disease, Reco, Chat, Weather, Soil, Schemes, Consult)
│   │   ├── core/                          # Settings (.env), Security (JWT/bcrypt), Database
│   │   ├── models/                        # SQLAlchemy database models (Users, Scans, Tickets, etc.)
│   │   ├── schemas/                       # Pydantic request/response validation schemas
│   │   └── main.py                        # FastAPI entry point & CORS configuration
│   ├── ml_engine/
│   │   ├── crop_recommender/              # Trained Random Forest model (crop_model.joblib), train.py
│   │   ├── disease_detector/              # PyTorch inference, labels.py, train_disease_colab.ipynb
│   │   ├── rag_knowledge/                 # seed_documents.json, rag_engine.py
│   │   ├── ocr_engine/                    # parser.py for Soil Health Cards
│   │   └── reports/                       # Benchmark reports & evaluation JSONs
│   ├── tests/                             # Pytest automated test suite (7/7 Passed)
│   ├── requirements.txt                   # Backend Python dependencies
│   ├── .env.example & .env                # Runtime environment variables
│   └── README.md                          # Server setup & run guide
│
├── client/                                # Frontend Client (Next.js 16 + React 19)
│   ├── app/
│   │   ├── dashboard/
│   │   │   ├── chatbot/                   # Grounded RAG Voice & Text Assistant
│   │   │   ├── disease-detection/         # Leaf Scanner with 90% threshold warning
│   │   │   ├── crop-recommendation/       # Soil NPK & Climate matching
│   │   │   ├── soil-health/               # Soil Health Card OCR extraction
│   │   │   ├── weather/                   # Maharashtra district weather & APMC mandi rates
│   │   │   ├── schemes/                   # Namo Shetkari, PM-Kisan & PMFBY explorer
│   │   │   └── expert-consult/            # Query escalation & Officer desk
│   │   └── page.tsx                       # Landing showcase
│   ├── components/                        # UI and layout components
│   ├── lib/
│   │   ├── api-client.ts                  # Fetch bridge to FastAPI
│   │   └── i18n.ts                        # Marathi, Hindi, English dictionaries
│   ├── package.json                       # Frontend dependencies
│   ├── .env.example & .env.local          # Client environment variables
│   └── README.md                          # Client setup & run guide
│
└── README.md                              # Master project guide
```

---

## 3. End-to-End Execution Guide

### Terminal 1: Launch Backend Server (`/server`)
```bash
# Navigate to server directory
cd server

# Activate Python 3.11 virtual environment
# On Windows PowerShell:
.venv\Scripts\Activate.ps1

# Start FastAPI server on port 8000
uvicorn server.app.main:app --host 127.0.0.1 --port 8000 --reload
```
* Backend API: `http://localhost:8000/api/v1`
* Interactive API Documentation (Swagger UI): `http://localhost:8000/docs`

---

### Terminal 2: Launch Frontend Web App (`/client`)
```bash
# Navigate to client directory
cd client

# Start Next.js development server on port 3000
npm run dev
```
* Frontend Application: `http://localhost:3000`

---

## 4. Development Demo Accounts & Seeding

For local development and academic evaluation, seed the database with one representative of each system role:

```powershell
# Run the local-only development seeding script (refuses to run when ENV=production)
& "server/.venv/Scripts/python.exe" server/scripts/seed_demo_users.py
```

| Role | Mobile (Login) | Password | Default District | Access & Features |
| :--- | :--- | :--- | :--- | :--- |
| **Farmer** | `9876543210` | `FarmerPassword123!` | Nashik | Farmer Dashboard, Disease Scan, Soil OCR, Advisory Chat, Ticket Escalation |
| **Officer** | `9876543211` | `OfficerPassword123!` | Pune | Officer Review Portal, Ticket Resolution, Farmer Consultation |
| **Admin** | `9876543212` | `AdminPassword123!` | Mumbai | Admin Analytics, User Management, System Oversight |

> **Security Note:** Demo credentials are development-only and are never embedded in application startup or production configurations.

---

## 5. Verification & Test Results

### 1. Backend Pytest Automated Suite (29/29 Passed)
Ran `pytest server/tests -v`:
```
======================== 29 passed, 43 warnings in 10.34s ========================
```
Covers: Functional CRUD, ML inference, RAG grounding, Out-of-Scope refusals, Out-of-Distribution leaf guards, Soil card unreadable honesty, Boundary validations, Auth/RBAC permissions, Malformed payloads, Rate limiting, and Production seed safety locks.

### 2. Frontend Turbopack Production Build
Ran `npm run build` in `/client`:
```
✓ Compiled successfully in 4.9s
✓ Generating static pages using 19 workers (20/20) in 833ms
✓ 0 errors, all 20 routes statically optimized (including PWA manifest and Admin subpages)
```

### 3. Automated Playwright E2E Suite
Run core functional, authentication, and role guard tests:
```bash
cd client
npm run test:e2e
```

### 4. Containerized Stack (Docker Compose)
Launch both backend and frontend in containers:
```bash
docker compose up --build
```

### 5. Quality, Security & Deployment Deliverables
* **QA Test Report:** [`docs/QA_TEST_REPORT.md`](docs/QA_TEST_REPORT.md) (Full test matrix, bug log of 16 fixed issues, latency numbers, and Lighthouse scores)
* **Security & Penetration Audit:** [`docs/SECURITY_REPORT.md`](docs/SECURITY_REPORT.md) (OWASP Top 10 analysis, JWT, IDOR, file upload sanitization, and security headers)
* **Production Deployment Guide:** [`docs/DEPLOYMENT_GUIDE.md`](docs/DEPLOYMENT_GUIDE.md) (100% Free-tier deployment on Vercel + Render + Neon with 512MB RAM proof)
* **Examiner & Viva Demo Walkthrough:** [`docs/VIVA_DEMO_GUIDE.md`](docs/VIVA_DEMO_GUIDE.md) (5-7 minute live demonstration plan)

---

## 6. Project Artifacts & Honest Limitations

| Item | Status | Verified File / Evidence | Notes & Limitations |
| :--- | :---: | :--- | :--- |
| **Crop Recommendation Model** | **REAL (Trained ML)** | `server/ml_engine/crop_recommender/crop_model.joblib` | Random Forest (100 trees), 99.58% test accuracy on 12 Maharashtra crops. Clean synthetic Kaggle dataset. |
| **Disease Vision Model** | **REAL (Trained DL)** | `server/ml_engine/disease_detector/best_disease_model.pth` | MobileNetV3-Small (21 classes, 4 crops). 99.50% val acc verified in checkpoint; ~99.8% test acc is unverified (reported by student). Lab background images only. Strict 90% threshold safety gate. |
| **RAG Knowledge Base** | **REAL (Grounded)** | `server/ml_engine/rag_knowledge/seed_documents.json` | 8 verified extension docs from MPKV Rahuri / ICAR. Rejection threshold 0.65 refuses ungrounded queries. |
| **Weather Advisory** | **REAL (Live Feed)** | `server/app/api/v1/weather_mandi.py` | Live Open-Meteo API integration with dynamic agro-spray advisory; falls back to curated sample if offline. |
| **Mandi Market Prices** | **DEMO (Curated)** | `server/app/api/v1/weather_mandi.py` | Curated Maharashtra APMC modal price sample. Transparently labeled "Demo data" in API and UI. |
| **Soil Card OCR** | **DEMO / FALLBACK** | `server/ml_engine/ocr_engine/parser.py` | Uses Tesseract when binary is installed; falls back to Maharashtra baseline with real ICAR fertilizer rating math. |
| **Government Schemes** | **REAL (Extension)** | `server/app/api/v1/schemes.py` | 6 verified Maharashtra state and central schemes with official MahaDBT links. |
| **Expert Escalation** | **REAL (Full DB)** | `server/app/api/v1/consultation.py` | Full SQLAlchemy + Neon PostgreSQL ticket creation, officer response, and review workflow. |
