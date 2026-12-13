<div align="center">

<img src="./docs/screenshots/01-landing-hero.png" width="100%" alt="KrishiMitra AI — Precision Agriculture & Tri-Portal Platform Banner" style="border-radius: 12px; margin-bottom: 14px; border: 1px solid rgba(0,0,0,0.08); box-shadow: 0 20px 40px -15px rgba(0,0,0,0.25);" />

<br/>

<a href="https://krishimitra-ai-dw9.pages.dev/"><img src="https://img.shields.io/badge/🚀_LIVE_PLATFORM-krishimitra--ai--dw9.pages.dev-16A34A?style=for-the-badge&labelColor=0F172A" /></a>
<a href="https://github.com/Aniket-Meshram-dev/KrishiMitra-AI/stargazers"><img src="https://img.shields.io/github/stars/Aniket-Meshram-dev/KrishiMitra-AI?style=for-the-badge&color=F59E0B&labelColor=0F172A&logo=github" /></a>
<a href="./LICENSE"><img src="https://img.shields.io/badge/LICENSE-MIT-3B82F6?style=for-the-badge&labelColor=0F172A" /></a>
<a href="https://github.com/Aniket-Meshram-dev/KrishiMitra-AI/issues"><img src="https://img.shields.io/badge/PRs-welcome-10B981?style=for-the-badge&labelColor=0F172A" /></a>

<br/><br/>

> **KrishiMitra AI (कृषी मित्र AI)** is a production-deployed, multi-role **Precision Agriculture & Farmer Advisory Ecosystem** engineered for Maharashtra's **36 districts**. Powered by a **142-class ONNX Vision Disease Scanner** (`timm_convnext_tiny` + lazy **Orange Specialist** ONNX model with a strict **90% clinical confidence safety gate**), a **39-crop Random Forest Agro-Climatic Recommender**, **RapidOCR Soil Health Card lab scoring**, a **grounded MPKV/ICAR RAG Assistant** with trilingual (**English / Marathi / Hindi**) voice I/O, **live MET Norway/OpenWeather spray windows**, **data.gov.in APMC Mandi spreads**, and coordinated real-time workflows connecting **Farmers**, **Agricultural Extension Officers (KVK)**, and **Platform Administrators**.

<br/>

![Tech Stack](https://skillicons.dev/icons?i=nextjs,react,ts,tailwind,py,fastapi,postgres,docker,cloudflare&theme=dark)

<br/>

**[🌐 Live Platform](https://krishimitra-ai-dw9.pages.dev/) · [✨ Key Features](#-key-features) · [👥 Roles & Access](#-user-roles--access-control-matrix) · [🏗️ Architecture](#️-system-architecture) · [🗄️ Database ERD](#️-database-schema--storage-architecture) · [📡 API Docs](#-api-documentation) · [🚀 Installation](#-installation--local-setup) · [🐛 Report Bug](https://github.com/Aniket-Meshram-dev/KrishiMitra-AI/issues)**

</div>

---

## 🌐 Live Demo & Testing Credentials

<div align="center">

### 🔗 [**krishimitra-ai-dw9.pages.dev**](https://krishimitra-ai-dw9.pages.dev/)

*Frontend edge deployment on Cloudflare Pages · FastAPI + ONNX Runtime Docker API on Render (`krishimitra-ai-2bgf.onrender.com`) · Serverless PostgreSQL on Neon Cloud · Signed Media Vault on Cloudinary.*

</div>

| Persona / Role | Identifier (Mobile / Email) | Password | Access Scope & Capabilities |
|---|---|---|---|
| 🌱 **Farmer (Amravati)** | `7028143749` (or `aniketmeshram445@gmail.com`) | `Aniket123@` | **12-page Farmer Portal**: 142-Class Leaf Disease Scanner, Voice AI Chatbot, 7-Day Spray Weather, Live APMC Mandi Rates, 39-Crop & ICAR STCR Fertilizer Calculator, Soil Health OCR & Scorer, Extension Officer Consultation, Gov Schemes, History, Profile & Beginner Audio FAQ |
| 👨‍🔬 **Extension Officer (KVK)** | `sm2021jadhav@gmail.com` | `Swapnil123@` | **5-page KVK Field Desk**: Priority Consultation Queue (`Amravati · KVK-AMR-7009`), Photo Inspection & Treatment Prescriptions, District Alert Broadcasts, District Crop & Disease Surveillance with Farmer Agronomy Drill-Down, Field Reference Tools |
| 🛡️ **Administrator** | `admin@gmail.com` | `Admin123@` | **7-page Admin Console**: 7-Day Platform Telemetry, Registered Farmer Directory & CSV Export, Extension Officer Provisioning & Password Reset, Consultation Triage & Assignment, Broadcast Governance, Crop & Disease Reports, Confidence Threshold & Helpline Controls |

> [!TIP]
> **Recommended Evaluator Flow**: Log in first as **Farmer** (`7028143749` / `Aniket123@`) to inspect live Amravati weather spray windows, `Nagpur Santra` APMC modal prices, the `78/100` Soil Health lab breakdown, and 39-crop ICAR fertilizer plans — then switch to **Extension Officer** (`sm2021jadhav@gmail.com`) to review consultations and monitor district surveillance, or **Administrator** (`admin@gmail.com`) for platform governance.

---

## 🎬 Comprehensive Video Walkthrough (End-to-End Demo)

<div align="center">

https://github.com/user-attachments/assets/86481bea-8337-4cfb-a21c-6ee9b6e8a951

<br/>

<sub>▶️ <b>Watch the comprehensive 1080p full-platform video walkthrough above (3 min 37 sec)</b> covering every portal end-to-end: Marketing Landing Page (`/`), Farmer Registration (`/register`), 3-Role Tabbed Login (`/login`), all 12 Farmer Portal modules (interactive 39-crop ML recommendation, Disease Scanner, Grounded RAG Voice Chat, Live Weather/APMC Charts, Soil Card Scorer, Consultations, Schemes & Beginner Audio Guide), all 5 Extension Officer KVK Desk views, and all 7 Administrator Console panels.</sub>

<br/>

<sub>📁 <b>Direct Media File:</b> <a href="./docs/videos/krishimitra-walkthrough.mp4"><code>docs/videos/krishimitra-walkthrough.mp4</code></a> (1080p MP4 · 6.2 MB)</sub>

</div>

---

## 📸 Product Walkthrough & Interface Gallery

<div align="center">

<img src="./docs/screenshots/showcase/farmer-dashboard.png" width="96%" alt="KrishiMitra AI Farmer Overview Dashboard" style="border-radius: 8px; border: 1px solid rgba(0,0,0,0.08); box-shadow: 0 10px 30px rgba(0,0,0,0.12);"/>

<sub><b>Figure 1 — Farmer Overview & Live Farm Briefing Dashboard:</b> Real-time spray suitability weather (`Amravati`), primary crop APMC modal price (`Orange ₹2,100/q`), Soil Health score (`77/100`), live official Department broadcasts, saved scans, and consultation responses.</sub>

<br/><br/>

<table>
<tr>
<td width="50%" align="center">
<img src="./docs/screenshots/01-landing-hero.png" width="100%" alt="KrishiMitra AI Marketing Landing Hero" style="border-radius: 6px;"/>
<br/>
<b>🌐 Marketing Landing & Live Telemetry Hero</b><br/>
<sub>Dynamic telemetry (36 districts, 39 crops, 142 disease classes), trilingual toggle & feature explorer</sub>
</td>
<td width="50%" align="center">
<img src="./docs/screenshots/02-auth-login.png" width="100%" alt="Role-Tabbed JWT Login Portal" style="border-radius: 6px;"/>
<br/>
<b>🔐 Role-Tabbed JWT Authentication</b><br/>
<sub>Dedicated login flows for Farmers, Admin-provisioned Extension Officers, and Platform Admins</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/farmer-disease-scanner.png" width="100%" alt="142-Class AI Crop Disease Scanner" style="border-radius: 6px;"/>
<br/>
<b>🔬 142-Class AI Leaf Disease Scanner</b><br/>
<sub>ConvNeXt-Tiny ONNX + 4-class Orange Specialist model with 90% confidence safety threshold</sub>
</td>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/farmer-ai-chatbot.png" width="100%" alt="Grounded RAG Voice Assistant" style="border-radius: 6px;"/>
<br/>
<b>🤖 Grounded MPKV/ICAR RAG Chatbot</b><br/>
<sub>Verified regional citations (ICAR-CCRI Nagpur), image Q&A, Web Speech mic & pinned hi-IN TTS</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/farmer-crop-advisory.png" width="100%" alt="Smart Crop Advisory & ICAR Fertilizer Plan" style="border-radius: 6px;"/>
<br/>
<b>🌱 39-Crop ML & ICAR STCR Advisory</b><br/>
<sub>Soil NPK + district climate matching paired with live APMC prices and Urea/DAP/SOP bags</sub>
</td>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/farmer-soil-health.png" width="100%" alt="Soil Health Card OCR & Scorer" style="border-radius: 6px;"/>
<br/>
<b>🧪 Soil Health Card OCR & 100-Pt Scorer</b><br/>
<sub>RapidOCR extraction + manual lab calculation yielding 78/100 score, deficiency fixes & suitable crops</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/farmer-mandi-prices.png" width="100%" alt="Live APMC Mandi Prices & Charts" style="border-radius: 6px;"/>
<br/>
<b>📈 Live APMC Mandi Prices & Spreads</b><br/>
<sub>Real Agmarknet modal, min & max spreads highlighting saved farm crops with CSV export</sub>
</td>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/farmer-expert-consult.png" width="100%" alt="Expert KVK Officer Consultation" style="border-radius: 6px;"/>
<br/>
<b>🩺 KVK Extension Officer Consultation</b><br/>
<sub>Submit symptom photos & track verified treatment prescriptions directly from district officers</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/officer-desk.png" width="100%" alt="Extension Officer Priority Desk" style="border-radius: 6px;"/>
<br/>
<b>👨‍🔬 Extension Officer KVK Priority Desk</b><br/>
<sub>District priority queue, live Amravati spray weather, APMC modal rates & resolution telemetry</sub>
</td>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/officer-consultations.png" width="100%" alt="Officer Consultation Review Console" style="border-radius: 6px;"/>
<br/>
<b>📋 Officer Treatment Prescription Console</b><br/>
<sub>Claim unassigned district tickets, inspect farm soil/acres, and broadcast spray prescriptions</sub>
</td>
</tr>
<tr>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/admin-farmers.png" width="100%" alt="Admin Registered Farmers Directory" style="border-radius: 6px;"/>
<br/>
<b>🌾 Administrator Farmer Directory</b><br/>
<sub>Statewide farmer verification, crop & acreage breakdown, activity counts, CSV export & moderation</sub>
</td>
<td width="50%" align="center">
<img src="./docs/screenshots/showcase/admin-reports.png" width="100%" alt="Admin Crop & Disease Analytics Reports" style="border-radius: 6px;"/>
<br/>
<b>📊 Admin Crop & Disease Analytics</b><br/>
<sub>Statewide disease alerts, aggregate soil nutrient averages, district comparisons & officer resolution</sub>
</td>
</tr>
</table>

<sub><b>Figure 2 — Complete Tri-Portal Ecosystem:</b> Seamless synchronization across Farmer, Extension Officer, and Administrator interfaces with zero mock data (`28` full-page verified captures archived in <a href="./docs/screenshots"><code>docs/screenshots/</code></a>).</sub>

</div>

---

## 📑 Table of Contents

<details open>
<summary><b>Click to expand full navigation</b></summary>

- [💡 Why I Built KrishiMitra AI](#-why-i-built-krishimitra-ai)
- [✨ Key Features](#-key-features)
- [👥 User Roles & Access Control Matrix](#-user-roles--access-control-matrix)
- [🏗️ System Architecture](#️-system-architecture)
- [💻 Full Tech Stack](#-full-tech-stack)
- [📂 Project Directory Structure](#-project-directory-structure)
- [🗄️ Database Schema & Storage Architecture](#️-database-schema--storage-architecture)
- [📡 API Documentation](#-api-documentation)
- [🔐 Environment Variables](#-environment-variables)
- [🚀 Installation & Local Setup](#-installation--local-setup)
- [🚢 Production Deployment Guide](#-production-deployment-guide)
- [🛡️ Security, Safety Gates & Audit Architecture](#️-security-safety-gates--audit-architecture)
- [🧠 Challenges Faced & Engineering Decisions](#-challenges-faced--engineering-decisions)
- [🗺️ Future Improvements & Roadmap](#️-future-improvements--roadmap)
- [📚 Documentation Index](#-documentation-index)
- [👤 Author & Contact](#-author--contact)
- [📄 License](#-license)

</details>

---

## 💡 Why I Built KrishiMitra AI

Smallholder and orchard farmers across Maharashtra face severe agronomic bottlenecks that existing fragmented portals fail to solve:

1. **Late Disease Identification (`15–25%` Yield Loss)**: Leaf lesions like *Citrus Canker* on Nagpur Santra, *Early Blight* on Tomato/Potato, or *Downy Mildew* on Grapes spread rapidly before farmers can travel to Krishi Vigyan Kendras (KVKs).
2. **Acute Extension Officer Deficit (`1:1,000+` Ratio)**: Limited agricultural specialists per district cannot physically inspect thousands of farms or monitor emerging disease pockets without centralized triage.
3. **Dangerous LLM Hallucinations in Agriculture**: Unconstrained chatbots invent chemical pesticide dosages or NPK numbers that damage soil health and burn crops when confidence is low.
4. **Language & Digital Literacy Barriers**: English-only, text-heavy government tables exclude grassroots Marathi and Hindi farmers who need voice input, one-tap audio playback, and step-by-step beginner manuals.
5. **Lack of Closed-Loop Accountability**: Farmers need their leaf scans, Soil Health Cards, spray weather alerts, live APMC prices, and Officer prescriptions unified cleanly in one synced workspace.

**KrishiMitra AI** solves this end-to-end by pairing **Next.js 16 + React 19** static edge performance on **Cloudflare Pages** with a containerized **FastAPI + ONNX Runtime Docker API** (`153.6 MB` boot RAM), grounded **MPKV/ICAR RAG** retrieval, signed **Cloudinary** media durability, **Neon Serverless PostgreSQL**, and strict **>= 90% clinical confidence gating** escalating uncertain cases directly to KVK Extension Officers.

---

## ✨ Key Features

<table>
<tr><th width="4%">#</th><th width="30%">Feature Module</th><th>Technical Capabilities & Agronomic Logic</th></tr>

<tr>
<td align="center">1️⃣</td>
<td><b>Dual-ONNX Leaf Disease Scanner</b><br/><sub>142 Classes · Orange Specialist</sub></td>
<td>Runs CPU-optimized ONNX inference (<code>timm_convnext_tiny</code> across 142 plant pathology classes + lazy-loaded 4-class <b>Orange Specialist</b>) under a <b>>= 90% configurable confidence gate</b>. Uploads leaf photos safely via signed HTTPS to Cloudinary and returns symptoms, organic recipes, chemical dosages, and prevention schedules.</td>
</tr>

<tr>
<td align="center">2️⃣</td>
<td><b>Grounded MPKV / ICAR RAG Chatbot</b><br/><sub>Voice STT · Pinned hi-IN TTS</sub></td>
<td>Retrieves verified recommendations across <b>10 Maharashtra institutional knowledge documents</b> (MPKV Rahuri, ICAR-CCRI Nagpur, NRCG Pune, CICR Nagpur) with optional <b>Gemini 3.1 Flash Lite</b> synthesis. Refuses out-of-scope prompts, accepts image uploads, supports Web Speech voice input, and speaks clear instructions aloud.</td>
</tr>

<tr>
<td align="center">3️⃣</td>
<td><b>39-Crop ML & ICAR STCR Plan</b><br/><sub>Random Forest · NARP Agro-Zones</sub></td>
<td>Matches soil N-P-K, pH, rainfall, season, and district climate across <b>39 Maharashtra field & orchard crops</b>. Combines model probabilities with regional NARP soil profiles, live district APMC modal prices, and scaled per-acre fertilizer bag counts (Urea, DAP, SOP/MOP).</td>
</tr>

<tr>
<td align="center">4️⃣</td>
<td><b>Soil Health Card OCR & Scorer</b><br/><sub>RapidOCR · 0–100 Index</sub></td>
<td>Extracts macro/micronutrients from uploaded Soil Health Card photos using <code>rapidocr-onnxruntime</code> or manual lab inputs, generating a weighted <b>0–100 Soil Health Score</b>, lime/gypsum & biofertilizer amendments, and zero fabricated baseline values on blurry images.</td>
</tr>

<tr>
<td align="center">5️⃣</td>
<td><b>Hyper-Local Weather & Spray Guard</b><br/><sub>36 Districts · MET Norway / OWM</sub></td>
<td>Delivers live conditions, GPS coordinate auto-detection, 24h temperature/rain trends, and 7-day forecasts across all 36 districts, talukas, and villages with wind-speed spray suitability and fungal risk advisories.</td>
</tr>

<tr>
<td align="center">6️⃣</td>
<td><b>Live APMC Mandi Intelligence</b><br/><sub>Agmarknet Sync · Recharts Trends</sub></td>
<td>Fetches and caches official <code>data.gov.in</code> APMC arrivals, highlighting the farmer's cultivated crops, rendering interactive Min/Modal/Max spread charts, historical trends, and one-click CSV market exports.</td>
</tr>

<tr>
<td align="center">7️⃣</td>
<td><b>Expert Officer Consultation Loop</b><br/><sub>Farmer ↔ KVK Officer ↔ Admin</sub></td>
<td>Enables farmers to submit crop symptoms and photos directly to accredited district KVK Extension Officers. Officers claim tickets, inspect saved farm land & soil context, prescribe treatments, and resolve queries back to the farmer's dashboard in real time.</td>
</tr>

<tr>
<td align="center">8️⃣</td>
<td><b>KVK Surveillance & Alerts Console</b><br/><sub>Outbreak Maps · Targeted Broadcasts</sub></td>
<td>Gives Extension Officers district-wide visibility into recurring leaf diseases, average soil N-P-K/pH metrics, farmer agronomy drill-downs, and one-click district or crop-specific alert broadcasts.</td>
</tr>

<tr>
<td align="center">9️⃣</td>
<td><b>Gov Schemes & Beginner Audio FAQ</b><br/><sub>Eligibility Match · Listen Controls</sub></td>
<td>Filters verified central/state schemes (<i>Namo Shetkari, PM-KISAN, One Rupee Crop Insurance, Bhausaheb Fundkar, PMKSY</i>) against the farmer's saved acreage & orchard crops, paired with an audio-assisted manual (<code>/dashboard/help</code>) for first-time smartphone users.</td>
</tr>

<tr>
<td align="center">🔟</td>
<td><b>Admin Governance & Privacy Controls</b><br/><sub>RBAC · Threshold Tuning · GDPR Delete</sub></td>
<td>Equips Admins with officer onboarding & password resets, farmer moderation & CSV exports, runtime confidence threshold sliders (<code>0.50–0.99</code>), announcement banners, and permanent cascading farmer account deletion (<code>DELETE /auth/account</code>).</td>
</tr>

</table>

---

## 👥 User Roles & Access Control Matrix

| Capability / Portal Route | Guest | Farmer (`farmer`) | Extension Officer (`officer`) | Administrator (`admin`) |
|---|---|---|---|---|
| **Public Landing, Register & Auth** | ✅ Access | ✅ Access | ✅ Access | ✅ Access |
| **Farmer Portal (`/dashboard/*`, 12 Pages)** | ❌ Redirect | ✅ Full Own-Farm Access | 🔎 Read-Only Field Reference Tools | 🔎 Quick Switch Telemetry |
| **Permanent Account Deletion (`DELETE /auth/account`)** | ❌ | ✅ Full DB + Cloudinary Purge | 🔒 Managed by Admin | 🔒 Protected (`403`) |
| **Submit Consultation & View Own Prescriptions** | ❌ | ✅ Own Tickets | 👁️ District Queue | 👁️ Statewide Queue |
| **Claim & Resolve Farmer Consultations** | ❌ | ❌ (`403`) | ✅ Assigned District | ✅ Assign & Prescribe |
| **District Crop & Disease Surveillance (`/officer/*`)** | ❌ | ❌ (`403`) | ✅ Assigned District Only | ✅ Statewide Access |
| **Publish Official Crop/Weather Advisories** | ❌ | 👁️ Read District Matches | ✅ Create / Edit / Pause District Alerts | ✅ Full Statewide Governance |
| **Provision Officers & Runtime Safety Settings (`/admin/*`)** | ❌ | ❌ (`403`) | ❌ (`403`) | ✅ Exclusive Full Access |

---

## 🏗️ System Architecture

```mermaid
flowchart TB
    Users["Farmers · KVK Extension Officers · Administrators"]

    subgraph Edge["Frontend Edge Tier — Cloudflare Pages (CF_PAGES=1)"]
        NextApp["Next.js 16 Static App Router (React 19 + Tailwind)"]
        Voice["Web Speech STT / Pinned hi-IN TTS + PWA Service Worker"]
        APIBridge["client/lib/api-client.ts (JWT Bearer Client)"]
    end

    subgraph Backend["Application & ML Runtime — Render Docker (FastAPI v1)"]
        GW["FastAPI Gateway (JWT RBAC + Security Headers)"]
        Vision["ONNX Runtime CPU (ConvNeXt-Tiny 142 + Orange Specialist 4)"]
        ML["Scikit-Learn Crop RF (39 Crops) + ICAR STCR Calculator"]
        RAG["Grounded RAG Engine (10 ICAR/MPKV Docs + Gemini)"]
        OCR["RapidOCR Soil Health Parser (0-100 Scorer)"]
        AgriAPIs["Weather / APMC Mandi Proxy + Postgres Cache"]
    end

    subgraph Cloud["Managed Cloud Persistence & External Feeds"]
        Neon[("Neon Serverless PostgreSQL (13 Tables)")]
        Cloudinary["Cloudinary Signed Media Vault (krishimitra/*)"]
        External["MET Norway · OpenWeather · data.gov.in · Gemini"]
    end

    Users --> NextApp
    NextApp --> Voice
    NextApp --> APIBridge
    APIBridge -->|HTTPS REST + CORS| GW
    GW --> Vision
    GW --> ML
    GW --> RAG
    GW --> OCR
    GW --> AgriAPIs
    GW -->|SQLAlchemy ORM| Neon
    Vision -->|Signed HTTPS Upload| Cloudinary
    OCR -->|Signed HTTPS Upload| Cloudinary
    AgriAPIs --> External
    RAG --> External
```

---

## 💻 Full Tech Stack

- **Frontend:** Next.js 16 (`output: 'export'`, Turbopack), React 19, TypeScript, Tailwind CSS v4, Radix UI / shadcn components, Recharts, Framer Motion, Lucide React, Web Speech API (`hi-IN` pinned TTS).
- **Backend API:** Python 3.11, FastAPI, Pydantic v2 (`pydantic-settings`), Uvicorn + `uvloop`, SQLAlchemy 2.0 ORM, `passlib[bcrypt]`, `python-jose` (HS256 JWT).
- **AI / ML & Vision:** ONNX Runtime (`timm_convnext_tiny` 142-class vision + 4-class Orange Specialist), Scikit-Learn Random Forest (39 crops), RapidOCR (`rapidocr-onnxruntime` + headless OpenCV), TF-IDF / BM25 RAG + Google Gemini API.
- **Database & Storage:** Neon Serverless PostgreSQL (`psycopg2-binary`), Cloudinary Signed HTTPS Media Storage, Git LFS (`.onnx` weights).
- **DevOps, Testing & QA:** Cloudflare Pages (Edge CDN), Render Docker (`requirements-render.txt`), Pytest (`77` automated backend tests), Playwright Chromium E2E & screenshot automation.

---

## 📂 Project Directory Structure

```text
krishi-mitra-ai/
├── client/                              # Next.js 16 Frontend (30 static routes)
│   ├── app/
│   │   ├── page.tsx                     # Animated SaaS Landing Showcase
│   │   ├── login/ & register/           # Role-Tabbed Login & 2-Step Farmer Onboarding
│   │   ├── dashboard/                   # 12 Farmer Portal pages (Scanner, Chat, Mandi, Weather, Crop, Soil, Consult, Schemes, Queries, Profile, Help)
│   │   ├── officer/                     # 5 KVK Extension Officer pages (Desk, Queries, Advisories, Surveillance, Profile)
│   │   └── admin/                       # 7 Administrator pages (Overview, Farmers, Officers, Queries, Advisories, Reports, Settings)
│   ├── components/                      # Unified Radix/shadcn UI primitives, Sidebars & Landing sections
│   ├── lib/                             # API client, i18n (en/mr/hi), TTS hook, Maharashtra districts & crops
│   └── public/                          # PWA Manifest, sw.js, Nano Banana imagery & brand assets
│
├── server/                              # Containerized FastAPI + ONNX Backend
│   ├── app/
│   │   ├── api/v1/                      # 11 REST Routers (auth, disease, chat, recommendation, soil_card, weather_mandi, schemes, consultation, officer, admin_stats, help_guide)
│   │   ├── core/                        # Config, Security, Neon DB engine, Cloudinary storage, Maharashtra datasets
│   │   ├── models/                      # 13 SQLAlchemy ORM models
│   │   └── schemas/                     # Pydantic request/response contracts
│   ├── ml_engine/
│   │   ├── disease_detector/            # ONNX models (.onnx via Git LFS), labels, predictor & export script
│   │   ├── crop_recommender/            # 39-crop Random Forest (.joblib) + ICAR STCR logic
│   │   ├── ocr_engine/                  # RapidOCR Soil Health Card parser & scorer
│   │   └── rag_knowledge/               # Verified MPKV / ICAR knowledge docs & RAG retriever
│   ├── tests/                           # 77 Automated Pytest test cases
│   ├── Dockerfile                       # Optimized Render production container (153.6 MB boot RAM)
│   └── requirements-render.txt          # Lean ONNX-only deployment dependencies
│
├── docs/                                # Portfolio Engineering Docs & Evidence
│   ├── pdf/                             # 8 Printable A4 PDFs (API, ARCHITECTURE, CHANGELOG, LICENSE, PRD, README, SECURITY, TESTING)
│   ├── screenshots/                     # 28 Full-Page captures + 16 cropped showcase frames (/showcase)
│   ├── videos/                          # 1080p MP4 end-to-end walkthrough
│   └── *.md                             # Architecture, PRD, API, Security & QA specifications
│
├── CHANGELOG.md                         # Release history (v1.0.0 -> v2.0.0)
├── LICENSE                              # MIT License
└── README.md                            # Master portfolio documentation
```

---

## 🗄️ Database Schema & Storage Architecture

KrishiMitra AI persists all transactional and agronomic state across **13 Neon PostgreSQL tables** (via SQLAlchemy ORM) paired with **Cloudinary folders** (`krishimitra/disease-scans`, `krishimitra/soil-cards`, `krishimitra/consultations`):

```mermaid
erDiagram
    USERS ||--o{ FARMS : owns
    USERS ||--o{ DISEASE_SCANS : submits
    USERS ||--o{ SOIL_HEALTH_RECORDS : analyzes
    USERS ||--o{ CROP_RECOMMENDATIONS : saves
    USERS ||--o{ CHAT_SESSIONS : conducts
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains
    USERS ||--o{ CONSULTATION_TICKETS : creates
    CONSULTATION_TICKETS ||--o{ CONSULTATION_MESSAGES : tracks
    USERS ||--o{ OFFICIAL_ADVISORIES : publishes

    USERS {
        int id PK
        string phone UK
        string email UK
        string role "farmer | officer | admin"
        string district
        string department_id
        string preferred_language "en | mr | hi"
        boolean must_change_password
        boolean is_active
    }
    DISEASE_SCANS {
        int id PK
        int user_id FK
        string crop
        string disease_predicted
        float confidence
        boolean is_uncertain
        string image_path
    }
    CONSULTATION_TICKETS {
        int id PK
        int farmer_id FK
        int assigned_officer_id FK
        string crop
        string subject
        string status "pending | in_progress | resolved"
        string officer_response
    }
    OFFICIAL_ADVISORIES {
        int id PK
        string title
        string district
        string crop
        string advisory_type
        boolean is_active
        int created_by FK
    }
```

---

## 📡 API Documentation

All application endpoints are mounted under `/api/v1` (with public telemetry at `GET /health`):

| Domain | Prefix | Key Endpoints |
|---|---|---|
| **Health** | `/` | `GET /health` (ONNX runtime status, `142` disease classes, `39` crops, DB check) |
| **Auth & Profile** | `/api/v1/auth` | `POST /register`, `POST /login`, `GET /me`, `GET/PUT /profile`, `POST /change-password`, `DELETE /account` |
| **Disease Vision** | `/api/v1/disease` | `POST /detect` (`10 MB` cap + Cloudinary + ONNX), `GET /history` |
| **AI Chat (RAG)** | `/api/v1/chat` | `POST /query`, `POST /query-with-image`, `GET /history`, `POST /new` |
| **Crop & Fertilizer** | `/api/v1/recommendation` | `POST /crop`, `POST /fertilizer` |
| **Soil Health OCR** | `/api/v1/soil-card` | `POST /parse`, `POST /calculate` |
| **Weather & Mandi** | `/api/v1/weather-mandi` | `GET /districts`, `/talukas`, `/villages`, `/weather`, `/mandi` |
| **Schemes & Help** | `/api/v1/schemes`, `/help` | `GET /schemes`, `GET /help/guide` |
| **Consultations** | `/api/v1/consultation` | `GET /desk`, `POST /escalate`, `POST /escalate-with-image`, `GET /tickets`, `POST /tickets/{id}/claim`, `PATCH /tickets/{id}/assign`, `POST /review` |
| **Officer Desk** | `/api/v1/officer` | `GET /overview`, `GET /surveillance`, `GET /farmers/{id}/activity` |
| **Admin & Advisories** | `/api/v1` | `GET /public/stats`, `GET /dashboard/farmer-stats`, `GET /dashboard/queries`, `GET/POST/PATCH/DELETE /advisories`, `GET /admin/overview`, `/farmers`, `/officers`, `/reports`, `/settings` |

> Full request/response JSON schemas are available in [`docs/API_SPECIFICATION.md`](./docs/API_SPECIFICATION.md) ([PDF](./docs/pdf/API.pdf)).

---

## 🔐 Environment Variables

### Backend (`server/.env`)
```env
ENV=production
USE_ONNX_RUNTIME=1
JWT_SECRET_KEY=your_256_bit_hex_secret
DISEASE_CONFIDENCE_THRESHOLD=0.90
DATABASE_URL=postgresql://user:pass@ep-example.neon.tech/neondb?sslmode=require
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
GEMINI_API_KEY=your_gemini_key
GEMINI_MODEL=gemini-3.1-flash-lite
OPENWEATHER_API_KEY=your_openweather_key
DATA_GOV_API_KEY=your_agmarknet_key
ADMIN_NAME=KrishiMitra Administrator
ADMIN_EMAIL=admin@gmail.com
ADMIN_PHONE=9000000001
ADMIN_PASSWORD=your_strong_password
CORS_ORIGINS=["https://krishimitra-ai-dw9.pages.dev"]
```

### Frontend (`client/.env.local`)
```env
NEXT_PUBLIC_API_URL=https://krishimitra-ai-2bgf.onrender.com/api/v1
CF_PAGES=1
```

---

## 🚀 Installation & Local Setup

### Prerequisites
- **Node.js** v20+ & **npm**
- **Python** 3.11+ & **Git LFS** (required to pull `.onnx` model artifacts)

```powershell
# 1. Clone repository with ONNX models
git lfs install
git clone https://github.com/Aniket-Meshram-dev/KrishiMitra-AI.git
cd KrishiMitra-AI

# 2. Setup & start FastAPI Backend
python -m venv server/.venv
server\.venv\Scripts\activate
pip install -r server/requirements.txt
copy server\.env.example server\.env
server\.venv\Scripts\python.exe -m uvicorn server.app.main:app --reload --port 8000

# 3. Setup & start Next.js Frontend
cd client
npm install
npm run dev
```

### Verification Commands
```powershell
# TypeScript type-check (must exit 0)
cd client; npx tsc --noEmit

# Automated Backend Test Suite (77 tests)
server\.venv\Scripts\python.exe -m pytest server/tests/ -q
```

---

## 🚢 Production Deployment Guide

### Frontend (Cloudflare Pages)
- Connect GitHub repository -> **Framework Preset:** `Next.js (Static HTML Export)`
- **Root Directory:** `client` · **Build Command:** `npx next build` · **Output Directory:** `out`
- **Env Vars:** `NODE_VERSION=20`, `NEXT_PUBLIC_API_URL=https://krishimitra-ai-2bgf.onrender.com/api/v1`, `NEXT_TELEMETRY_DISABLED=1`

### Backend (Render Docker Web Service)
- Runtime: **Docker** · **Build Context:** `server/` · **Dockerfile:** `server/Dockerfile` · **Health Check Path:** `/health`
- Uses `requirements-render.txt` (`onnxruntime` + `rapidocr-onnxruntime`) to keep container footprint minimal (`~153.6 MB` startup RAM) on a `512 MB` instance while pulling Git LFS `.onnx` files automatically.

---

## 🛡️ Security, Safety Gates & Audit Architecture

1. **Clinical Confidence Gating (`>= 0.90`)**: Prevents speculative chemical recommendations on blurry or non-leaf images, automatically routing ambiguous cases to accredited district officers.
2. **Strict Tri-Role RBAC & IDOR Scoping**: `farmer`, `officer`, and `admin` roles verified on every endpoint; farmers only read/delete their own farm records; officers only inspect farmers within their assigned district.
3. **Upload & Input Validation**: `10 MB` multipart payload cap (`HTTP 413`), MIME verification, SQLAlchemy parameterized ORM queries (zero raw SQL strings), `bcrypt` hashing, and HS256 JWT enforcement.
4. **Hardened HTTP Headers & Privacy**: Injects `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1`, `Referrer-Policy: strict-origin-when-cross-origin`, plus cascade Farmer + Cloudinary asset deletion via `DELETE /api/v1/auth/account`.

---

## 🧠 Challenges Faced & Engineering Decisions

- **Fitting Deep Vision Inside Render's `512 MB` RAM Ceiling**: Shipping PyTorch + `timm` consumed `1,135.7 MB` at boot and crashed with OOM errors. Exporting `best_disease_model.pth` (`142` classes) and `orange_disease_model.pth` (`4` classes) to ONNX + lazy-loading the Orange Specialist reduced startup RAM by **86% (`153.6 MB`)**.
- **Zero-Fabrication Agronomy Guarantee**: Removed all hardcoded commodity prices, fallback OCR baselines, and fake stats across the codebase (`audit-fake-data.mjs`: **0 violations**), ensuring unreadable Soil Health Cards prompt transparent manual entry rather than guessing nutrient counts.
- **Reliable Regional Audio Accessibility (`hi-IN`)**: Browser `speechSynthesis` often selects muffled English voices on Android WebViews and Windows for Marathi/Hindi script. Pinning `Google हिन्दी` / `hi-IN` inside `use-speech-tts.ts` ensures consistent audio guidance across all farmer screens.

---

## 🗺️ Future Improvements & Roadmap

- [ ] **WhatsApp & SMS Alert Webhooks**: Push KVK officer prescriptions and rain warnings directly to farmer mobile numbers via WhatsApp Business Cloud API.
- [ ] **In-Browser Edge ONNX WebAssembly**: Run preliminary leaf pre-screening offline inside the Android PWA even without 4G connectivity.
- [ ] **Taluka Satellite Moisture Overlay**: Pair Sentinel-2 NDVI stress alerts with KVK officer District Surveillance views.

---

## 📚 Documentation Index

| Document | Web Markdown | Printable PDF |
|---|---|---|
| **Project Overview (README)** | [`README.md`](./README.md) | [`docs/pdf/README.pdf`](./docs/pdf/README.pdf) |
| **Product Requirements (PRD)** | [`docs/PRD.md`](./docs/PRD.md) | [`docs/pdf/PRD.pdf`](./docs/pdf/PRD.pdf) |
| **System Architecture** | [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | [`docs/pdf/ARCHITECTURE.pdf`](./docs/pdf/ARCHITECTURE.pdf) |
| **REST API Reference** | [`docs/API_SPECIFICATION.md`](./docs/API_SPECIFICATION.md) | [`docs/pdf/API.pdf`](./docs/pdf/API.pdf) |
| **Security & OWASP Audit** | [`docs/SECURITY_REPORT.md`](./docs/SECURITY_REPORT.md) | [`docs/pdf/SECURITY.pdf`](./docs/pdf/SECURITY.pdf) |
| **QA & Test Report** | [`docs/QA_TEST_REPORT.md`](./docs/QA_TEST_REPORT.md) | [`docs/pdf/TESTING.pdf`](./docs/pdf/TESTING.pdf) |
| **Changelog** | [`CHANGELOG.md`](./CHANGELOG.md) | [`docs/pdf/CHANGELOG.pdf`](./docs/pdf/CHANGELOG.pdf) |
| **License** | [`LICENSE`](./LICENSE) | [`docs/pdf/LICENSE.pdf`](./docs/pdf/LICENSE.pdf) |

---

## 👤 Author & Contact

**Aniket Meshram**  
*Full-Stack Software & Applied AI Engineer*

- 💼 **LinkedIn**: [linkedin.com/in/aniket-meshram-dev](https://www.linkedin.com/in/aniket-meshram-dev/)
- 🐙 **GitHub**: [@Aniket-Meshram-dev](https://github.com/Aniket-Meshram-dev)
- 📧 **Email**: [aniketmeshram445@gmail.com](mailto:aniketmeshram445@gmail.com)
- 🌐 **Live Application**: [krishimitra-ai-dw9.pages.dev](https://krishimitra-ai-dw9.pages.dev/)
- 🎓 **Academic Project Attribution**: B.Tech Mega Project (`UCBIL0771`), KIT's College of Engineering (Autonomous), Kolhapur · Team: Aditya Khandagale, Aniket Meshram, Aniket Kakde, Angad Baheti, Pavan Gitte · Guide: Dr. Shashidhar Gurav

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for full details.

<div align="center">
<b>⭐ If you find this project helpful or inspiring, please consider giving it a star on GitHub! ⭐</b>
</div>
