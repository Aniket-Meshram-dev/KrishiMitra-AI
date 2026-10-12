# RESTful API Specification
## Project: KrishiMitra AI Backend (FastAPI v1)
### Base URL: `http://localhost:8000/api/v1`

---

## 1. Authentication Endpoints (`/auth`)

### 1.1 Register User
* **Method:** `POST`
* **Path:** `/auth/register`
* **Request Body:**
```json
{
  "phone": "9876543210",
  "name": "Suresh Patil",
  "password": "Password123!",
  "role": "farmer",
  "district": "Nashik",
  "taluka": "Niphad",
  "preferred_language": "mr",
  "crops": ["Grape", "Tomato"]
}
```
* **Response (201 Created):**
```json
{
  "user_id": 1,
  "phone": "9876543210",
  "name": "Suresh Patil",
  "role": "farmer",
  "access_token": "eyJhbGciOiJIUzI1Ni...",
  "token_type": "bearer"
}
```

### 1.2 Login User
* **Method:** `POST`
* **Path:** `/auth/login`
* **Request Body:**
```json
{
  "phone": "9876543210",
  "password": "Password123!"
}
```
* **Response (200 OK):**
```json
{
  "access_token": "eyJhbGciOiJIUzI1Ni...",
  "token_type": "bearer",
  "user": {
    "id": 1,
    "phone": "9876543210",
    "name": "Suresh Patil",
    "role": "farmer",
    "district": "Nashik",
    "preferred_language": "mr"
  }
}
```

### 1.3 Get Current User Profile
* **Method:** `GET`
* **Path:** `/auth/me`
* **Headers:** `Authorization: Bearer <token>`
* **Response (200 OK):**
```json
{
  "id": 1,
  "phone": "9876543210",
  "name": "Suresh Patil",
  "role": "farmer",
  "district": "Nashik",
  "taluka": "Niphad",
  "crops": ["Grape", "Tomato"],
  "preferred_language": "mr"
}
```

---

## 2. Plant Disease Diagnostics (`/disease`)

### 2.1 Detect Disease from Leaf Image
* **Method:** `POST`
* **Path:** `/disease/detect`
* **Request:** `multipart/form-data`
  * `file`: Image file (`.jpg`, `.jpeg`, `.png`, `.webp`)
  * `crop_hint`: (Optional string, e.g., "Tomato", "Grape", "Potato", "Corn")
* **Response (200 OK - High Confidence >= 0.90):**
```json
{
  "status": "success",
  "crop": "Tomato",
  "disease_name": "Tomato Early Blight",
  "marathi_name": "टोमॅटोवरील करपा (अल्टरनेरिया)",
  "hindi_name": "टमाटर का अगेती झुलसा",
  "confidence": 0.945,
  "is_uncertain": false,
  "threshold_applied": 0.90,
  "severity": "medium",
  "symptoms": [
    "Concentric dark brown rings on older leaves forming a target board appearance",
    "Yellowing halo surrounding the brown spots"
  ],
  "causes": [
    "Fungal infection caused by Alternaria solani",
    "High relative humidity combined with warm temperatures (24-29°C)"
  ],
  "organic_treatment": [
    "Spray Trichoderma viride @ 5g/liter or Neem oil (10,000 ppm) @ 2ml/liter",
    "Prune lower infected leaves to prevent soil-splash re-infection"
  ],
  "chemical_treatment": [
    "Spray Mancozeb 75% WP @ 2.5g/liter or Chlorothalonil 75% WP @ 2g/liter",
    "For severe infestation: Azoxystrobin 18.2% + Difenoconazole 11.4% SC @ 1ml/liter"
  ],
  "prevention": [
    "Follow 2-year crop rotation with non-solanaceous crops",
    "Maintain drip irrigation to avoid leaf wetness"
  ]
}
```

* **Response (200 OK - Low Confidence < 0.90):**
```json
{
  "status": "uncertain",
  "crop": "Tomato",
  "disease_name": "Inconclusive / कमी खात्री",
  "confidence": 0.724,
  "is_uncertain": true,
  "threshold_applied": 0.90,
  "message": "AI खात्री 90% पेक्षा कमी आहे. चुकीची औषध फवारणी टाळण्यासाठी कृपया कृषी अधिकाऱ्यांचा सल्ला घ्या.",
  "escalation_available": true
}
```

---

## 3. Conversational RAG Query (`/chat`)

### 3.1 Submit Agricultural Query
* **Method:** `POST`
* **Path:** `/chat/query`
* **Request Body:**
```json
{
  "message": "टोमॅटो करप्यासाठी कोणती औषधे वापरावीत?",
  "language": "mr",
  "crop_context": "Tomato"
}
```
* **Response (200 OK):**
```json
{
  "reply": "टोमॅटोवरील करपा रोगाच्या नियंत्रणासाठी महात्मा फुले कृषी विद्यापीठ (MPKV) च्या शिफारशीनुसार:\n1. सुरुवातीस मॅन्कोझेब 75% WP (2.5 ग्रॅम/लिटर) फवारावे.\n2. जास्त प्रादुर्भाव असल्यास अझॉक्सिस्ट्रॉबिन + डायफेनोकोनाझोल (1 मिली/लिटर) वापरावे.\n3. सेंद्रिय नियंत्रणासाठी ट्रायकोडर्मा व्हिरिडी (5 ग्रॅम/लिटर) वापरावे.",
  "sources": [
    {
      "title": "MPKV Rahuri Vegetable Disease Management Guide",
      "section": "Solanaceous Crops - Fungal Blight Control",
      "url": "https://mpkv.ac.in"
    }
  ],
  "confidence": 0.88,
  "refused": false
}
```

---

## 4. Crop & Fertilizer Recommendations (`/recommendation`)

### 4.1 Recommend Optimal Crops (Maharashtra Scope)
* **Method:** `POST`
* **Path:** `/recommendation/crop`
* **Request Body:**
```json
{
  "nitrogen": 85.0,
  "phosphorus": 45.0,
  "potassium": 40.0,
  "temperature": 27.5,
  "humidity": 68.0,
  "ph": 6.8,
  "rainfall": 180.0
}
```
* **Response (200 OK):**
```json
{
  "top_crop": "maize",
  "display_name": "Maize (मका)",
  "confidence": 0.962,
  "rankings": [
    {"crop": "maize", "displayName": "Maize (मका)", "probability": 0.962},
    {"crop": "cotton", "displayName": "Cotton (कापूस)", "probability": 0.025},
    {"crop": "banana", "displayName": "Banana (केळी)", "probability": 0.010}
  ],
  "agronomic_advice": "Ideal soil and rainfall conditions for hybrid maize varieties (Pioneer, Rajarshi) in Western Maharashtra."
}
```

### 4.2 Fertilizer Dosage Calculator
* **Method:** `POST`
* **Path:** `/recommendation/fertilizer`
* **Request Body:**
```json
{
  "crop": "Grape",
  "growth_stage": "flowering",
  "nitrogen": 40.0,
  "phosphorus": 20.0,
  "potassium": 150.0,
  "soil_type": "Black Soil"
}
```
* **Response (200 OK):**
```json
{
  "crop": "Grape",
  "growth_stage": "flowering",
  "deficit": {"N": "High Deficit", "P": "Moderate Deficit", "K": "Sufficient"},
  "fertilizer_plan": [
    {"fertilizer": "Urea (46% N)", "quantity_kg_per_acre": 25, "timing": "Immediate split dose via fertigation"},
    {"fertilizer": "12:61:00 (Mono Ammonium Phosphate)", "quantity_kg_per_acre": 15, "timing": "Drip application at pre-bloom stage"},
    {"fertilizer": "00:00:50 (SOP)", "quantity_kg_per_acre": 20, "timing": "Berry development stage"}
  ]
}
```

---

## 5. Soil Health Card OCR (`/soil-card`)

### 5.1 Parse Soil Health Card Photo
* **Method:** `POST`
* **Path:** `/soil-card/parse`
* **Request:** `multipart/form-data`
  * `file`: Image of card (`.jpg`, `.png`)
* **Response (200 OK):**
```json
{
  "card_number": "MH-PUN-2024-8841",
  "extracted_values": {
    "nitrogen_kg_ha": 180.5,
    "phosphorus_kg_ha": 18.2,
    "potassium_kg_ha": 310.0,
    "ph": 7.8,
    "ec": 0.45,
    "organic_carbon_percent": 0.42
  },
  "soil_rating": {
    "nitrogen": "Low",
    "phosphorus": "Low",
    "potassium": "High",
    "ph": "Slightly Alkaline",
    "organic_carbon": "Low"
  },
  "recommended_amendments": [
    "Incorporate 5 tons/acre well-rotted Farmyard Manure (FYM) to raise organic carbon.",
    "Apply Azotobacter biofertilizer to enhance microbial nitrogen fixation."
  ]
}
```

---

## 6. Weather & Mandi Tracking (`/weather-mandi`)

### 6.1 Get Maharashtra District Forecast & Advisory
* **Method:** `GET`
* **Path:** `/weather-mandi/weather?district=Nashik`
* **Response (200 OK):**
```json
{
  "district": "Nashik",
  "current": {
    "temp": 29.4,
    "humidity": 58,
    "condition": "Clear",
    "wind_speed_kmh": 14.2
  },
  "spray_advisory": "Favorable conditions for foliar spraying today. Low wind and zero rain probability.",
  "7_day_forecast": [
    {"day": "Today", "max_temp": 31, "min_temp": 18, "rain_prob": 5, "condition": "Sunny"},
    {"day": "Tomorrow", "max_temp": 32, "min_temp": 19, "rain_prob": 10, "condition": "Partly Cloudy"}
  ]
}
```

### 6.2 Get Live APMC Mandi Prices
* **Method:** `GET`
* **Path:** `/weather-mandi/mandi?district=Nashik`
* **Response (200 OK):**
```json
{
  "district": "Nashik",
  "market": "Nashik APMC",
  "commodities": [
    {"crop": "Tomato", "variety": "Hybrid", "modal_price": 1800, "unit": "Rs/Quintal", "trend": "up", "change_pct": 5.8},
    {"crop": "Grapes", "variety": "Thompson Seedless", "modal_price": 5200, "unit": "Rs/Quintal", "trend": "stable", "change_pct": 0.0},
    {"crop": "Onion", "variety": "Red", "modal_price": 2400, "unit": "Rs/Quintal", "trend": "down", "change_pct": -3.2}
  ]
}
```

---

## 7. Government Schemes & Officer Consultations

### 7.1 Search Maharashtra Agricultural Schemes
* **Method:** `GET`
* **Path:** `/schemes?category=all`
* **Response (200 OK):** Returns array of schemes (Namo Shetkari, PM-Kisan, PMFBY, etc.) with benefits, eligibility, and direct application links.

### 7.2 Submit Expert Escalation Ticket
* **Method:** `POST`
* **Path:** `/consultation/escalate`
* **Request:** `multipart/form-data` with `farmer_id`, `crop`, `description`, and optional `leaf_image`.
* **Response (201 Created):** Returns ticket ID and status `"PENDING_OFFICER_REVIEW"`.
