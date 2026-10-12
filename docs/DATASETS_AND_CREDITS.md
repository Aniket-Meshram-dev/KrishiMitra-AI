# Datasets and Credits — KrishiMitra AI

This document establishes the verified origin, authors, licenses, and honest scope of all datasets and external information sources utilized in KrishiMitra AI (B.Tech Mega Project UCBIL0771).

---

## 1. Plant Disease Dataset (PlantVillage)

* **Original Authors:** Sharada P. Mohanty, David P. Hughes, and Marcel Salathé (EPFL & Pennsylvania State University)
* **Foundational Paper:** 
  > Mohanty, S. P., Hughes, D. P., & Salathé, M. (2016). *Using deep learning for image-based plant disease detection.* Frontiers in Plant Science, 7, 1419. [doi:10.3389/fpls.2016.01419](https://doi.org/10.3389/fpls.2016.01419)
* **Verified License:** **CC0 1.0 Universal (Public Domain Dedication)** for the foundational open-access release; some Kaggle/Roboflow mirrors package it under CC BY 4.0 or CC BY-NC 4.0.
* **Original Source:** [PlantVillage Open Access Repository](https://github.com/spMohanty/PlantVillage-Dataset)
* **Actual Use in KrishiMitra AI:**
  * Out of the 38 classes and 14 crops in full PlantVillage, **only 4 in-scope crops common to Maharashtra are used**:
    1. **Tomato** (9 classes: Bacterial spot, Early blight, Late blight, Leaf Mold, Septoria leaf spot, Spider mites, Target Spot, Yellow Leaf Curl, Mosaic virus, healthy)
    2. **Potato** (3 classes: Early blight, Late blight, healthy)
    3. **Grape** (4 classes: Black rot, Esca / Black Measles, Leaf blight / Isariopsis, healthy)
    4. **Corn / Maize** (4 classes: Cercospora leaf spot, Common rust, Northern Leaf Blight, healthy)
  * Total in-scope classes: **21 classes**.
* **Trained Architecture:** MobileNetV3-Small with custom classifier head `Sequential(Dropout(0.3), Linear(1024, 21))`.
* **Validation Accuracy:** **99.50%** (verified from checkpoint metadata `best_val_accuracy = 0.9950284` in `best_disease_model.pth`).
* **Test Accuracy:** **99.8% (unverified, reported by student during Colab run)** — not stored in checkpoint file.
* **Critical Academic Honesty Note:**
  > **PlantVillage accuracy reflects laboratory benchmark conditions only.** Images were photographed against uniform laboratory backgrounds (grey/black sheets) under controlled indoor lighting. **This does NOT represent real-world agricultural field accuracy**, where variable sunlight, shadowing, complex leaf backgrounds, soil clutter, dust, and multi-pathogen infections significantly degrade deep learning performance. For field deployments, KrishiMitra AI enforces a strict 90% confidence threshold and routes uncertain cases to human agricultural officers.

---

## 2. Crop Recommendation Dataset

* **Original Author:** Atharva Ingle
* **Platform & Repository:** [Kaggle Crop Recommendation Dataset](https://www.kaggle.com/datasets/atharvaingle/crop-recommendation-dataset)
* **Verified License:** **Apache License 2.0** (verified on Kaggle).
* **Data Genesis:** Compiled using Indian agricultural agronomic parameters (Soil Nitrogen, Phosphorus, Potassium, Soil pH, Temperature, Relative Humidity, Rainfall) based on ICAR guidelines.
* **Harvestify Note:**
  > "Harvestify" is a popular student GitHub project that mirrored Atharva Ingle's dataset and trained basic classifiers. Harvestify is **not** the author or creator of the dataset; Atharva Ingle's Kaggle release is the primary attributed source.
* **Actual Use in KrishiMitra AI:**
  * Filtered strictly to **12 Maharashtra agro-climatic crops**:
    `banana`, `blackgram`, `chickpea`, `cotton`, `grapes`, `lentil`, `maize`, `mango`, `mungbean`, `orange`, `pigeonpeas`, `pomegranate`.
  * Total samples: 1,200 across 12 classes (100 samples per crop).
* **Trained Model:** Scikit-learn `RandomForestClassifier` (n_estimators=100, max_depth=12, random_state=42).
* **Verified Benchmark Metrics (Held-Out Test Set 20% / 240 samples):**
  * **Test Accuracy:** **99.58%**
  * **Weighted Precision:** **99.60%**
  * **Weighted Recall:** **99.58%**
  * **Weighted F1 Score:** **99.58%**
  * Stored in: `server/ml_engine/reports/crop_recommendation_report.json`
* **Limitation:** The dataset represents clean synthetic clustering. Real field soil tests can exhibit localized micro-nutrient anomalies (salinity, micro-element deficiencies) not captured by standard N-P-K-pH sensors.

---

## 3. Agricultural University Extension Literature (RAG Knowledge Base)

* **Sources & Authors:**
  1. **Mahatma Phule Krishi Vidyapeeth (MPKV, Rahuri)** — Grape and Pomegranate crop protection guidelines, sugarcane fertigation advisories.
  2. **Vasantrao Naik Marathwada Krishi Vidyapeeth (VNMKV, Parbhani)** — Cotton Pink Bollworm management, soybean/tur IPM packages.
  3. **Dr. Balasaheb Sawant Konkan Krishi Vidyapeeth (DBSKKV, Dapoli)** — Konkan coastal horticulture advisories.
  4. **ICAR-National Research Centre for Grapes (ICAR-NRCG, Pune)** — Weather-based pest and disease warning bulletins.
  5. **ICAR-National Research Centre on Pomegranate (ICAR-NRCP, Solapur)** — Bacterial blight (Telya) containment schedule.
* **License & Nature:** Public domain agricultural extension literature released by public universities and ICAR institutes for farming community benefit under open dissemination mandates.
* **Actual Use:** Curated seed knowledge base (`server/ml_engine/rag_knowledge/seed_documents.json`) for retrieval-augmented generation. Queries with retrieval score below 0.65 are strictly refused to prevent unverified pesticide hallucinations.

---

## 4. Meteorological Weather Data

* **Live Provider:** **Open-Meteo API** (Open-Meteo GmbH)
* **Website:** [https://open-meteo.com/](https://open-meteo.com/)
* **Verified License:** **Creative Commons Attribution 4.0 International (CC BY 4.0)** for non-commercial and academic usage; WMO weather code attribution.
* **Actual Use:** Real-time live weather feeds (Temperature, Relative Humidity, Wind Speed, WMO Condition, 7-Day Precipitation Probability) for Maharashtra district coordinates (Nashik, Pune, Kolhapur, Sangli, Solapur, Nagpur, etc.).
* **Honesty Tagging:** 
  * Live Open-Meteo responses are marked: `data_source: "Live (Open-Meteo API)"`, `is_live: true`.
  * Offline or timeout fallback is marked: `data_source: "Demo data (Curated sample / Offline fallback)"`, `is_live: false`.

---

## 5. Mandi Market Prices

* **Data Origin:** Curated sample derived from historical APMC modal price trends across Maharashtra markets (Pune APMC, Nashik APMC, Kolhapur APMC, Sangli APMC, Solapur APMC, Nagpur APMC).
* **Live Agmarknet Status:** Government of India `data.gov.in` Agmarknet API requires registration and API keys which can experience frequent upstream downtime.
* **Honesty Tagging:**
  * To maintain complete academic honesty, all Mandi endpoints and UI components are explicitly labeled:
    `data_source: "Demo data (Maharashtra APMC Curated Sample)"`, `is_live: false`.
  * The system **never** claims static sample prices are a "live feed".

---

## 6. Maharashtra Government Welfare Schemes

* **Sources:**
  1. Department of Agriculture, Govt. of Maharashtra ([https://krishi.maharashtra.gov.in/](https://krishi.maharashtra.gov.in/))
  2. MahaDBT Farmer Portal ([https://mahadbt.maharashtra.gov.in/](https://mahadbt.maharashtra.gov.in/))
  3. Ministry of Agriculture & Farmers Welfare, Govt. of India (PM-KISAN, PMFBY)
* **Actual Use:** Extension information on Namo Shetkari Yojana, PM-KISAN, 1-Rupee Crop Insurance, Magel Tyala Shet Tale, SMAM, and Dr. Babasaheb Ambedkar Krishi Swavalamban Yojana.
