# Machine Learning & AI Pipeline Specification
## Project: KrishiMitra AI (Maharashtra In-Scope Models)

---

## 1. Crop Disease Computer Vision Model (Phase 1)

### 1.1 In-Scope Classes (PlantVillage Filtered)
Out of PlantVillage's 38 classes, KrishiMitra AI strictly retains the **21 classes** pertinent to Maharashtra's dominant staple and horticulture crops:

| Index | Crop | Class Label / Disease Name | Local Name (Marathi / Hindi) |
| :---: | :--- | :--- | :--- |
| **0** | Corn | Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot | मका राखाडी पानावरील ठिपके / मक्का ग्रे लीफ स्पॉट |
| **1** | Corn | Corn_(maize)___Common_rust_ | मका तांबेरा रोग / मक्का रतुआ |
| **2** | Corn | Corn_(maize)___Northern_Leaf_Blight | मका तुरा करपा रोग / मक्का उत्तरी झुलसा |
| **3** | Corn | Corn_(maize)___healthy | मका निरोगी / मक्का स्वस्थ |
| **4** | Grape | Grape___Black_rot | द्राक्ष काळा कुजवा (ब्लॅक रॉट) / अंगूर काला सड़न |
| **5** | Grape | Grape___Esca_(Black_Measles) | द्राक्ष एस्का (काळे डाग) / अंगूर ब्लैक मीसल्स |
| **6** | Grape | Grape___Leaf_blight_(Isariopsis_Leaf_Spot) | द्राक्ष इसारिओप्सिस करपा / अंगूर लीफ ब्लाइट |
| **7** | Grape | Grape___healthy | द्राक्ष निरोगी / अंगूर स्वस्थ |
| **8** | Potato | Potato___Early_blight | बटाटा अगेती करपा (अल्टरनेरिया) / आलू अगेती झुलसा |
| **9** | Potato | Potato___Late_blight | बटाटा पिछेती करपा (फायटोफ्थोरा) / आलू पछेती झुलसा |
| **10** | Potato | Potato___healthy | बटाटा निरोगी / आलू स्वस्थ |
| **11** | Tomato | Tomato___Bacterial_spot | टोमॅटो जिवाणूजन्य ठिपके / टमाटर जीवाणु धब्बा |
| **12** | Tomato | Tomato___Early_blight | टोमॅटो अगेती करपा / टमाटर अगेती झुलसा |
| **13** | Tomato | Tomato___Late_blight | टोमॅटो पिछेती करपा / टमाटर पछेती झुलसा |
| **14** | Tomato | Tomato___Leaf_Mold | टोमॅटो पानावरील बुरशी (लीफ मोल्ड) / टमाटर पर्ण फफूंद |
| **15** | Tomato | Tomato___Septoria_leaf_spot | टोमॅटो सेप्टोरिया ठिपके / टमाटर सेप्टोरिया पर्ण धब्बा |
| **16** | Tomato | Tomato___Spider_mites Two-spotted_spider_mite | टोमॅटो लाल कोळी कीड / टमाटर लाल मकड़ी |
| **17** | Tomato | Tomato___Target_Spot | टोमॅटो टार्गेट स्पॉट / टमाटर टार्गेट स्पॉट |
| **18** | Tomato | Tomato___Tomato_Yellow_Leaf_Curl_Virus | टोमॅटो पिवळा पाने आकसणे विषाणू / टमाटर पीला पत्ती मरोड़ |
| **19** | Tomato | Tomato___Tomato_mosaic_virus | टोमॅटो मोझॅक विषाणू / टमाटर मोज़ेक वायरस |
| **20** | Tomato | Tomato___healthy | टोमॅटो निरोगी / टमाटर स्वस्थ |

---

### 1.2 Dataset Acquisition & Free Verified Sources
* **Source:** PlantVillage Dataset (Free, Public Domain / CC0 / Academic).
* **Direct Download URLs:**
  * Kaggle: `emmarex/plantdisease` or `abdallahalidev/plantvillage-dataset`
  * Hugging Face: `datasets/PlantVillage` (or direct git LFS)
  * Script available in `/server/ml_engine/disease_detector/download_data.py`.

---

### 1.3 Strict No-Data-Leakage Training Strategy
1. **Deduplication Check:** Run perceptual hashing / MD5 hash check across image files to remove duplicate identical captures.
2. **Stratified Splitting Before Augmentation:**
   * **Train Split (70%):** ~12,000 images.
   * **Validation Split (15%):** ~2,500 images.
   * **Untouched Held-Out Test Split (15%):** ~2,500 images.
   * *Rule:* Never augment before splitting; augmentation applied solely on training batches on-the-fly.
3. **Data Augmentation:** Random horizontal/vertical flip, rotation $\pm 20^\circ$, slight color jitter (brightness 0.1, contrast 0.1), zoom.
4. **Model Architecture:**
   * Backbone: **EfficientNet-B0** (or MobileNetV3-Small for ultra-low latency).
   * Transfer learning from ImageNet pre-trained weights.
   * Dropout layer (0.3) + Linear classification head ($1280 \to 21$).
5. **Loss & Optimizer:**
   * Cross-Entropy Loss with label smoothing (0.05).
   * AdamW optimizer ($lr = 1e-3$ for head, $1e-4$ for backbone fine-tuning), Cosine Annealing learning rate schedule.
6. **Confidence Thresholding Guard:**
   * Configurable threshold: `DISEASE_CONFIDENCE_THRESHOLD = 0.90`
   * $\text{If } \max(\text{Softmax}(z)) < 0.90 \implies \text{flag as "uncertain"}$.

---

### 1.4 Real-World Field Robustness & Honest Accuracy Reporting
* **Controlled Lab Test Set (PlantVillage held-out):** Expected test accuracy $> 99.0\%$.
* **Field Test Set (PlantDoc / real smartphone images under natural sunlight):**
  * Realistic expected performance: **72% – 82%** due to background clutter, soil, shadows, and varying lighting.
  * In our system, this drop is **safely mitigated by the 90% confidence threshold**: ambiguous field photos are flagged as uncertain and escalated to agricultural officers rather than risking lethal chemical spray errors.
* **Evaluation Reports Generated:**
  * Classification report (Precision, Recall, F1-Score per class).
  * Confusion matrix heatmap saved as PNG to `/server/ml_engine/reports/disease_confusion_matrix.png`.

---

### 1.5 Phase 2 Dataset Findings (Candidate Crops for Future Expansion)
As instructed by faculty, we researched free open-source datasets for the next 3 priority Maharashtra crops:
1. **Cotton (कापूस):**
   * *Dataset:* "Dataset for Cotton Leaf Disease Detection" / "Cotton Disease Detection" on Kaggle.
   * *License:* MIT License & CC0 Public Domain.
   * *Classes:* Bacterial Blight, Curl Virus, Fusarium Wilt, Healthy.
2. **Sugarcane (ऊस):**
   * *Dataset:* "Sugarcane Leaf Disease Dataset" on Kaggle.
   * *License:* Apache 2.0 / CC0 Public Domain.
   * *Classes:* Red Rot, Rust, Yellow Leaf Disease, Healthy.
3. **Pomegranate (डाळिंब):**
   * *Dataset:* "Pomegranate Plant Disease Dataset" (Kaggle & Mendeley Data).
   * *License:* Creative Commons Attribution 4.0 (CC BY 4.0).
   * *Classes:* Bacterial Blight (Telya), Anthracnose, Healthy.
* *Policy:* Phase 2 models will remain staged and will NOT be activated until Phase 1 models are certified in production.

---

## 2. Crop Recommendation ML Model (Maharashtra Filtered)

### 2.1 Dataset Filtering
* **Original Kaggle Dataset:** 2,200 rows across 22 crops.
* **Maharashtra Filtered Dataset:** Exactly 12 crops (1,200 samples):
  `maize, cotton, banana, grapes, pomegranate, mango, orange, chickpea, pigeonpeas, mungbean, blackgram, lentil`.
* **Features:** N, P, K, Temperature (°C), Humidity (%), pH, Rainfall (mm).

### 2.2 Model Benchmarking & Selection
We train and benchmark 3 algorithms via 5-fold Stratified Cross-Validation:
1. **Random Forest Classifier (100 trees, max_depth=12):** Expected Accuracy $\approx 99.2\%$.
2. **XGBoost Classifier (n_estimators=100, learning_rate=0.1):** Expected Accuracy $\approx 98.8\%$.
3. **Decision Tree Classifier (max_depth=10):** Expected Accuracy $\approx 95.1\%$.
* **Production Selection:** Random Forest model serialized via `joblib` to `/server/ml_engine/crop_recommender/crop_model.joblib`.

---

## 3. RAG Knowledge Base Architecture
* **Target Crops:** Tomato, Potato, Grape, Maize, Cotton, Banana, Sugarcane, Pomegranate.
* **Authoritative Knowledge Sources:**
  1. *MPKV Rahuri (Mahatma Phule Krishi Vidyapeeth) Package of Practices 2024.*
  2. *ICAR-National Research Centre for Grapes (NRCG), Pune.*
  3. *Maharashtra Department of Agriculture (Krishi Vibhag) Crop Advisories.*
  4. *Project on Climate Resilient Agriculture (PoCRA) Farmer Handbooks.*
* **Ingestion Pipeline:**
  * Texts chunked into 300-word segments with 50-word overlap.
  * Stored in ChromaDB vector collection.
  * Strict attribution: every generated response must output the exact document title and section.
  * Strict refusal: questions with retrieval similarity $< 0.65$ trigger a polite refusal with expert consultation advice.
