# KrishiMitra AI — Complete REST API Reference (FastAPI v1)

**Version:** 2.0.0  
**Production Base URL:** `https://krishimitra-ai-2bgf.onrender.com/api/v1`  
**Local Base URL:** `http://localhost:8000/api/v1`  
**Source of Truth:** Every route, prefix, request schema, and role guard below is verified against `server/app/api/v1/` and `server/app/main.py`.

---

## 1. Global Conventions & Authentication

- **API Prefix:** All application routes mount under `/api/v1` via `api_v1_router`; health check mounts at root `GET /health`.
- **Authentication Header:** `Authorization: Bearer <JWT>` (HMAC-SHA256 signed access token returned by `/auth/login` or `/auth/register`).
- **Localization Parameter:** Endpoints support `?lang=en|mr|hi` or `Accept-Language` header, defaulting to user's saved `preferred_language` (`en` default).
- **Security Headers:** All responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1`, `Referrer-Policy: strict-origin-when-cross-origin`.

### System Health Probe
* **`GET /health`** *(Public)*  
  Returns live runtime status, active model architecture (`timm_convnext_tiny`), `disease_classes: 142`, `orange_specialist_classes: 4`, `supported_crops: 39`, `confidence_threshold`, and database status.

---

## 2. Authentication & Profile (`/api/v1/auth`)

| Endpoint | Method | Auth | Request / Key Fields | Response / Behavior |
|---|---|---|---|---|
| `/auth/register` | `POST` | Public | `name`, `phone`, `password`, `district`, `taluka`, `village`, `preferred_language`, `crops` | Creates `farmer` user + `Farm` row; returns JWT (`201 Created`) |
| `/auth/login` | `POST` | Public | `identifier` (mobile or email), `password` | Validates bcrypt hash & active status; returns `access_token` + user profile |
| `/auth/me` | `GET` | Bearer | — | Returns authenticated user profile (`id`, `role`, `district`, `preferred_language`) |
| `/auth/profile` | `GET` / `PUT` | Bearer | `name`, `district`, `taluka`, `village`, `preferred_language`, `farm_name`, `land_area_acres`, `soil_type`, `irrigation_source`, `crops` | Syncs identity, farm specs, and up to 6 crops across all Farmer/Officer screens |
| `/auth/change-password` | `POST` | Bearer | `current_password`, `new_password` | Updates password hash and clears `must_change_password` flag |
| `/auth/account` | `DELETE` | Bearer | `password` / confirmation | Permanently deletes Farmer account, all DB records, and Cloudinary uploaded media |

---

## 3. Plant Pathology Vision (`/api/v1/disease`)

### `POST /api/v1/disease/detect`
- **Auth:** Bearer Token (`farmer` / `officer` / `admin`)
- **Content-Type:** `multipart/form-data` (`file`: image <= 10 MB; `crop_hint`: optional crop filter; `lang`: optional locale)
- **Pipeline:** Validates <= 10 MB (`HTTP 413` if larger) -> runs ONNX `timm_convnext_tiny` (142 classes) or lazy-loaded Orange Specialist (`4` classes) -> uploads leaf photo to Cloudinary (`krishimitra/disease-scans`) -> compares `confidence >= dynamic_threshold (0.90)` -> persists `DiseaseScan`.
- **Success Response (`200 OK`):**
```json
{
  "scan_id": 97,
  "status": "success",
  "crop": "Orange / Citrus",
  "disease_predicted": "Citrus Canker",
  "confidence": 0.98,
  "is_uncertain": false,
  "severity": "medium",
  "symptoms": ["Raised corky brown scabby lesions with bright yellow halo..."],
  "causes": ["Bacterium Xanthomonas citri subsp. citri"],
  "organic_treatment": ["Prune infected twigs...", "Spray Neem oil 3ml/L..."],
  "chemical_treatment": ["Streptocycline 1g + Copper Oxychloride 50% WP 25g per 10L water"],
  "prevention": ["Establish windbreaks...", "Spray Bordeaux mixture 1%..."],
  "image_path": "https://res.cloudinary.com/.../krishimitra/disease-scans/..."
}
```

### `GET /api/v1/disease/history`
- **Auth:** Bearer Token (scoped to `current_user.id`) -> returns chronological leaf diagnostic history.

---

## 4. Grounded RAG Chatbot (`/api/v1/chat`)

| Endpoint | Method | Auth | Key Request Parameters | Behavior |
|---|---|---|---|---|
| `/chat/history` | `GET` | Bearer | `?session_id=` (optional) | Lists saved sessions & ordered messages |
| `/chat/new` | `POST` | Bearer | — | Initializes a fresh conversation session |
| `/chat/query` | `POST` | Bearer | `{ "query", "language", "session_id" }` | Retrieves top ICAR/MPKV docs + Gemini synthesis; refuses out-of-scope queries |
| `/chat/query-with-image` | `POST` | Bearer | Multipart (`query`, `file`, `language`) | Combines ONNX visual context + grounded RAG answer |

---

## 5. Crop Advisory & Fertilizer Plan (`/api/v1/recommendation`)

| Endpoint | Method | Auth | Key Input Parameters | Response / Logic |
|---|---|---|---|---|
| `/recommendation/crop` | `POST` | Bearer | `nitrogen`, `phosphorus`, `potassium`, `temperature`, `humidity`, `ph`, `rainfall`, `season`, `irrigation`, `district` | Runs Random Forest over `39` crops + NARP agro-climatic zone scoring + live APMC modal prices; persists `CropRecommendationRecord` |
| `/recommendation/fertilizer` | `POST` | Bearer | `crop`, `growth_stage`, `nitrogen`, `phosphorus`, `potassium`, `soil_type`, `input_unit` | Computes ICAR STCR per-acre dosages (`Urea`, `DAP`, `SOP/MOP` kg & bags scaled to saved farm acres) |

---

## 6. Soil Health Card OCR & Scorer (`/api/v1/soil-card`)

- **`POST /api/v1/soil-card/parse`** (`multipart/form-data`: `file`, `district`) — Runs RapidOCR + Cloudinary upload (`krishimitra/soil-cards`). Returns `soil_health_score` (`0–100`), `score_breakdown`, and `recommended_amendments`, OR explicitly returns `status: "unreadable"` + `manual_entry_required: true` with zero fabricated numbers.
- **`POST /api/v1/soil-card/calculate`** (`SoilCardCalculateRequest`) — Computes nutrient ratings (`N`, `P`, `K`, `pH`, `EC`, `OC`, micronutrients), `soil_health_score`, suitable crops, and `crop_reco_prefill` from farmer-entered lab values.

---

## 7. Weather, APMC Mandi, Schemes & Help Guide

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/weather-mandi/districts`, `/talukas`, `/villages` | `GET` | Public | Hierarchical Maharashtra location datasets (`36` districts) |
| `/weather-mandi/weather` | `GET` | Optional | Live MET Norway / OpenWeather 24h & 7-day forecast + wind/rain spray advisory |
| `/weather-mandi/mandi` | `GET` | Optional | Live/cached Agmarknet APMC commodity rates (`min`, `max`, `modal`), trend deltas & history |
| `/schemes` | `GET` | Optional | Verified Maharashtra & Central schemes (`Namo Shetkari`, `PM-KISAN`, `One Rupee Insurance`, `Bhausaheb Fundkar`, `PMKSY`, `PoCRA`) with acreage eligibility hints |
| `/help/guide` | `GET` | Optional | Structured step-by-step manual & searchable FAQs (`guide_steps`, `faqs`) localized in `en`, `mr`, `hi` |

---

## 8. Officer Consultations, Advisories & Admin Governance

### Consultations (`/api/v1/consultation`)
- `GET /consultation/desk` — District KVK metadata, contact info, and active officer roster.
- `POST /consultation/escalate` & `/escalate-with-image` — Farmer creates consultation ticket (with Cloudinary image attachment on photo upload).
- `GET /consultation/tickets` — Role-scoped tickets (Farmer sees own; Officer sees district queue; Admin sees statewide).
- `POST /consultation/tickets/{id}/claim` — Officer claims an unassigned district ticket (`pending` -> `in_progress`).
- `PATCH /consultation/tickets/{id}/assign` — Admin assigns/reassigns ticket to a district officer.
- `POST /consultation/review` — Officer or Admin submits `officer_response` and marks `resolved` / `in_progress`.

### Extension Officer Portal (`/api/v1/officer`)
- `GET /officer/overview` — Priority consultation queue, district KPIs, district weather/APMC summary, top diseases, active alerts.
- `GET /officer/surveillance` — District farmers directory, avg soil N-P-K/pH & score, top disease alerts, recent leaf scans.
- `GET /officer/farmers/{farmer_id}/activity` — Complete agronomy audit (profile, scans, soil cards, consultations) scoped to officer's district.

### Admin & Shared Telemetry (`/api/v1`)
- `GET /public/stats` *(Public)* — Live counts (`farmers_count`, `officers_count`, `scans_count`, `disease_classes: 142`, `supported_crops: 39`, `database_latency_ms`).
- `GET /dashboard/farmer-stats` *(Farmer)* & `GET /dashboard/queries` *(Unified 5-source history across scans, soil cards, AI chats, crop advisories, consultations)*.
- `GET / POST / PATCH / DELETE /advisories` & `PATCH /advisories/{id}/toggle` — Official district/crop alert broadcasts (Admin & Officer mutations).
- `GET /admin/overview`, `/admin/farmers`, `/admin/farmers/{id}/activity`, `PATCH /admin/farmers/{id}/status` — Farmer management & telemetry.
- `GET / POST /admin/officers`, `PATCH /admin/officers/{id}`, `/status`, `POST /reset-password` — KVK Officer provisioning & credential lifecycle.
- `GET /admin/reports`, `GET / PUT /admin/settings` — Aggregate disease/soil reports and dynamic runtime `confidence_threshold` / helpline / banner settings.
