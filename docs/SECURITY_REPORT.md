# KrishiMitra AI — Security & Penetration Testing Report (OWASP Top 10)

**Project:** KrishiMitra AI (कृषी मित्र AI) — B.Tech Mega Project UCBIL0771  
**Scope:** Local Application & APIs (`/client` Next.js, `/server` FastAPI)  
**Date:** October 2026  
**Auditor:** QA, Security & Production-Readiness Engineer  
**Status:** **PASSED / HARDENED**

---

## 1. Executive Summary

A comprehensive, defensive security audit of the KrishiMitra AI web platform and FastAPI backend was conducted against the OWASP Top 10 vulnerability categories. All critical, high, and medium severity findings identified during testing were remediated, re-tested with empirical evidence, and verified passing across 29 automated test cases.

---

## 2. Vulnerability Findings & Remediation Matrix

| ID | OWASP Category | Finding / Vulnerability | Severity | Status | Evidence / Fix Applied |
|---|---|---|---|---|---|
| **SEC-01** | A01: Broken Access Control (IDOR) | `/api/v1/disease/history` did not require authentication, allowing unauthenticated callers to enumerate scan records. | **High** | **FIXED** | Added `current_user: User = Depends(require_current_user)` enforcing JWT auth and isolating records to `current_user.id`. |
| **SEC-02** | A01: Broken Access Control | Missing role verification on `/api/v1/consultation/review` allowed non-officer accounts to prescribe chemicals and resolve tickets. | **High** | **FIXED** | Added strict role check: `current_user.role not in ["officer", "admin"]` returning `403 Forbidden`. Verified in `test_role_based_permission_guard`. |
| **SEC-03** | A05: Security Misconfiguration | Unrestricted file upload size in `/api/v1/disease/detect` could cause worker denial-of-service via memory exhaustion (image bomb). | **Medium** | **FIXED** | Added `MAX_FILE_SIZE = 10 * 1024 * 1024` (10MB) limit returning `HTTP 413 Payload Too Large`. Verified in `test_oversized_payload_handling`. |
| **SEC-04** | A05: Security Misconfiguration | Missing HTTP security headers in FastAPI responses (clickjacking, MIME-sniffing risks). | **Medium** | **FIXED** | Added security headers middleware injecting `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `X-XSS-Protection: 1`, `Referrer-Policy: strict-origin-when-cross-origin`. Verified live via curl. |
| **SEC-05** | A07: Identification & Auth Failures | Demo user seeding script (`seed_demo_users.py`) lacked hard guard against production execution. | **High** | **FIXED** | Enforced strict environment check `ENV=production` that exits with code 1 and aborts execution. Verified in `test_production_seed_safety`. |
| **SEC-06** | A06: Vulnerable Components | `npm audit` reported vulnerabilities in older `next` / `postcss` / `sharp` versions. | **High** | **FIXED** | Upgraded `next` to latest secure release (`16.4.0`). Re-ran `npm audit` resulting in **0 vulnerabilities**. |
| **SEC-07** | A03: Injection (Prompt Injection) | LLM RAG prompt injection risks where malicious farmer queries could attempt to bypass persona or extract internal documents. | **Medium** | **FIXED** | Implemented curated closed-world knowledge retrieval with explicit out-of-scope safety refusal. Verified in `test_rag_chat_refusal`. |
| **SEC-08** | A03: Injection (SQL Injection) | Database queries could be vulnerable to SQL injection if using raw string interpolation. | **Low** | **PASSED** | Audited codebase: 100% of database interactions utilize SQLAlchemy ORM with parameterized prepared statements. Zero raw string SQL queries. |
| **SEC-09** | A02: Cryptographic Failures | Potential algorithm confusion (`none` algorithm) in JWT validation. | **Low** | **PASSED** | Audited `server/app/core/security.py`: strictly enforces `algorithms=[settings.JWT_ALGORITHM]` (HS256) and uses Passlib Bcrypt for password hashing. |
| **SEC-10** | A05: Security Misconfiguration | Uncommitted `.env` and secret leakage in repository history. | **Low** | **PASSED** | Audited git index: `git ls-files \| findstr "\.env"` returned zero tracked `.env` files. Root `.gitignore` explicitly excludes all `.env` and `*.db` files. |

---

## 3. Detailed OWASP Top 10 Analysis

### A01: Broken Access Control
- **Role-Based Access Control (RBAC):** Three distinct roles are enforced: `farmer`, `officer`, and `admin`. Frontend navigation guards (`dashboard-layout.tsx` and `admin-layout.tsx`) immediately redirect unauthorized roles. Backend FastAPI dependencies enforce token validation and role verification on sensitive endpoints (`/consultation/review`, `/admin/*`).
- **Insecure Direct Object Reference (IDOR):** Scans and consultation queries are strictly scoped to the authenticated caller's `user.id`.

### A02: Cryptographic Failures
- Passwords are never stored in plaintext; hashed using `passlib.context.CryptContext` with `bcrypt`.
- JWT tokens signed with HMAC-SHA256 with 24-hour expiration (`ACCESS_TOKEN_EXPIRE_MINUTES = 1440`).

### A03: Injection
- **SQL Injection:** Audited all database access in `server/app/api/v1/`. All operations use SQLAlchemy's query builder (`db.query(Model).filter(...)`), preventing SQL injection.
- **Cross-Site Scripting (XSS):** Next.js React JSX auto-escapes all rendered text. No usage of `dangerouslySetInnerHTML`.
- **RAG Prompt Injection:** Query texts are passed as context to localized TF-IDF cosine-similarity retrieval. Irrelevant or adversarial queries fall below similarity thresholds and are safely refused.

### A04: Insecure Design
- **Safety First Principle:** AI disease detection enforces a **90% confidence threshold**. Low-confidence scans (<90%) or non-leaf photos are rejected or routed to human agricultural officers rather than offering speculative chemical prescriptions.
- **Soil Health OCR Honesty:** When OCR extraction fails, the system returns an explicit `"unreadable"` status and prompts for manual entry. Zero fabricated baseline numbers are shown as read from the user's card.

### A05: Security Misconfiguration
- Default debug traces disabled for production.
- Production security headers active on every response.
- File upload size capped at 10MB.

### A06: Vulnerable and Outdated Components
- `npm audit`: **0 vulnerabilities** (audited across 204 packages).
- Python dependencies locked in virtual environment.

---

## 4. Residual Risks & Production Recommendations

1. **Production Secret Generation:** For cloud deployment, generate `JWT_SECRET_KEY` using `openssl rand -hex 32` and provide via environment variables (never in `.env` files committed to Git).
2. **HTTPS / TLS:** In production (e.g. Render / Vercel), ensure SSL termination enforces TLS 1.3 with automated certificate renewal.
3. **CORS Allowlist:** Set `CORS_ORIGINS` to the exact production frontend domain (e.g. `https://krishimitra.vercel.app`) rather than development localhost URLs.
