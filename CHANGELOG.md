# Changelog

All notable changes to **KrishiMitra AI** are documented in this file.  
This project adheres to [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) formatting and Semantic Versioning.

---

## [2.0.0] - 2026-12-13

### Added
- **3 Complete Role-Based Portals**:
  - **Farmer Portal (`/dashboard/*` — 12 pages)**: Personalized Overview Briefing, 142-class Disease Scanner, Grounded RAG Voice Chatbot, 7-day Weather & Spray Window, Live APMC Mandi Tracker, Crop Advisory & ICAR STCR Fertilizer Calculator, Soil Health Card OCR & Scorer, Expert Officer Consultation, Government Schemes Explorer, Unified Queries & Farm History, Farm Profile Sync, and Beginner App Guide & Audio FAQs (`/dashboard/help`).
  - **Extension Officer Portal (`/officer/*` — 5 pages)**: Officer Priority Desk (`/officer`), Farmer Consultation Review & Prescription Console (`/officer/queries`), District Advisory Broadcasts (`/officer/advisories`), District Crop & Disease Surveillance with Farmer Drill-Down (`/officer/surveillance`), and Officer Jurisdiction Profile (`/officer/profile`).
  - **Admin Portal (`/admin/*` — 7 pages)**: Live Platform Overview & 7-Day Telemetry (`/admin`), Registered Farmer Directory & CSV Export (`/admin/farmers`), Extension Officer Account Provisioning & Password Reset (`/admin/officers`), Consultation Triage & Assignment (`/admin/queries`), Official Broadcast Governance (`/admin/advisories`), Crop & Disease Reports (`/admin/reports`), and Runtime Safety Settings (`/admin/settings`).
- **ONNX Runtime Dual Vision Engine**:
  - Migrated leaf pathology inference from PyTorch (`~1,135 MB` RAM) to `onnxruntime` CPU (`153.6 MB` boot RAM), deploying `timm_convnext_tiny` across **142 disease classes** + a lazy-loaded **4-class Orange Specialist ONNX model**.
  - Enforced configurable `DISEASE_CONFIDENCE_THRESHOLD=0.90` safety gate routing uncertain scans (`<90%`) to Extension Officers.
- **39-Crop NARP Agro-Climatic Recommender**: Expanded Random Forest crop matching from 12 to **39 Maharashtra field and horticulture crops**, integrated with NARP agro-climatic zones (`MPKV Rahuri`, `Dr. PDKV Akola`, `VNMKV Parbhani`, `Dr. BSKKV Dapoli`), live APMC modal rates, and ICAR STCR acreage fertilizer dosage computation.
- **Soil Health Card RapidOCR + 100-Point Index**: Added `rapidocr-onnxruntime` document extraction with transparent unreadable-card fallback (zero fabricated baseline values) and manual N-P-K / pH / EC / OC entry.
- **Cloud Production Infrastructure**:
  - Frontend deployed as static edge export (`CF_PAGES=1`) on **Cloudflare Pages** (`https://krishimitra-ai-dw9.pages.dev`).
  - Backend deployed as containerized FastAPI Docker service on **Render** (`https://krishimitra-ai-2bgf.onrender.com`), using **Git LFS** for ONNX model weights.
  - Persistent relational storage on **Neon Serverless PostgreSQL** (13 SQLAlchemy models) and signed HTTPS media storage on **Cloudinary** (`krishimitra/disease-scans`, `krishimitra/soil-cards`, `krishimitra/consultations`).
- **PWA & Permanent Account Deletion**: Added offline shell caching (`sw.js`), Web App Manifest (`manifest.json`), left-aligned mobile navigation drawers, and self-service permanent farmer account deletion (`DELETE /api/v1/auth/account`) with cascading Cloudinary media cleanup.

### Changed
- Standardized authentication around mobile/email identifier login (`/auth/login`), English default locale (`en`) with seamless Marathi (`mr`) and Hindi (`hi`) switching, and non-blocking profile synchronization across all 12 farmer views.
- Expanded automated backend test suite (`server/tests/`) from 7 initial smoke tests to **77 passing pytest tests**.

### Removed
- Eliminated 44 unused experimental scripts and removed all client/server mock arrays, hardcoded commodity tables, and demo quick-login buttons (`audit-fake-data.mjs`: 0 violations).
- Replaced paid S3 SDK configuration with Cloudinary signed HTTPS upload/delete and free MET Norway / OpenWeather + Agmarknet caching.

### Security
- Enforced server-side RBAC dependencies (`farmer`, `officer`, `admin`), IDOR-protected user/district scoping, 10 MB upload caps (`HTTP 413`), SQLAlchemy parameterized queries, `bcrypt` password hashing, and security response headers (`nosniff`, `DENY`, `strict-origin-when-cross-origin`).

---

## [1.0.0] - 2026-10-12

### Added
- Initial full-stack architecture with FastAPI v1, Next.js 16 App Router, trilingual (`mr`/`hi`/`en`) dictionary, Web Speech API STT & Google `hi-IN` TTS, 21-class PlantVillage baseline, grounded 10-document ICAR/MPKV RAG engine, and SQLite persistence.
