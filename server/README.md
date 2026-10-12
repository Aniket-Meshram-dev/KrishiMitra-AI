# KrishiMitra AI — Backend Server (/server)
## AI-Based Farmer Query Support & Advisory System (Maharashtra Edition)
**FastAPI • PyTorch • Scikit-Learn • ChromaDB • SQLite • EasyOCR**

---

## 1. Overview
The `/server` folder contains all backend services, machine learning models, RAG vector collections, database models, and RESTful APIs for the KrishiMitra AI platform.

### Scope & Highlights
* **In-Scope Disease Vision (21 Classes):** Tomato (10), Grape (4), Potato (3), Maize/Corn (4).
* **Strict Confidence Threshold (Default 90%):** Configurable in `.env` (`DISEASE_CONFIDENCE_THRESHOLD=0.90`). Low-confidence diagnoses are safely marked as uncertain and escalated to agricultural officers.
* **Maharashtra Crop Recommendation:** Filtered Kaggle dataset across 12 Maharashtra-common crops (`maize, cotton, banana, grapes, pomegranate, mango, orange, chickpea, pigeonpeas, mungbean, blackgram, lentil`) with **99.58% test accuracy** (Random Forest).
* **RAG Knowledge Base:** Curated from MPKV Rahuri, ICAR-NRCG Pune, and KVK publications with automatic source citations and safe refusal of out-of-domain queries.
* **100% Free Architecture:** Zero paid API requirements. Operates with local SQLite, CPU inference, and local knowledge retrieval.

---

## 2. Directory Structure
```
server/
├── app/
│   ├── api/v1/                   # FastAPI REST API endpoints
│   │   ├── auth.py               # Registration, Login, JWT verification
│   │   ├── chat.py               # Grounded RAG conversational endpoint
│   │   ├── disease.py            # Leaf disease detection & history
│   │   ├── recommendation.py     # Crop & Fertilizer calculations
│   │   ├── weather_mandi.py      # Maharashtra district weather & APMC mandi rates
│   │   ├── soil_card.py          # Soil Health Card OCR parsing
│   │   ├── schemes.py            # Maharashtra & Central schemes
│   │   └── consultation.py       # Farmer escalation & Officer review tickets
│   ├── core/
│   │   ├── config.py             # Pydantic environment settings
│   │   ├── security.py           # Password hashing & JWT tokens
│   │   └── database.py           # SQLAlchemy SQLite connection
│   ├── models/                   # SQLAlchemy database models
│   ├── schemas/                  # Pydantic request/response schemas
│   └── main.py                   # FastAPI app entry point & CORS
├── ml_engine/
│   ├── crop_recommender/         # Trained model (crop_model.joblib), train.py, dataset.py
│   ├── disease_detector/         # PyTorch predictor, labels.py, train_disease_colab.ipynb
│   ├── rag_knowledge/            # seed_documents.json, rag_engine.py
│   ├── ocr_engine/               # parser.py for Soil Health Cards
│   └── reports/                  # Evaluation metrics & benchmark JSONs
├── tests/                        # Pytest suite
├── requirements.txt              # Python dependencies
├── .env.example                  # Environment configuration template
└── README.md
```

---

## 3. Quickstart & Setup Instructions

### Prerequisites
* Python 3.10+ (Tested on Python 3.11.9)

### Setup Steps
```bash
# 1. Navigate to /server
cd server

# 2. Activate virtual environment (if not already activated)
# On Windows PowerShell:
.venv\Scripts\Activate.ps1

# 3. Install dependencies
pip install -r requirements.txt

# 4. Copy environment configuration
cp .env.example .env

# 5. Start FastAPI development server
uvicorn server.app.main:app --host 127.0.0.1 --port 8000 --reload
```

Server will be running at:
* **API Base:** `http://localhost:8000/api/v1`
* **Interactive Swagger Docs:** `http://localhost:8000/docs`
* **Alternative Redoc:** `http://localhost:8000/redoc`

---

## 4. Running Backend Tests
```bash
pytest server/tests -v
```

---

## 5. Google Colab Training for Plant Disease Model
To train the MobileNetV3 / EfficientNet model on free GPU:
1. Open Google Colab (`https://colab.research.google.com`).
2. Upload `server/ml_engine/disease_detector/train_disease_colab.ipynb`.
3. Set runtime to **GPU (T4)**.
4. Run all cells to download in-scope PlantVillage classes, perform stratified 70/15/15 train/val/test splitting, train for 15 epochs, and export `disease_model.pth`.
5. Place the downloaded `disease_model.pth` into `server/ml_engine/disease_detector/`.
