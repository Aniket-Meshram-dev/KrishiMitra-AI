# Implementation Roadmap & Verification Plan
## Project: KrishiMitra AI (Maharashtra Edition)

---

## 1. Phased Execution Overview

```
  +---------------------------------------------------------------------------------------+
  |  STEP 3: Comprehensive Documentation in /docs (PRD, SRS, ARCH, API, DB, ML, ROADMAP)  |  [COMPLETED]
  +---------------------------------------------------------------------------------------+
                                             |
                                             v
  +---------------------------------------------------------------------------------------+
  |  STEP 4: Project Structure Segregation                                                |  [VERIFIED & IN PROGRESS]
  |  - /client: Next.js 16 app cleanly migrated, verified with Turbopack build             |
  |  - /server: FastAPI skeleton, .venv, requirements.txt, .env.example                   |
  +---------------------------------------------------------------------------------------+
                                             |
                                             v
  +---------------------------------------------------------------------------------------+
  |  STEP 5: Phased Implementation                                                        |
  |  - Phase 1: Server Core, Config, Database Models & Authentication (JWT/Roles)         |
  |  - Phase 2: ML Engines (Disease 21-classes, Crop Recommender, Ingestion, OCR)          |
  |  - Phase 3: REST API Service Endpoints (/disease, /chat, /reco, /weather, /schemes)   |
  |  - Phase 4: Client Integration (/client/lib/api-client.ts, dynamic data binding)      |
  |  - Phase 5: Client New Pages (Crop Reco, Soil Health, Schemes, Expert Consult)        |
  |  - Phase 6: Regionalization (Maharashtra Districts, Mandis, Marathi/Hindi/English)   |
  |  - Phase 7: Verification Tests, Colab Training Guide, Runbooks & READMEs              |
  +---------------------------------------------------------------------------------------+
```

---

## 2. Milestone Deliverables & Acceptance Checklist

### Milestone 1: Server Foundation & Core Auth
* [ ] FastAPI app runs on `http://localhost:8000` with `/api/v1` routers and Swagger docs at `/docs`.
* [ ] SQLite database initialized with tables for Users, DiseaseScans, SoilRecords, Consultations.
* [ ] Auth APIs: Register, Login, and Me with password hashing and JWT token verification.

### Milestone 2: Machine Learning & Grounded AI Core
* [ ] 21-class Maharashtra leaf disease predictor with labels in Marathi, Hindi, and English.
* [ ] PyTorch MobileNetV3 / EfficientNet inference module + graceful fallback with mock diagnostic engine for untested weights.
* [ ] Self-contained Google Colab training notebook (`train_disease_colab.ipynb`) for training on free GPU without data leakage.
* [ ] Scikit-learn Crop Recommender trained on 12 filtered Maharashtra crops with benchmark report comparing Random Forest vs Decision Tree vs XGBoost.
* [ ] Local RAG knowledge base seeded with MPKV Rahuri / ICAR guides, vector search, and citation grounding.

### Milestone 3: Live Application Services
* [ ] `/api/v1/disease/detect` endpoint enforcing `DISEASE_CONFIDENCE_THRESHOLD = 0.90`.
* [ ] `/api/v1/chat/query` endpoint with RAG context grounding and out-of-domain safe refusal.
* [ ] `/api/v1/recommendation/crop` and `/recommendation/fertilizer` calculation endpoints.
* [ ] `/api/v1/weather-mandi/weather` and `/mandi` serving Pune, Nashik, Kolhapur, Sangli, etc.
* [ ] `/api/v1/soil-card/parse` OCR endpoint with nutrient classification.
* [ ] `/api/v1/schemes` serving Maharashtra and Central agricultural schemes.
* [ ] `/api/v1/consultation/escalate` ticket submission and officer response endpoints.

### Milestone 4: Client UI Integration & New Pages
* [ ] Replaced static mocks in `/client` with calls to `/server` via `/client/lib/api-client.ts`.
* [ ] New page: Crop Recommendation (`/dashboard/crop-recommendation`).
* [ ] New page: Soil Health Card OCR (`/dashboard/soil-health`).
* [ ] New page: Government Schemes (`/dashboard/schemes`).
* [ ] New page: Expert Consultation (`/dashboard/expert-consult`).
* [ ] Updated Mandi and Weather dashboards with Maharashtra districts and commodities.
* [ ] Full Marathi, Hindi, and English translation toggles.

### Milestone 5: Verification & Quality Assurance
* [ ] End-to-end integration tests with Pytest.
* [ ] Frontend build verification (`npm run build`).
* [ ] Documentation, `.env.example`, and comprehensive `README.md` files for both server and client.
