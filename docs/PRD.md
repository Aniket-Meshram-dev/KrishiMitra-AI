# Product Requirements Document (PRD)
## Project: KrishiMitra AI (कृषी मित्र AI)
### AI-Based Farmer Query Support & Advisory System (Maharashtra Edition)

**Document Version:** 1.0.0  
**Status:** Approved for Implementation  
**Academic Reference:** B.Tech Mega Project (UCBIL0771), KIT's College of Engineering (Autonomous), Kolhapur  
**Target Region:** Maharashtra, India  
**Target Operating Environment:** Free-Tier / Open-Source / Local + Google Colab  

---

## 1. Executive Summary & Vision
KrishiMitra AI is an intelligent, accessible, and grounded agricultural advisory system engineered specifically for smallholder and marginal farmers across Maharashtra. The platform bridges the rural extension gap by delivering expert-grade advisory services via text and voice in Marathi, Hindi, and English.

Unlike generic LLM chatbots that pose high hallucination risks, KrishiMitra AI enforces strict domain grounding using a localized Retrieval-Augmented Generation (RAG) knowledge base (curated from ICAR, MPKV Rahuri, and KVK guidelines), a high-precision computer vision pipeline tailored to Maharashtra cash and food crops, and data-driven agronomic recommendation engines.

---

## 2. Problem Statement & Context
1. **Critical Crop Losses in Maharashtra:** Farmers frequently suffer 15–25% yield losses in major crops (Tomato, Potato, Grape, Maize, Cotton, Sugarcane) due to late disease detection, excessive chemical application, and erratic weather events (unseasonal rains, heatwaves).
2. **Acute Extension Deficit:** The ratio of agricultural extension officers to farming families exceeds 1:1,000 against the ICAR-recommended 1:400.
3. **Language & Literacy Barriers:** Most national digital agriculture portals are text-heavy and English/Hindi-centric, alienating Marathi-speaking grassroots farmers.
4. **Hallucination Risk in AI:** Recommending incorrect pesticide dosage or improper fertilizer mixes causes direct crop destruction and financial ruin. AI advice must be verifiable, cited, and gated by strict confidence thresholds.

---

## 3. Product Scope & Crop Boundaries

### 3.1 Targeted Crop Scope
To maximize real-world accuracy (target 99%+ on verified test sets) and avoid overgeneralization, KrishiMitra AI strictly confines its ML and advisory engines to Maharashtra's dominant agrarian profile:

* **Disease Detection (Phase 1 In-Scope):**
  * **Tomato (टोमॅटो):** 10 disease/healthy classes (Early Blight, Late Blight, Bacterial Spot, Leaf Mold, Septoria, Spider Mites, Target Spot, Mosaic Virus, Yellow Leaf Curl, Healthy).
  * **Potato (बटाटा):** 3 classes (Early Blight, Late Blight, Healthy).
  * **Grape (द्राक्ष):** 4 classes (Black Rot, Esca/Black Measles, Leaf Blight/Isariopsis, Healthy) — Vital for Nashik, Sangli, and Solapur belts.
  * **Maize/Corn (मका):** 4 classes (Common Rust, Gray Leaf Spot, Northern Leaf Blight, Healthy).
  * *Total In-Scope Phase 1 Classes: 21 classes (PlantVillage).*
* **Disease Detection (Phase 2 Roadmap Candidate Crops):**
  * Cotton (कापूस), Sugarcane (ऊस), Pomegranate (डाळिंब) — Pending verified free open-source datasets (MIT / CC0 / Apache 2.0).
* **Crop Recommendation:**
  * Strictly filtered to 12 Maharashtra-adapted crops:
    `maize, cotton, banana, grapes, pomegranate, mango, orange, chickpea, pigeonpeas, mungbean, blackgram, lentil`.
* **Out-of-Scope Policy:**
  * Out-of-scope crops (e.g., Apple, Blueberry, Cherry, Coffee, Jute) are completely excluded from user dropdowns, model inference, and RAG search spaces to eliminate misleading outputs.

---

## 4. User Personas
1. **Suresh Patil (Marginal Grape & Tomato Farmer, Nashik):**
   * *Needs:* Rapid visual identification of leaf spots on grapes, spray recommendations with Marathi voice instructions, and live Nashik APMC mandi prices.
   * *Tech Comfort:* Low-spec Android smartphone, prefers voice over typing.
2. **Sunita Shinde (Cotton & Pulses Farmer, Jalna/Marathwada):**
   * *Needs:* Guidance on fertilizer dose based on her Soil Health Card, weather alerts for impending rains before pesticide spraying.
   * *Tech Comfort:* Basic smartphone literacy, understands Marathi and Hindi.
3. **Dr. Vinod Deshmukh (Agriculture Extension Officer, KVK / Kolhapur):**
   * *Needs:* Web dashboard to review uncertain queries escalated by the AI, approve remedies, and view regional disease outbreak trends.
   * *Tech Comfort:* High digital literacy, uses desktop and mobile browser.

---

## 5. Key Product Features & Functional Requirements

| Feature ID | Feature Name | Description & Acceptance Criteria |
| :--- | :--- | :--- |
| **F-01** | **Role-Based Auth & Profile** | Phone number registration, simulated OTP, role management (Farmer, Officer, Admin), farm profile (district, taluka, soil type, crops grown). |
| **F-02** | **Multilingual AI Chatbot (RAG)** | Grounded conversational assistant supporting Marathi (मराठी), Hindi (हिंदी), and English. Strictly cites MPKV Rahuri / ICAR docs. Refuses out-of-scope questions and offers expert escalation. |
| **F-03** | **Precision Leaf Disease Scanner** | Upload leaf photo -> Preprocessing -> EfficientNet/MobileNetV3 inference across 21 in-scope classes -> Confidence score, symptoms, chemical & organic remedies, prevention tips. |
| **F-04** | **Uncertainty & Safety Guard** | Default 90% confidence threshold (`DISEASE_CONFIDENCE_THRESHOLD=0.90`). If top confidence < 90%, system tags result as **"Uncertain / तज्ज्ञांचा सल्ला घ्या"** and forbids definitive diagnosis. |
| **F-05** | **Maharashtra Crop Recommender** | Evaluates N, P, K, pH, temperature, humidity, rainfall. Recommends top 3 ranked Maharashtra crops with match probabilities and agronomic justification. |
| **F-06** | **Fertilizer & Irrigation Advisory** | Calculates NPK deficiency from soil inputs and recommends balanced fertilizer doses (Urea, DAP, MOP) by crop growth stage. |
| **F-07** | **Soil Health Card (SHC) OCR** | Upload photo of Government Soil Health Card -> OCR parser extracts N, P, K, pH, EC, OC -> generates instant soil rejuvenation plan. |
| **F-08** | **Maharashtra Weather & Farm Advisory** | 7-day forecast for key Maharashtra districts (Pune, Nashik, Kolhapur, Sangli, Solapur, etc.) with actionable advice (e.g., "Do not spray today due to high wind"). |
| **F-09** | **Live Mandi Price Tracker** | Real-time commodity modal prices across Maharashtra APMCs (Pune, Vashi, Nashik, Kolhapur, etc.) with 7-day trend indicators. |
| **F-10** | **Maharashtra Government Schemes** | Searchable repository of state & central farmer schemes (Namo Shetkari Mahasanman Nidhi, PM-Kisan, PMFBY, Magel Tyala Shet Tale, PoCRA). |
| **F-11** | **Officer Consultation Interface** | Farmers can submit tickets for uncertain diagnoses; Extension Officers review images and provide verified advisories. |
| **F-12** | **Voice STT & TTS** | Voice-in (Web Speech Recognition) and Voice-out (Web Speech Synthesis / gTTS) for effortless interaction in regional dialects. |

---

## 6. Non-Functional Requirements & Free-Tier Constraints
1. **Zero-Cost Deployment Architecture:**
   * All backend services must run on free/local resources (CPU inference, SQLite, local ChromaDB vector store).
   * Free Google Colab integration provided for model training with GPU acceleration.
   * LLM API keys (Gemini API) are strictly optional; if no key is provided, the system seamlessly uses local curated RAG knowledge retrieval.
2. **Performance SLA:**
   * Disease inference < 1.5 seconds on modern CPU.
   * Chatbot RAG response < 3.0 seconds.
   * Crop recommendation < 200 milliseconds.
3. **Accuracy Benchmarks:**
   * Crop Disease Model: Target **99%+ test accuracy** on held-out PlantVillage in-scope test split.
   * Crop Recommendation Model: **98%+ cross-validated accuracy** on filtered Maharashtra dataset.
4. **Data Integrity & No Leakage:**
   * Strict train/validation/test split applied *before* data augmentation.
   * Deduplication checks executed to prevent identical images in train and test splits.

---

## 7. Success Metrics & KPIs
* **Diagnostic Precision:** > 95% top-1 precision on in-scope disease classes.
* **Safety Adherence:** 100% of sub-90% confidence inferences flagged as uncertain with zero destructive hallucinations.
* **Localization Reach:** UI and responses fully navigable in Marathi without English dependency.
* **Academic Review Standards:** Reproducible metrics, complete confusion matrix, transparent field-drop reporting.
