# KrishiMitra AI — Security Architecture & OWASP Audit

**Version:** 2.0.0  
**Scope:** Full-Stack Web App (`client/app/`, `client/components/`) & FastAPI Backend (`server/app/`)  
**Status:** Production Hardened (Passed across `77` Pytest security/functional checks)

---

## 1. Role-Based Access Control (RBAC) Matrix

KrishiMitra AI enforces strict role separation across **Farmer**, **Extension Officer**, and **Administrator** accounts using HMAC-SHA256 JWT bearer tokens and server-side FastAPI dependencies (`require_current_user`, role checks):

| Capability / Resource | Guest (Unauthenticated) | Farmer (`farmer`) | Extension Officer (`officer`) | Administrator (`admin`) |
|---|---|---|---|---|
| Landing, Auth & Public Telemetry | Read `/`, `/login`, `/register`, `/public/stats` | Same | Same | Same |
| Farmer Dashboard & Personal Scans/Soil/History | Forbidden (`401`) | Full Own-Record Access (IDOR isolated) | Field Reference Tools (No farmer private edit) | Quick Switch Read Telemetry |
| Permanent Self-Service Account Delete | Forbidden (`401`) | Permitted (`DELETE /auth/account` + Cloudinary purge) | Blocked (Managed by Admin) | Blocked (`403` Protected) |
| Consultation Ticket Creation | Forbidden (`401`) | Create own tickets (`/consultation/escalate*`) | View district queue | View all statewide tickets |
| Claim & Prescribe Treatment | Forbidden (`401`) | Forbidden (`403`) | Claim & resolve district tickets (`/review`) | Assign officers & override reply |
| District Surveillance & Farmer Agronomy View | Forbidden (`401`) | Forbidden (`403`) | Scoped strictly to assigned jurisdiction district | Statewide access |
| Publish Official Advisories | Forbidden (`401`) | Read active alerts matching farm district | Create/edit/archive own district alerts | Full statewide broadcast CRUD |
| Create/Reset Officers & System Settings | Forbidden (`401`) | Forbidden (`403`) | Forbidden (`403`) | Exclusive (`POST /admin/officers`, `PUT /admin/settings`) |

---

## 2. Authentication, Password & Session Safeguards

- **Password Hashing:** `passlib.context.CryptContext` with `bcrypt`; plaintext passwords are never logged or returned in API serializers.
- **Stateless JWT Signing:** HS256 signed with `JWT_SECRET_KEY` (`algorithms=["HS256"]` explicitly enforced on decode to block `alg=none` algorithm confusion attacks).
- **Suspended Account Rejection:** `is_active == False` users are immediately rejected on login and authenticated dependencies.
- **Officer First-Login Security Flag:** Newly provisioned Extension Officers track `must_change_password` status, highlighted directly on Officer Profile and Admin Officer Roster until updated.
- **Account Deletion Cascade (`DELETE /api/v1/auth/account`):** Requires active password verification / authenticated confirmation before atomically erasing user, farm, scan, soil, chat, crop recommendation, and consultation rows plus signed Cloudinary delete API calls.

---

## 3. OWASP Top 10 Verification & Remediation Matrix

| ID | OWASP Category | Control / Mitigation | Code Reference & Status |
|---|---|---|---|
| **SEC-01** | **A01 Broken Access Control (IDOR)** | All `/disease/history`, `/dashboard/queries`, `/consultation/tickets`, and `/auth/profile` queries filter strictly by `current_user.id` or `current_user.district` (for officers). | `server/app/api/v1/{disease,admin_stats,consultation,officer}.py` — **Verified** |
| **SEC-02** | **A01 Broken Function-Level Auth** | `/consultation/review`, `/advisories` mutations, `/officer/*`, and `/admin/*` enforce explicit `current_user.role` gates returning `HTTP 403`. | `server/app/api/v1/{consultation,officer,admin_stats}.py` — **Verified** |
| **SEC-03** | **A02 Cryptographic Failures** | `bcrypt` hashing + HS256 JWT + HTTPS TLS 1.3 via Cloudflare Pages Edge & Render TLS termination + Cloudinary SHA-1/SHA-256 request signing. | `server/app/core/{security,storage}.py` — **Verified** |
| **SEC-04** | **A03 Injection (SQLi, XSS, Prompt)** | 100% SQLAlchemy ORM parameterized queries (zero raw interpolated SQL); React JSX auto-escaping; RAG cosine/BM25 grounding refuses off-topic injection prompts. | `server/app/models/*`, `server/ml_engine/rag_knowledge/` — **Verified** |
| **SEC-05** | **A04 Insecure Design (AI Safety)** | Clinical `0.90` confidence threshold (`SystemSetting` persisted in Postgres) blocks low-confidence disease diagnoses; Soil OCR returns `unreadable` instead of fabricated nutrients. | `server/ml_engine/disease_detector/predictor.py`, `ocr_engine/parser.py` — **Verified** |
| **SEC-06** | **A05 Security Misconfiguration** | Security response headers (`X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1`, `Referrer-Policy: strict-origin-when-cross-origin`); strict `CORS_ORIGINS` allowlist; `10 MB` file cap (`HTTP 413`). | `server/app/main.py`, `server/app/api/v1/disease.py` — **Verified** |
| **SEC-07** | **A07 Auth & Dev Seeding** | Development user seeder enforces hard `ENV=production` abort guard (`RuntimeError`); demo quick-fill login buttons removed across UI. | `server/scripts/seed_demo_users.py`, `client/app/login/page.tsx` — **Verified** |
| **SEC-08** | **A08 Software & Data Integrity** | Zero `.env` or credential files committed in Git (`gitignore`); ONNX model artifacts tracked checksummed via Git LFS. | `.gitignore`, `.gitattributes` — **Verified** |

---

## 4. Production Hardening Checklist

- [x] `ENV=production` enabled on Render backend with auto-generated 256-bit `JWT_SECRET_KEY`
- [x] `CORS_ORIGINS` restricted explicitly to `https://krishimitra-ai-dw9.pages.dev` (plus localhost dev when developing)
- [x] `ADMIN_EMAIL` / `ADMIN_PASSWORD` seeded cleanly into Neon PostgreSQL without dummy demo farmer/officer fixtures
- [x] Cloudinary API Secret stored exclusively inside Render environment secrets (never exposed to `NEXT_PUBLIC_*`)
- [x] Frontend TypeScript (`tsc --noEmit`: exit `0`) and backend automated security tests (`pytest`: `77/77 passed`) verified prior to deployment
