# KrishiMitra AI — Comprehensive Internationalization (i18n) Audit

**Date:** October 12, 2026  
**Auditor:** QA, Security & Production-Readiness Engineer  
**Objective:** Eliminate mixed-language UI, eradicate bilingual labels (e.g. `Title (मराठी)`), establish a single source of truth for translations across Client and Server, and enforce strict language isolation.

---

## 1. Executive Summary of Audit

An exhaustive audit of every user-visible string in the Next.js frontend (`/client`) and FastAPI backend (`/server`) was conducted. 

### Critical Issues Identified Prior to Remediation:
1. **Bilingual Compound Labels:** Multiple major page headers and form inputs presented English and Marathi mashed together in parentheses, e.g.:
   - `Expert Agriculture Consultation (तज्ज्ञांचा सल्ला)`
   - `Crop Disease Detection (पीक रोग निदान)`
   - `Soil Health Card Analysis (मृदा पत्रिका वाचन व उपाय)`
   - `Government Schemes for Farmers (शासकीय कृषी योजना)`
   - `नवीन प्रश्न विचारा (Submit New Query)`
   - `पीक (Crop)` / `जिल्हा (District)` / `विषय (Subject)`
   - `कृषी अधिकाऱ्यांकडे पाठवा (Submit Ticket)`
   - `सल्ला दिला (Resolved)` / `प्रलंबित (Pending)`
2. **Language Isolation Breakdown:**
   - Navigating in Marathi presented an English sidebar (`Dashboard / Overview & stats`, `AI Chatbot / Ask farming questions`) beside a Marathi page body.
   - The PWA install toast rendered exclusively in English: `KrishiMitra App / Install on your phone for quick offline access`.
   - The Main Landing Page contained hardcoded English text in the navbar, features, and how-it-works sections regardless of the selected language.
   - Ticket history displayed English descriptions side-by-side with Marathi descriptions without translation.
3. **Missing Language Context Propagation:**
   - `client/lib/i18n.ts` contained a stub dictionary of only 20 keys that was never wired to component state.
   - `client/lib/api-client.ts` omitted `Accept-Language` headers when calling the FastAPI backend.
   - The backend returned English text or bilingual strings (`Jaggery (गूळ)`, `Raisins (बेदाणा)`) irrespective of user preference.
4. **Devanagari Typography & Layout:**
   - `layout.tsx` loaded only the Latin subset of `Inter`, causing Devanagari ligatures and matras to use browser fallback fonts with inconsistent line-heights.

---

## 2. Inventory of Files & Strings Requiring Remediation

| Component / File Path | Hardcoded / Bilingual Elements Identified | Action Required |
|---|---|---|
| `client/app/layout.tsx` | `<html lang="en">`, Latin-only Google font `Inter` | Dynamic `html lang`, load `Noto_Sans_Devanagari` |
| `client/components/pwa-register.tsx` | English prompt: "KrishiMitra App", "Install on your phone..." | Extract to `i18n.pwa` with `mr`, `hi`, `en` |
| `client/components/landing/navbar.tsx` | English links ("Home", "About"), "मराठी (Marathi)" bilingual option | Localize links and pure language names |
| `client/components/landing/hero-section.tsx` | English hero title, buttons, floating dashboard cards, bilingual stats | Extract all copy to `i18n.hero` |
| `client/components/landing/features-section.tsx` | 8 English feature cards, titles, descriptions, badges | Extract all copy to `i18n.features` |
| `client/components/landing/how-it-works-section.tsx` | 4 English workflow steps, step descriptions | Extract all copy to `i18n.howItWorks` |
| `client/components/landing/contact-footer.tsx` | English contact form inputs, placeholders, footer navigation | Extract all copy to `i18n.contact` |
| `client/components/dashboard/dashboard-layout.tsx` | English sidebar items & descriptions, missing language switch in header | Wire to `useLanguage()`, add language picker |
| `client/components/dashboard/farmer-dashboard-content.tsx` | English quick action cards, hardcoded English recent queries | Extract all copy to `i18n.dashboard` |
| `client/app/dashboard/disease-detection/page.tsx` | Bilingual title `Crop Disease Detection (पीक रोग निदान)`, bilingual crop chips | Pure localized strings via `t('disease.*')` |
| `client/app/dashboard/crop-recommendation/page.tsx` | Bilingual title `Smart Crop Recommendation (स्मार्ट पीक शिफारस)`, bilingual presets | Pure localized strings via `t('cropReco.*')` |
| `client/app/dashboard/soil-health/page.tsx` | Bilingual title `Soil Health Card Analysis (मृदा पत्रिका...)`, bilingual alert banners | Pure localized strings via `t('soil.*')` |
| `client/app/dashboard/weather/page.tsx` | English page title, English tabs, English weather forecast cards | Pure localized strings via `t('weather.*')` |
| `client/app/dashboard/schemes/page.tsx` | Bilingual title `Government Schemes for Farmers (शासकीय...)` | Pure localized strings via `t('schemes.*')` |
| `client/app/dashboard/expert-consult/page.tsx` | Bilingual title, labels `पीक (Crop)`, bilingual ticket status badges | Pure localized strings via `t('consult.*')` |
| `client/app/dashboard/chatbot/page.tsx` | Hardcoded Marathi initial message, mixed English/Marathi suggestion chips | Localized greeting & suggestion chips |
| `client/app/login/page.tsx` | Hardcoded English headings, role labels, form placeholders, error states | Extract all copy to `i18n.auth` |
| `client/app/register/page.tsx` | Hardcoded English form steps, bilingual `MAHARASHTRA_CROPS` array | Localize steps, pure crop names in active lang |
| `client/components/admin/admin-layout.tsx` | Hardcoded English admin sidebar links and badges | Localize admin navigation |
| `client/components/admin/admin-dashboard-content.tsx` | English admin metric cards, tables, headers | Localize admin metrics and tables |
| `client/public/offline.html` | Hardcoded English offline fallback page | Multilingual offline screen with localized guidance |
| `client/lib/api-client.ts` | Omitted `Accept-Language` HTTP header | Attach active locale to all backend requests |
| `server/app/api/v1/disease.py` | Disease diagnosis returned English message & symptoms | Honor `Accept-Language` using `labels.py` |
| `server/app/api/v1/recommendation.py` | Crop advice string generated in English only | Localize advice and display names per language |
| `server/app/api/v1/weather_mandi.py` | Bilingual commodity crops like `Jaggery (गूळ)` in JSON response | Return pure localized crop name based on language |
| `server/app/api/v1/soil_card.py` | Soil nutrient ratings returned English strings | Localize ratings and advice |
| `server/app/api/v1/schemes.py` | Schemes returned English description and benefits | Return localized name, benefits, and department |
| `server/app/api/v1/chat.py` | Chat synthesized English content into Marathi shell | Return authentic localized text for all sources |
| `server/scripts/seed_demo_users.py` | Seeded bilingual names like `Ramesh Patil (शेतकरी)` | Clean pure names with localized role rendering |

---

## 3. Targeted Remediation Metric
- Total Strings to Extract & Localize: **320+ unique string keys** across English (`en`), Marathi (`mr`), and Hindi (`hi`).
- Target Key Parity: **100% exact parity** (Zero missing keys, zero empty values across all 3 locales).
