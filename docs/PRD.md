# KrishiMitra AI — Product Requirements Document (PRD)

**Product:** KrishiMitra AI (कृषी मित्र AI) — AI-Based Precision Agriculture & Tri-Portal Advisory Platform (Maharashtra Edition)  
**Version:** 2.0.0  
**Status:** Production Deployed (`Cloudflare Pages` + `Render Docker` + `Neon Postgres` + `Cloudinary`)  
**Author:** Aniket Meshram (`Aniket-Meshram-dev`)  
**Academic Reference:** B.Tech Mega Project (`UCBIL0771`), KIT's College of Engineering (Autonomous), Kolhapur  
**Source of Truth:** Every requirement and endpoint below is verified against source code in `client/app/` and `server/app/`.

---

## 1. Executive Summary & Problem Statement

Smallholder farmers across Maharashtra's 36 districts face recurring yield loss (`15–25%`) caused by:
1. **Delayed Disease & Pest Identification:** Early lesions on Nagpur Santra, Cotton, Soybean, Grapes, Pomegranate, and Vegetables go misdiagnosed until severe orchard/field damage occurs.
2. **Acute Extension Officer Deficit:** Fewer than 1 KVK / Agriculture Extension Officer per 1,000+ farm households leaves rural growers without timely expert prescriptions.
3. **Hallucination Danger in Unconstrained AI:** Generic LLMs fabricate fertilizer ratios or pesticide dosages without clinical gating, risking soil toxicity or crop burn.
4. **Language & Literacy Barriers:** Fragmented English-only portals exclude grassroots Marathi and Hindi farmers who need voice input, one-tap audio playback, and visual manuals.

**Product Vision:** KrishiMitra AI bridges farmers, district Extension Officers, and platform administrators in one cohesive, trilingual (**English**, **Marathi**, **Hindi**) ecosystem backed by ONNX deep-vision diagnostics, strict **90% confidence safety gating**, grounded **MPKV/ICAR** retrieval, and live environmental feeds.

---

## 2. Target User Personas

| Persona | Profile & Jurisdiction | Primary Goals | Access Portal & Auth |
|---|---|---|---|
| **Farmer (Grower)** | Maharashtra smallholder (`36` districts, `39` crops, e.g., Amravati Orange grower) | Instant leaf disease scans, voice AI Q&A, spray-safe weather, live APMC prices, Soil Health NPK score, Extension Officer prescriptions | `/dashboard/*` (12 pages) — JWT via 10-digit mobile + password |
| **Extension Officer (KVK)** | District Agronomist / Plant Pathologist (e.g., `KVK-AMR-7009`) | Triage & claim district farmer tickets, inspect attached photos, prescribe organic/chemical treatments, publish district alerts, monitor crop/soil surveillance | `/officer/*` (5 pages + 5 Field Tools) — Provisioned by Admin, JWT via email/mobile |
| **Platform Administrator** | State/System Governance Coordinator | Monitor 7-day telemetry, audit farmer accounts, provision & reset Extension Officer credentials, assign tickets, regulate `0.90` confidence gate & helpline | `/admin/*` (7 pages) — Elevated JWT + admin gate |

---

## 3. Product Scope (Implemented — Verified in Codebase)

| Portal / Domain | Implemented Modules | Verified Routes |
|---|---|---|
| **Public & Auth** | Animated SaaS Landing (`/`), 2-step Farmer Registration (`/register`), 3-role Tabbed Login (`/login`), Permanent Account Deletion | `/`, `/register`, `/login`, `DELETE /api/v1/auth/account` |
| **Farmer Portal (12 Routes)** | Personalized Briefing Dashboard, 142-Class Leaf Scanner, Grounded Voice AI Chatbot, 7-Day Spray Weather, Live APMC Mandi Tracker, 39-Crop & ICAR STCR Fertilizer Advisory, Soil Card OCR & Scorer, Expert Officer Consultation, Govt Schemes Explorer, Unified Query History, Farm Profile Sync, Beginner Manual & Audio FAQs | `/dashboard`, `/disease-detection`, `/chatbot`, `/weather`, `/mandi`, `/crop-recommendation`, `/soil-health`, `/expert-consult`, `/schemes`, `/queries`, `/profile`, `/help` |
| **Officer Portal (5 Routes)** | Officer Priority Desk, Farmer Consultation Review & Treatment Prescriptions, District Broadcast Advisories, District Crop/Soil/Disease Surveillance & Farmer Drill-Down, Jurisdiction Profile | `/officer`, `/officer/queries`, `/officer/advisories`, `/officer/surveillance`, `/officer/profile` |
| **Admin Portal (7 Routes)** | Live Overview Telemetry, Farmer Directory + CSV Export, Officer Provisioning & Reset Password, Query Triage & Assignment, Broadcast Governance, Crop & Disease Reports, Runtime Confidence Gate & Service Settings | `/admin`, `/admin/farmers`, `/admin/officers`, `/admin/queries`, `/admin/advisories`, `/admin/reports`, `/admin/settings` |

---

## 4. Functional Requirements & User Stories

### 4.1 Plant Pathology Vision & 90% Clinical Safety Gate (`F-01`)
> **As a Farmer**, I want to capture or upload a crop leaf photograph across 39 Maharashtra crops, so that I receive an immediate, clinically safe disease identification or an automatic recommendation to consult my district Extension Officer.

- Accepts `.jpg`, `.jpeg`, `.png`, `.webp` up to `10 MB` (`HTTP 413` above limit).
- Runs **ONNX `timm_convnext_tiny`** (`142` trained classes) with automatic routing to **Orange Specialist ONNX** (`4` classes) when Orange/Citrus is detected or selected.
- Uploads leaf media asynchronously/signed to **Cloudinary** (`krishimitra/disease-scans`).
- When `confidence < threshold` (`0.90` default, dynamically configurable in `/admin/settings`), marks `is_uncertain = true` and prompts one-click escalation to the district Officer Desk.

### 4.2 Grounded RAG Assistant & Trilingual Voice Accessibility (`F-02`)
> **As a Farmer**, I want to ask agronomic questions in English, Marathi, or Hindi by voice or image and hear responses read aloud clearly, so that low literacy never blocks accurate crop guidance.

- Grounds responses over **10 verified Maharashtra institutional docs** (`MPKV Rahuri`, `ICAR-CCRI`, `NRCG Pune`, `CICR Nagpur`) with optional **Gemini 3.1 Flash Lite** synthesis and source citations.
- Out-of-domain non-agricultural prompts are safely refused with officer escalation links.
- Client-side Web Speech STT + **pinned `hi-IN` TTS (`client/lib/use-speech-tts.ts`)** provides consistent audio playback on Desktop and Android WebViews.

### 4.3 Crop Recommendation, Soil Card OCR & Weather/Mandi Intelligence (`F-03` – `F-06`)
- **Soil Health Card (`POST /soil-card/parse`, `/calculate`):** Extracts N, P, K, pH, EC, OC via RapidOCR and scores soil health (`0–100`). Unreadable images explicitly set `manual_entry_required = true` with zero fabricated baseline numbers.
- **39-Crop Recommender & ICAR STCR (`POST /recommendation/crop`, `/fertilizer`):** Combines Random Forest probability matching, NARP agro-climatic zone soil profiles, live APMC prices, and farm-acreage scaled Urea/DAP/SOP bags.
- **Live Weather & APMC (`GET /weather-mandi/weather`, `/mandi`):** Queries MET Norway / OpenWeather for spray-window suitability (wind + rain) across `36` districts and `data.gov.in` Agmarknet rates cached in PostgreSQL.

### 4.4 Tri-Portal Consultation & Broadcast Lifecycle (`F-07`)
- Farmers file symptom tickets (`POST /consultation/escalate` or `/escalate-with-image`) linked to saved scans and farm land records.
- Administrators oversee unassigned tickets (`PATCH /consultation/tickets/{id}/assign`) or respond directly.
- Extension Officers claim open district tickets (`POST /consultation/tickets/{id}/claim`), send verified prescriptions (`POST /consultation/review`), and publish targeted district or crop alerts (`POST /advisories`) that immediately appear on matching farmer dashboards.

---

## 5. User Flow Diagrams

### Flow 1 — Role-Based Authentication & Portal Routing

```mermaid
flowchart TD
    Visitor["Visitor Lands on krishimitra-ai-dw9.pages.dev"] --> Action{"Choose Action"}
    Action -->|New Farmer| Reg["/register: Step 1 Identity + Step 2 District/Taluka/Village/Crops"]
    Reg -->|POST /api/v1/auth/register| Token["JWT Issued + Role: farmer"]
    Action -->|Existing Account| Login["/login: Select Role Tab"]
    Login -->|Farmer Tab| L1["Mobile / Email + Password"]
    Login -->|Extension Officer Tab| L2["Official Email / Mobile + Temp or Active Password"]
    Login -->|Administrator Tab| L3["Admin Email / Mobile + Password"]
    L1 -->|POST /api/v1/auth/login| Route{"JWT Role Check"}
    L2 -->|POST /api/v1/auth/login| Route
    L3 -->|POST /api/v1/auth/login| Route
    Route -->|role = farmer| FP["/dashboard (12 Farmer Pages)"]
    Route -->|role = officer| OP["/officer (5 Officer Pages + 5 Field Tools)"]
    Route -->|role = admin| AP["/admin (7 Admin Governance Pages)"]
```

### Flow 2 — Leaf Disease Scan -> 90% Safety Gate -> Officer Prescription

```mermaid
flowchart LR
    Scan["Upload Leaf Photo (max 10 MB)"] --> Cloud["Signed Upload -> Cloudinary"]
    Scan --> ONNX["ONNX ConvNeXt-Tiny / Orange Specialist"]
    ONNX --> Gate{"confidence >= threshold (0.90)?"}
    Gate -->|Yes| Verified["Return Symptoms + Organic/Chemical Dosages + Save Scan"]
    Gate -->|No / Ambiguous| Uncert["Flag Uncertain + Prompt Officer Escalation"]
    Uncert --> Escalate["POST /consultation/escalate -> Status: pending"]
    Escalate --> Claim["Officer Claims & Inspects Photo on /officer/queries"]
    Claim --> Prescribe["POST /consultation/review -> Status: resolved"]
    Prescribe --> Notify["Prescription Appears on Farmer /dashboard & /expert-consult"]
```

---

## 6. Non-Functional Requirements

| Category | Requirement | Implementation Verification |
|---|---|---|
| **Cloud Memory Budget** | Fit full ML inference within `512 MB` container limit | ONNX Runtime CPU (`153.6 MB` boot RAM, `USE_ONNX_RUNTIME=1`) vs `1,135.7 MB` PyTorch |
| **Multilingual Integrity** | Zero compound bilingual labels; English default (`en`) with `mr`/`hi` toggle | Verified clean English/Marathi/Hindi dictionaries in `client/lib/i18n.ts` |
| **Zero Fabricated Data** | Zero hardcoded commodities, OCR baselines, or dummy stats | Enforced by `audit-fake-data.mjs` (`0` violations) & DB-backed telemetry |
| **Accessibility & Mobile** | Mobile drawer positioned on left side, `>=44px` touch targets, voice I/O | Left-anchored mobile sidebar drawer + responsive grid layouts |
| **Security & Privacy** | Bcrypt password hashing, JWT bearer auth, cascade PII/media purge | `DELETE /api/v1/auth/account` deletes DB rows & Cloudinary assets |
