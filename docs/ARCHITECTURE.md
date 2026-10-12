# System Architecture & Technical Design Document
## Project: KrishiMitra AI (Maharashtra Edition)

---

## 1. Architectural Overview & Design Principles

KrishiMitra AI adheres to a clean **two-tier, decoupled architecture**:
* **/client (Frontend Tier):** Next.js 16 (App Router) + React 19 + Tailwind CSS + Lucide React icons. Handles presentation, state management, client-side Speech-to-Text (STT), Speech Synthesis (TTS), and camera access.
* **/server (Backend & AI Tier):** Python 3.11 + FastAPI async microservice framework. Hosts deep learning vision inference, scikit-learn recommendation models, ChromaDB local vector search, SQLite relational storage, and API gateway logic.

```mermaid
graph TD
    User["Farmer / Officer / Admin (Browser or Mobile PWA)"]
    
    subgraph ClientTier ["Client Tier (/client)"]
        UI["Next.js 16 App Router UI"]
        SpeechMgr["Web Speech API (STT / TTS)"]
        State["State / Token Storage"]
        APIClient["API Client (/client/lib/api-client.ts)"]
    end
    
    subgraph ServerTier ["Server Tier (/server)"]
        Gateway["FastAPI Gateway & Auth Middleware"]
        AuthSvc["Auth & Profile Service (JWT / bcrypt)"]
        ChatSvc["Chatbot & RAG Orchestrator"]
        DiseaseSvc["Leaf Disease Diagnostic Service"]
        RecoSvc["Crop & Fertilizer Recommender"]
        WeatherSvc["Weather & Mandi Advisory Service"]
        SoilSvc["Soil Health Card OCR Parser"]
        SchemeSvc["Maharashtra Schemes Engine"]
        ConsultSvc["Officer Escalation Service"]
    end
    
    subgraph AIEngines ["AI & ML Engine Layer (/server/ml_engine)"]
        PyTorchCNN["PyTorch EfficientNet-B0 (21 In-Scope Classes)"]
        SKLearnRec["Scikit-Learn Random Forest / XGBoost"]
        ChromaStore["ChromaDB Vector Store (MPKV / ICAR)"]
        OCREngine["EasyOCR / Tesseract SHC Parser"]
        GeminiFallback["Gemini API / Local Agronomy Fallback"]
    end
    
    subgraph DataTier ["Data Tier"]
        DB[(SQLite Relational DB)]
        KnowledgeDocs["Curated Agronomy Docs (JSON/MD)"]
        ModelWeights["Trained Weights (.pth / .joblib)"]
    end

    User --> UI
    UI --> SpeechMgr
    UI --> APIClient
    APIClient --> Gateway
    
    Gateway --> AuthSvc
    Gateway --> ChatSvc
    Gateway --> DiseaseSvc
    Gateway --> RecoSvc
    Gateway --> WeatherSvc
    Gateway --> SoilSvc
    Gateway --> SchemeSvc
    Gateway --> ConsultSvc
    
    DiseaseSvc --> PyTorchCNN
    RecoSvc --> SKLearnRec
    ChatSvc --> ChromaStore
    ChatSvc --> GeminiFallback
    SoilSvc --> OCREngine
    
    AuthSvc --> DB
    ConsultSvc --> DB
    DiseaseSvc --> DB
    PyTorchCNN --> ModelWeights
    SKLearnRec --> ModelWeights
    ChromaStore --> KnowledgeDocs
```

---

## 2. Component Design & Responsibilities

### 2.1 Client Architecture (`/client`)
* **Routing Structure (`app/`):**
  * `app/page.tsx`: Landing showcase with feature overview and quick access.
  * `app/(auth)/login/` & `app/(auth)/register/`: Authentication screens with OTP simulation.
  * `app/dashboard/page.tsx`: Farmer overview dashboard displaying active crops, current weather, alerts, and quick actions.
  * `app/dashboard/chatbot/page.tsx`: Conversational AI interface with speech input, suggested queries, and message history.
  * `app/dashboard/disease-detection/page.tsx`: Leaf scanner with image drop/upload, confidence gauge, symptom breakdown, and treatment advisory.
  * `app/dashboard/crop-recommendation/page.tsx`: Soil nutrient input form generating ranked Maharashtra crop advice.
  * `app/dashboard/soil-health/page.tsx`: Soil Health Card image scanner and analysis report.
  * `app/dashboard/weather/page.tsx`: Maharashtra district weather advisories and live APMC mandi price boards.
  * `app/dashboard/schemes/page.tsx`: Searchable database of state and national agricultural schemes.
  * `app/dashboard/expert-consult/page.tsx`: Farmer query escalation and Officer prescription interface.
  * `app/admin/page.tsx`: System telemetry, user role audits, and knowledge base management.
* **API Bridge (`/client/lib/api-client.ts`):** Single point of contact for HTTP requests to `/server`, handling JWT token storage, automatic header attachment, and graceful network error handling.
* **Localization Dictionary (`/client/lib/i18n.ts`):** Translation maps covering Marathi (मराठी), Hindi (हिंदी), and English for common UI terms and agronomic vocabulary.

---

### 2.2 Server Architecture (`/server`)

#### A. Core Layer (`app/core/`)
* `config.py`: Environment configuration via `pydantic-settings`. Loads parameters such as `DISEASE_CONFIDENCE_THRESHOLD`, `JWT_SECRET_KEY`, `DATABASE_URL`, and optional `GEMINI_API_KEY`.
* `security.py`: Password hashing using `passlib.context.CryptContext` (bcrypt) and JWT encode/decode routines.

#### B. Machine Learning Engines (`ml_engine/`)
1. **Disease Detector (`ml_engine/disease_detector/`):**
   * `model.py`: EfficientNet-B0 / MobileNetV3 PyTorch architecture head adapted for 21 in-scope classes.
   * `labels.py`: Metadata dictionary for all 21 classes providing English, Marathi, and Hindi names, symptoms, causes, chemical treatments, and organic remedies.
   * `predictor.py`: Image preprocessing pipeline and inference runner with confidence gating.
   * `train_colab.ipynb` / `train.py`: Self-contained Colab notebook and script for data download, stratified splitting, augmentation, and model training.
2. **Crop Recommender (`ml_engine/crop_recommender/`):**
   * `model.py`: Scikit-learn Random Forest classifier with 100 estimators, hyperparameter-tuned and serialized to `.joblib`.
   * `dataset.py`: Kaggle crop dataset loader filtered strictly to 12 Maharashtra crops.
   * `train.py`: Model comparison script evaluating Random Forest vs Decision Tree vs XGBoost with cross-validation.
3. **RAG Knowledge Engine (`ml_engine/rag_knowledge/`):**
   * `knowledge_base.json`: Curated agronomic guide for Maharashtra crops compiled from ICAR and MPKV Rahuri publications.
   * `vector_store.py`: Local vector search and TF-IDF / embedding similarity ranker.
   * `generator.py`: Response generator with strict context citations and low-confidence refusal logic.
4. **Soil Health Card OCR (`ml_engine/ocr_engine/`):**
   * `parser.py`: Image preprocessor and regex-based nutrient extractor for SHC cards.

---

## 3. Data Flow Pipelines

### 3.1 Plant Disease Diagnostic Flow

```mermaid
sequenceDiagram
    autonumber
    actor Farmer
    participant Client as /client UI
    participant Server as /server API Gateway
    participant Predictor as Disease Predictor (PyTorch)
    participant LabelStore as 21-Class Agronomy Store
    participant DB as SQLite DB

    Farmer->>Client: Takes/Uploads Leaf Photo (e.g., Tomato)
    Client->>Server: POST /api/v1/disease/detect (Multipart Image)
    Server->>Predictor: Preprocess Image (224x224, Normalized)
    Predictor->>Predictor: Model Forward Pass -> Softmax Probabilities
    
    alt Top-1 Probability >= 0.90 (Configured Threshold)
        Predictor->>LabelStore: Fetch Symptoms, Organic & Chemical Remedies
        Predictor->>Server: Return Verified Diagnosis (Confidence, Remedies)
        Server->>DB: Record Scan in History
        Server->>Client: 200 OK (Full Advisory Payload)
        Client->>Farmer: Displays Disease, Cure, and Spray Schedule
    else Top-1 Probability < 0.90 (Uncertain)
        Predictor->>Server: Flag Result as Uncertain
        Server->>DB: Log Inconclusive Scan
        Server->>Client: 200 OK (status: "uncertain", advise Officer Consult)
        Client->>Farmer: Shows "Uncertain Diagnosis" + "Ask Krishi Officer" Button
    end
```

### 3.2 Grounded Conversational RAG Flow

```mermaid
sequenceDiagram
    autonumber
    actor Farmer
    participant Client as /client Chatbot
    participant Server as /server Chat API
    participant VectorDB as Local RAG Knowledge Store
    participant Generator as Grounded Generator (Gemini/Fallback)

    Farmer->>Client: Asks: "द्राक्षांवर भुरी रोगाचे नियंत्रण कसे करावे?" (Marathi)
    Client->>Server: POST /api/v1/chat/query {query, language: "mr"}
    Server->>VectorDB: Compute Embedding / Similarity Search (Top-3 Docs)
    
    alt Retrieval Score >= 0.65
        VectorDB-->>Server: Return MPKV Grape Powdery Mildew Guide
        Server->>Generator: Generate Grounded Reply in Marathi with Citations
        Generator-->>Server: Synthesized Reply with Document References
        Server-->>Client: 200 OK {response, sources: ["MPKV Rahuri Grape Advisory 2024"]}
        Client-->>Farmer: Displays Reply and Speaks Audio via TTS
    else Retrieval Score < 0.65 (Out of Domain)
        VectorDB-->>Server: Insufficient Grounded Context
        Server-->>Client: 200 OK {response: "याबद्दल खात्रीशीर माहिती उपलब्ध नाही. कृपया कृषी अधिकाऱ्यांचा सल्ला घ्या.", refused: true}
        Client-->>Farmer: Explains limitation and offers officer escalation
    end
```

---

## 4. Security & Safety Architecture
1. **Confidence Gating:** Hard rule in `predictor.py` enforcing `confidence >= settings.DISEASE_CONFIDENCE_THRESHOLD`. Sub-threshold scans are never assigned speculative treatments.
2. **Stateless JWT Auth:** Access tokens signed using HMAC-SHA256 with user ID, role, and expiration claim.
3. **Zero Secrets in Repository:** All secrets and configuration read from `.env` files (`.env.example` provided as template).
4. **CORS Isolation:** CORS restricted to localhost origins in development and trusted domains in production.
