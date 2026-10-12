# Database Schema & Data Models Specification
## Project: KrishiMitra AI

---

## 1. Relational Database Overview

KrishiMitra AI uses **SQLAlchemy 2.0 ORM** with **SQLite** as the default zero-config local database engine (`krishimitra.db`), seamlessly portable to **PostgreSQL** in production by updating the `DATABASE_URL` environment variable.

### Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    USERS ||--o{ FARMS : owns
    USERS ||--o{ CHAT_SESSIONS : conducts
    USERS ||--o{ DISEASE_SCANS : submits
    USERS ||--o{ CONSULTATION_TICKETS : creates
    USERS ||--o{ SOIL_HEALTH_RECORDS : saves
    
    CONSULTATION_TICKETS ||--o{ CONSULTATION_MESSAGES : contains
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains

    USERS {
        int id PK
        string phone UK
        string name
        string hashed_password
        string role "farmer | officer | admin"
        string district
        string taluka
        string preferred_language
        datetime created_at
    }

    FARMS {
        int id PK
        int user_id FK
        string farm_name
        float land_area_acres
        string soil_type
        string irrigation_source
        string active_crops_json
    }

    DISEASE_SCANS {
        int id PK
        int user_id FK
        string crop
        string disease_predicted
        float confidence
        boolean is_uncertain
        string image_path
        string recommended_treatment_json
        datetime scanned_at
    }

    SOIL_HEALTH_RECORDS {
        int id PK
        int user_id FK
        string card_identifier
        float nitrogen_kg_ha
        float phosphorus_kg_ha
        float potassium_kg_ha
        float ph_level
        float organic_carbon_pct
        string recommendation_notes
        datetime recorded_at
    }

    CONSULTATION_TICKETS {
        int id PK
        int farmer_id FK
        int assigned_officer_id FK
        string crop
        string subject
        string status "pending | reviewed | resolved"
        string image_url
        datetime created_at
        datetime updated_at
    }

    CONSULTATION_MESSAGES {
        int id PK
        int ticket_id FK
        int sender_id FK
        string message_text
        datetime sent_at
    }

    CHAT_SESSIONS {
        int id PK
        int user_id FK
        string title
        datetime started_at
    }

    CHAT_MESSAGES {
        int id PK
        int session_id FK
        string role "user | assistant"
        string content
        string language
        string sources_json
        datetime created_at
    }
```

---

## 2. Relational Table Definitions (DDL)

```sql
-- 1. Users Table
CREATE TABLE users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone VARCHAR(20) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL,
    hashed_password VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'farmer', -- 'farmer', 'officer', 'admin'
    district VARCHAR(50) DEFAULT 'Pune',
    taluka VARCHAR(50) DEFAULT 'Haveli',
    preferred_language VARCHAR(10) DEFAULT 'mr', -- 'mr', 'hi', 'en'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_users_phone ON users(phone);
CREATE INDEX idx_users_role ON users(role);

-- 2. Disease Scans History Table
CREATE TABLE disease_scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    crop VARCHAR(50) NOT NULL,
    disease_predicted VARCHAR(100) NOT NULL,
    confidence FLOAT NOT NULL,
    is_uncertain BOOLEAN NOT NULL DEFAULT 0,
    image_path VARCHAR(255),
    recommended_treatment_json TEXT,
    scanned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX idx_disease_crop ON disease_scans(crop);
CREATE INDEX idx_disease_uncertain ON disease_scans(is_uncertain);

-- 3. Soil Health Records Table
CREATE TABLE soil_health_records (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    card_identifier VARCHAR(100),
    nitrogen_kg_ha FLOAT,
    phosphorus_kg_ha FLOAT,
    potassium_kg_ha FLOAT,
    ph_level FLOAT,
    organic_carbon_pct FLOAT,
    recommendation_notes TEXT,
    recorded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 4. Consultation Tickets (Farmer to Officer)
CREATE TABLE consultation_tickets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    farmer_id INTEGER NOT NULL,
    assigned_officer_id INTEGER,
    crop VARCHAR(50) NOT NULL,
    subject VARCHAR(200) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'pending', -- 'pending', 'reviewed', 'resolved'
    image_url VARCHAR(255),
    description TEXT,
    officer_response TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(farmer_id) REFERENCES users(id) ON DELETE CASCADE,
    FOREIGN KEY(assigned_officer_id) REFERENCES users(id) ON DELETE SET NULL
);
CREATE INDEX idx_tickets_status ON consultation_tickets(status);
```

---

## 3. Vector Database Schema (ChromaDB)

* **Collection Name:** `krishi_maharashtra_kb`
* **Embedding Model:** `sentence-transformers/all-MiniLM-L6-v2` (384-dimensional dense vectors) or TF-IDF agronomic vectorizer.
* **Document Schema:**
```json
{
  "id": "mpkv_grape_001",
  "document": "Grape powdery mildew (Erysiphe necator) causes powdery white patches on leaves and berries. Recommended control: Spray Wettable Sulphur 80% WP @ 2g/L or Dinocap 48% EC @ 0.3ml/L.",
  "metadata": {
    "crop": "Grape",
    "topic": "Disease Control",
    "source": "MPKV Rahuri Grape Package of Practices 2024",
    "language": "en",
    "verified_by": "ICAR-NRCG Pune"
  }
}
```
* **Distance Metric:** Cosine Similarity with strict cutoff: queries scoring $< 0.65$ trigger out-of-domain safe refusal.
