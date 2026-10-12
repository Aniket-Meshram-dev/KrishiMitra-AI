# Software Requirements Specification (SRS)
## Project: KrishiMitra AI (कृषी मित्र AI)
### Standard: IEEE Std 830-1998 Compatible Specification

**Document Version:** 1.0.0  
**Project Identifier:** UCBIL0771  
**Target Geo-Scope:** Maharashtra State Agriculture  

---

## 1. Introduction

### 1.1 Purpose
This document specifies the software requirements for **KrishiMitra AI**, an AI-powered agricultural advisory platform designed for farmers, agricultural extension officers, and administrators in Maharashtra. It defines both functional and non-functional requirements and serves as the binding contract for system architecture, testing, and implementation.

### 1.2 Scope of the System
KrishiMitra AI consists of:
* A responsive Next.js frontend web application (`/client`) offering multilingual voice and text interaction.
* A high-throughput Python FastAPI backend (`/server`) orchestrating deep learning vision models, machine learning tabular models, local RAG knowledge retrieval, and relational data persistence.
* A zero-cost architecture utilizing local CPU inference, SQLite, in-memory caching, and optional Google Colab GPU training pipelines.

### 1.3 Crop Scope Delimitation
* **In-Scope Crops for Disease Vision (Phase 1):** Tomato, Potato, Grape, Maize (21 classes total).
* **In-Scope Crops for Soil Recommendation:** Maize, Cotton, Banana, Grapes, Pomegranate, Mango, Orange, Chickpea, Pigeonpeas, Mungbean, Blackgram, Lentil (12 crops).
* **Excluded Crops:** All non-Maharashtra crops (e.g., Apple, Blueberry, Cherry, Peach, Coffee, Jute) are completely excluded from APIs, inference pipelines, and UI elements.

---

## 2. Overall Description

### 2.1 System Environment & User Classes
* **Farmer (शेतकरी):** Primary user interacting via voice or simple icon touch. Seeks disease diagnosis, soil fertilizer tips, mandi prices, and weather forecasts.
* **Agricultural Extension Officer (कृषी अधिकारी):** Reviews escalated cases where AI confidence was below threshold, audits remedies, and posts region-specific advisories.
* **System Administrator:** Manages user roles, updates knowledge documents, and monitors service health.

### 2.2 Design and Implementation Constraints
* **Free-Only Requirement:** The platform must execute without any mandatory paid APIs (e.g., paid OpenAI accounts). Free-tier services (Gemini free API key) or fully offline rule/retrieval engines are used.
* **Local Inference:** Disease detection and crop recommendation must execute on local CPU in sub-second to low-second times.
* **Safety Gating:** A configurable confidence threshold (`DISEASE_CONFIDENCE_THRESHOLD >= 0.90`) must prevent speculative medical/chemical recommendations.

---

## 3. Specific Functional Requirements (FR1 to FR11)

### FR1: Authentication, Authorization & Farm Profiles
* **FR1.1:** System shall provide phone/username registration and login with JWT token issuance (access token 60m expiry, refresh token 7d expiry).
* **FR1.2:** System shall support simulated OTP verification for low-friction farmer login.
* **FR1.3:** User profile shall store farmer's district (e.g., Pune, Nashik, Kolhapur), taluka, farm area in acres, soil type (Black, Red, Loamy), and current active crops.
* **FR1.4:** Role-Based Access Control (RBAC) shall enforce distinct permissions for `FARMER`, `OFFICER`, and `ADMIN`.

### FR2: Grounded Multilingual Conversational AI (RAG)
* **FR2.1:** System shall provide a conversational endpoint supporting Marathi, Hindi, and English.
* **FR2.2:** RAG pipeline shall embed queries and retrieve top-$k$ passages from verified MPKV Rahuri / ICAR / KVK knowledge collections.
* **FR2.3:** Responses must cite the source title and section.
* **FR2.4:** If cosine similarity of retrieved context is below the minimum threshold ($< 0.65$), the system shall refuse to guess and suggest consulting an extension officer.

### FR3: Plant Disease Detection (21 In-Scope Classes)
* **FR3.1:** System shall accept image uploads (`.jpg`, `.jpeg`, `.png`, `.webp`) up to 10 MB.
* **FR3.2:** System shall preprocess images (RGB conversion, resize to $224 \times 224$, ImageNet normalization).
* **FR3.3:** PyTorch model (EfficientNet-B0 or MobileNetV3) shall compute logits and softmax probabilities across the 21 classes.
* **FR3.4:** Response shall return crop name, disease name, probability score, symptoms, causes, organic control, chemical treatment, and preventive measures.

### FR4: Confidence Safety Threshold
* **FR4.1:** System shall evaluate top-1 probability against `DISEASE_CONFIDENCE_THRESHOLD` (default 0.90).
* **FR4.2:** If probability is $< 0.90$, system shall return `status: "uncertain"` with a clear warning: *"Confidence is low (<90%). Please avoid unverified chemical sprays and consult a Krishi Officer."*
* **FR4.3:** Uncertain detections shall automatically offer an "Escalate to Officer" button.

### FR5: Maharashtra Crop Recommendation
* **FR5.1:** System shall accept soil inputs: Nitrogen (N: 0–140 kg/ha), Phosphorus (P: 5–145 kg/ha), Potassium (K: 5–205 kg/ha), soil pH (3.5–9.9), temperature (°C), relative humidity (%), and rainfall (mm).
* **FR5.2:** Filtered Random Forest / Decision Tree model shall output ranked predictions among the 12 Maharashtra-focused crops.
* **FR5.3:** System shall provide probability scores and agronomic justification for each ranked crop.

### FR6: Fertilizer & Irrigation Advisory
* **FR6.1:** System shall compute nutrient deficits between current soil NPK and target crop requirements.
* **FR6.2:** System shall calculate required quantities of standard Indian commercial fertilizers (Urea 46% N, DAP 18:46:0, MOP 60% K2O, Single Super Phosphate).
* **FR6.3:** Advisory shall split fertilizer application across basal, vegetative, flowering, and fruiting stages.

### FR7: Soil Health Card (SHC) Analysis (OCR)
* **FR7.1:** System shall accept scanned/photographed Soil Health Card images.
* **FR7.2:** OCR engine shall parse numeric values for Available Nitrogen, Phosphorus, Potassium, pH, Electrical Conductivity (EC), and Organic Carbon (OC).
* **FR7.3:** System shall classify soil health status (Low, Medium, High, Alkaline, Acidic) and generate targeted amendment recommendations (e.g., Gypsum for sodic soils, Lime for acidic soils).

### FR8: Real-Time Weather & Agro-Advisory
* **FR8.1:** System shall retrieve 7-day forecasts for major Maharashtra districts using OpenWeatherMap or local simulated agro-meteorology data.
* **FR8.2:** System shall synthesize weather parameters into actionable farming advisories (spray safety index, irrigation urgency, frost alert, humidity-driven fungal warning).

### FR9: Maharashtra Mandi Price Tracker
* **FR9.1:** System shall maintain live/cached modal prices for key agricultural commodities across Maharashtra APMC markets (Pune, Nashik, Kolhapur, Sangli, Solapur, Nagpur, Jalgaon, Ahmednagar).
* **FR9.2:** System shall display 7-day price trends and recommend best selling windows.

### FR10: Government Agricultural Schemes
* **FR10.1:** System shall provide a searchable database of active schemes in Maharashtra (PM-Kisan, Namo Shetkari Mahasanman Nidhi, PMFBY, Magel Tyala Shet Tale, Sub-Mission on Agricultural Mechanization).
* **FR10.2:** System shall provide eligibility filters based on landholding category (Marginal $< 1$ ha, Small $1–2$ ha, Medium $> 2$ ha).

### FR11: Expert Escalation & Consultation
* **FR11.1:** Farmers can escalate uncertain queries or disease images with a voice/text description to Krishi Officers.
* **FR11.2:** Officers shall have a dedicated portal to view pending queries, inspect uploaded leaf photos, write verified prescriptions, and mark queries as resolved.

---

## 4. Non-Functional Requirements (NFR)

### 4.1 Performance & Response Latency
* **NFR-P1:** Disease inference latency $\le 1500$ ms on CPU.
* **NFR-P2:** Crop recommendation inference latency $\le 200$ ms.
* **NFR-P3:** Chatbot RAG query response $\le 3000$ ms.

### 4.2 Accuracy & Model Integrity
* **NFR-A1:** Plant disease model test set accuracy $\ge 99.0\%$ on held-out in-scope PlantVillage validation split.
* **NFR-A2:** Zero data leakage guarantee: Dataset split conducted prior to data augmentation.
* **NFR-A3:** Crop recommendation model cross-validated accuracy $\ge 98.0\%$.

### 4.3 Availability & Offline Resilience
* **NFR-AV1:** Zero hard-failure dependency on external internet services. All external APIs (Weather, LLM) must have robust local mock/cached fallbacks.

### 4.4 Usability & Accessibility
* **NFR-U1:** All primary user journeys must be accessible within 3 clicks/taps from the dashboard.
* **NFR-U2:** Full Marathi localization support with high-contrast UI elements suitable for outdoor sunlight viewing.
