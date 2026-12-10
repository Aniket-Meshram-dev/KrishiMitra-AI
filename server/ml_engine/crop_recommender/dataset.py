import csv
import os
from typing import Tuple, List, Dict, Any
import numpy as np

# Complete 30-Crop Scope (22 Kaggle CSV crops + 8 Essential Maharashtra ICAR/MPKV crops)
SUPPORTED_CROPS = [
    # Major Maharashtra Staples & Cash Crops
    "wheat",
    "soybean",
    "sugarcane",
    "onion",
    "tomato",
    "jowar",
    "bajra",
    "groundnut",
    "cotton",
    "maize",
    "rice",
    # Pulses
    "chickpea",
    "pigeonpeas",
    "mungbean",
    "blackgram",
    "lentil",
    "mothbeans",
    "kidneybeans",
    # Horticulture & Fruits
    "grapes",
    "banana",
    "pomegranate",
    "mango",
    "orange",
    "watermelon",
    "muskmelon",
    "papaya",
    "apple",
    "coconut",
    # Other Industrial / Commercial
    "jute",
    "coffee",
]

# Backward-compatible alias
MAHARASHTRA_CROPS = SUPPORTED_CROPS

# Verified ICAR / MPKV Rahuri agronomic profiles for 8 Maharashtra crops not in raw CSV
# Format: (N_range, P_range, K_range, temp_C, humidity_%, ph, seasonal_rain_mm)
MAHARASHTRA_EXTRA_PROFILES: Dict[str, Tuple[Tuple[float, float], ...]] = {
    "wheat": ((70, 120), (35, 65), (25, 55), (14, 24), (40, 65), (6.0, 7.8), (45, 95)),
    "soybean": ((20, 45), (50, 80), (30, 55), (22, 31), (60, 85), (6.0, 7.5), (90, 165)),
    "sugarcane": ((100, 140), (50, 85), (75, 130), (24, 35), (65, 88), (6.2, 7.8), (140, 240)),
    "onion": ((65, 110), (40, 70), (50, 90), (18, 29), (50, 75), (6.0, 7.5), (45, 90)),
    "tomato": ((75, 120), (45, 80), (45, 85), (20, 30), (55, 78), (6.0, 7.2), (55, 110)),
    "jowar": ((40, 80), (25, 50), (25, 50), (25, 34), (40, 65), (6.2, 8.2), (35, 80)),
    "bajra": ((30, 65), (20, 45), (20, 45), (26, 36), (32, 58), (6.5, 8.5), (22, 60)),
    "groundnut": ((15, 40), (45, 75), (35, 65), (24, 33), (50, 75), (6.0, 7.2), (65, 130)),
}

CROP_METADATA: Dict[str, Dict[str, Any]] = {
    "wheat": {
        "displayName": "Wheat",
        "names": {"mr": "गहू", "hi": "गेहूं", "en": "Wheat"},
        "season": {"mr": "रब्बी", "hi": "रबी", "en": "Rabi"},
        "soil": {"mr": "मध्यम ते भारी काळी कसदार जमीन", "hi": "मध्यम से भारी दोमट या काली मिट्टी", "en": "Well-drained medium to heavy black / loamy soil"},
        "duration": {"mr": "११०-१२५ दिवस", "hi": "110-125 दिन", "en": "110-125 days"},
        "major_districts": {"mr": "नाशिक, पुणे, अहिल्यानगर, नागपूर, अमरावती", "hi": "नासिक, पुणे, अहिल्यानगर, नागपुर, अमरावती", "en": "Nashik, Pune, Ahilyanagar, Nagpur, Amravati"},
    },
    "soybean": {
        "displayName": "Soybean",
        "names": {"mr": "सोयाबीन", "hi": "सोयाबीन", "en": "Soybean"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "उत्तम निचऱ्याची मध्यम काळी जमीन", "hi": "अच्छी जल निकासी वाली मध्यम काली मिट्टी", "en": "Well-drained medium black loamy soil"},
        "duration": {"mr": "९०-१०५ दिवस", "hi": "90-105 दिन", "en": "90-105 days"},
        "major_districts": {"mr": "लातूर, अमरावती, बुलढाणा, यवतमाळ, सांगली", "hi": "लातूर, अमरावती, बुलढाणा, यवतमाल, सांगली", "en": "Latur, Amravati, Buldhana, Yavatmal, Sangli"},
    },
    "sugarcane": {
        "displayName": "Sugarcane",
        "names": {"mr": "ऊस", "hi": "गन्ना", "en": "Sugarcane"},
        "season": {"mr": "बारमाही / आडसाली", "hi": "वार्षिक", "en": "Annual / Adsali"},
        "soil": {"mr": "खोल काळी व उत्तम निचऱ्याची कसदार जमीन", "hi": "गहरी उपजाऊ दोमट या काली मिट्टी", "en": "Deep fertile loamy or heavy black soil"},
        "duration": {"mr": "१२-१८ महिने", "hi": "12-18 महीने", "en": "12-18 months"},
        "major_districts": {"mr": "कोल्हापूर, सांगली, सातारा, सोलापूर, पुणे", "hi": "कोल्हापुर, सांगली, सतारा, सोलापुर, पुणे", "en": "Kolhapur, Sangli, Satara, Solapur, Pune"},
    },
    "onion": {
        "displayName": "Onion",
        "names": {"mr": "कांदा", "hi": "प्याज", "en": "Onion"},
        "season": {"mr": "रब्बी / रांगडा / खरीप", "hi": "रबी / खरीफ", "en": "Rabi / Kharif"},
        "soil": {"mr": "भुसभुशीत, सेंद्रिय युक्त मध्यम जमीन", "hi": "भुरभुरी दोमट और जैविक युक्त मिट्टी", "en": "Friable sandy loam to medium black soil"},
        "duration": {"mr": "१००-१२० दिवस", "hi": "100-120 दिन", "en": "100-120 days"},
        "major_districts": {"mr": "नाशिक, पुणे, अहिल्यानगर, सोलापूर, धुळे", "hi": "नासिक, पुणे, अहिल्यानगर, सोलापुर, धुले", "en": "Nashik, Pune, Ahilyanagar, Solapur, Dhule"},
    },
    "tomato": {
        "displayName": "Tomato",
        "names": {"mr": "टोमॅटो", "hi": "टमाटर", "en": "Tomato"},
        "season": {"mr": "खरीप / रब्बी / उन्हाळी", "hi": "खरीफ / रबी / जायद", "en": "All Seasons"},
        "soil": {"mr": "उत्तम निचऱ्याची गाळाची किंवा मध्यम काळी जमीन", "hi": "अच्छी जल निकासी वाली दोमट मिट्टी", "en": "Well-drained rich sandy loam soil"},
        "duration": {"mr": "११०-१३० दिवस", "hi": "110-130 दिन", "en": "110-130 days"},
        "major_districts": {"mr": "नाशिक, पुणे, सातारा, सांगली, अहिल्यानगर", "hi": "नासिक, पुणे, सतारा, सांगली, अहिल्यानगर", "en": "Nashik, Pune, Satara, Sangli, Ahilyanagar"},
    },
    "jowar": {
        "displayName": "Jowar (Sorghum)",
        "names": {"mr": "ज्वारी", "hi": "ज्वार", "en": "Jowar (Sorghum)"},
        "season": {"mr": "रब्बी / खरीप", "hi": "रबी / खरीफ", "en": "Rabi / Kharif"},
        "soil": {"mr": "ओलावा धरून ठेवणारी मध्यम ते भारी काळी जमीन", "hi": "नमी धारण करने वाली मध्यम काली मिट्टी", "en": "Moisture-retentive medium to deep black soil"},
        "duration": {"mr": "१०५-१२० दिवस", "hi": "105-120 दिन", "en": "105-120 days"},
        "major_districts": {"mr": "सोलापूर, बीड, धाराशिव, अहिल्यानगर, पुणे", "hi": "सोलापुर, बीड, धाराशिव, अहिल्यानगर, पुणे", "en": "Solapur, Beed, Dharashiv, Ahilyanagar, Pune"},
    },
    "bajra": {
        "displayName": "Bajra (Pearl Millet)",
        "names": {"mr": "बाजरी", "hi": "बाजरा", "en": "Bajra (Pearl Millet)"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "हलकी ते मध्यम मुरमाड जमीन", "hi": "हल्की रेतीली दोमट मिट्टी", "en": "Light sandy loam to shallow black soil"},
        "duration": {"mr": "७५-९० दिवस", "hi": "75-90 दिन", "en": "75-90 days"},
        "major_districts": {"mr": "नाशिक, धुळे, अहिल्यानगर, बीड, जळगाव", "hi": "नासिक, धुले, अहिल्यानगर, बीड, जलगांव", "en": "Nashik, Dhule, Ahilyanagar, Beed, Jalgaon"},
    },
    "groundnut": {
        "displayName": "Groundnut",
        "names": {"mr": "भुईमूग", "hi": "मूंगफली", "en": "Groundnut"},
        "season": {"mr": "खरीप / उन्हाळी", "hi": "खरीफ / जायद", "en": "Kharif / Summer"},
        "soil": {"mr": "भुसभुशीत वालुकामय गाळाची जमीन", "hi": "भुरभुरी रेतीली दोमट मिट्टी", "en": "Loose sandy loam / well-drained soil"},
        "duration": {"mr": "१००-१२० दिवस", "hi": "100-120 दिन", "en": "100-120 days"},
        "major_districts": {"mr": "कोल्हापूर, सांगली, सातारा, धुळे, जळगाव", "hi": "कोल्हापुर, सांगली, सतारा, धुले, जलगांव", "en": "Kolhapur, Sangli, Satara, Dhule, Jalgaon"},
    },
    "maize": {
        "displayName": "Maize",
        "names": {"mr": "मका", "hi": "मक्का", "en": "Maize"},
        "season": {"mr": "खरीप / रब्बी", "hi": "खरीफ / रबी", "en": "Kharif / Rabi"},
        "soil": {"mr": "पाण्याचा उत्तम निचरा होणारी मध्यम किंवा काळी जमीन", "hi": "अच्छी जल निकासी वाली दोमट या काली मिट्टी", "en": "Well-drained loamy or black soil"},
        "duration": {"mr": "९०-११० दिवस", "hi": "90-110 दिन", "en": "90-110 days"},
        "major_districts": {"mr": "कोल्हापूर, सांगली, नाशिक, छत्रपती संभाजीनगर, जळगाव", "hi": "कोल्हापुर, सांगली, नासिक, संभाजीनगर, जलगांव", "en": "Kolhapur, Sangli, Nashik, Chhatrapati Sambhajinagar, Jalgaon"},
    },
    "cotton": {
        "displayName": "Cotton",
        "names": {"mr": "कापूस", "hi": "कपास", "en": "Cotton"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "भारी काळी रेगुर जमीन", "hi": "गहरी काली रेगुर मिट्टी", "en": "Deep black cotton soil"},
        "duration": {"mr": "१५०-१८० दिवस", "hi": "150-180 दिन", "en": "150-180 days"},
        "major_districts": {"mr": "जळगाव, यवतमाळ, नांदेड, छत्रपती संभाजीनगर, अमरावती", "hi": "जलगांव, यवतमाल, नांदेड़, संभाजीनगर, अमरावती", "en": "Jalgaon, Yavatmal, Nanded, Chhatrapati Sambhajinagar, Amravati"},
    },
    "rice": {
        "displayName": "Rice (Paddy)",
        "names": {"mr": "भात (तांदूळ)", "hi": "धान (चावल)", "en": "Rice (Paddy)"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "पाणी धरून ठेवणारी चिकणमाती जमीन", "hi": "चिकनी दोमट जल-धारक मिट्टी", "en": "Clayey loam moisture-retentive soil"},
        "duration": {"mr": "११५-१३५ दिवस", "hi": "115-135 दिन", "en": "115-135 days"},
        "major_districts": {"mr": "कोकण (रायगड, रत्नागिरी, सिंधुदुर्ग), गोंदिया, भंडारा, कोल्हापूर", "hi": "कोंकण, गोंदिया, भंडारा, कोल्हापुर", "en": "Raigad, Ratnagiri, Gondia, Bhandara, Kolhapur"},
    },
    "banana": {
        "displayName": "Banana",
        "names": {"mr": "केळी", "hi": "केला", "en": "Banana"},
        "season": {"mr": "बारमाही", "hi": "वार्षिक", "en": "Annual"},
        "soil": {"mr": "पाण्याचा उत्तम निचरा होणारी कसदार गाळाची जमीन", "hi": "अच्छी जल निकासी वाली उपजाऊ दोमट मिट्टी", "en": "Deep rich loamy soil with good drainage"},
        "duration": {"mr": "११-१२ महिने", "hi": "11-12 महीने", "en": "11-12 months"},
        "major_districts": {"mr": "जळगाव, सोलापूर, पुणे, नांदेड", "hi": "जलगांव, सोलापुर, पुणे, नांदेड़", "en": "Jalgaon, Solapur, Pune, Nanded"},
    },
    "grapes": {
        "displayName": "Grapes",
        "names": {"mr": "द्राक्ष", "hi": "अंगूर", "en": "Grapes"},
        "season": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "soil": {"mr": "उत्तम निचऱ्याची हलकी ते मध्यम काळी जमीन", "hi": "अच्छी जल निकासी वाली रेतीली दोमट या मध्यम काली मिट्टी", "en": "Well-drained sandy loam or medium black soil"},
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {"mr": "नाशिक, सांगली, सोलापूर, पुणे", "hi": "नासिक, सांगली, सोलापुर, पुणे", "en": "Nashik, Sangli, Solapur, Pune"},
    },
    "pomegranate": {
        "displayName": "Pomegranate",
        "names": {"mr": "डाळिंब", "hi": "अनार", "en": "Pomegranate"},
        "season": {"mr": "मृग / हस्त / आंबे बहार", "hi": "बहार प्रबंधन", "en": "Bahar management"},
        "soil": {"mr": "पाण्याचा निचरा होणारी हलकी ते मध्यम जमीन", "hi": "हल्की से मध्यम अच्छी जल निकासी वाली मिट्टी", "en": "Light to medium well-drained soil"},
        "duration": {"mr": "बहार नियोजन", "hi": "बहार प्रबंधन", "en": "Bahar management"},
        "major_districts": {"mr": "सोलापूर, नाशिक, सांगली, अहिल्यानगर", "hi": "सोलापुर, नासिक, सांगली, अहिल्यानगर", "en": "Solapur, Nashik, Sangli, Ahilyanagar"},
    },
    "mango": {
        "displayName": "Mango",
        "names": {"mr": "आंबा", "hi": "आम", "en": "Mango"},
        "season": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "soil": {"mr": "कोकणातील जांभा जमीन किंवा उत्तम मध्यम काळी जमीन", "hi": "कोंकण की लैटेराइट या मध्यम काली मिट्टी", "en": "Laterite soil or medium black soil"},
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {"mr": "रत्नागिरी, सिंधुदुर्ग, रायगड, मराठवाडा", "hi": "रत्नागिरी, सिंधुदुर्ग, रायगढ़, मराठवाड़ा", "en": "Ratnagiri, Sindhudurg, Raigad, Marathwada"},
    },
    "orange": {
        "displayName": "Orange",
        "names": {"mr": "संत्रा", "hi": "संतरा", "en": "Orange"},
        "season": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "soil": {"mr": "मध्यम ते भारी उत्तम निचऱ्याची जमीन", "hi": "मध्यम से गहरी अच्छी जल निकासी वाली दोमट मिट्टी", "en": "Medium to deep well-drained loamy soil"},
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {"mr": "नागपूर, अमरावती, वर्धा", "hi": "नागपुर, अमरावती, वर्धा", "en": "Nagpur, Amravati, Wardha"},
    },
    "chickpea": {
        "displayName": "Chickpea",
        "names": {"mr": "हरभरा", "hi": "चना", "en": "Chickpea"},
        "season": {"mr": "रब्बी", "hi": "रबी", "en": "Rabi"},
        "soil": {"mr": "ओलावा टिकवून ठेवणारी मध्यम ते भारी काळी जमीन", "hi": "नमी धारण करने वाली मध्यम से भारी काली मिट्टी", "en": "Moisture-retentive black cotton soil"},
        "duration": {"mr": "९०-१०५ दिवस", "hi": "90-105 दिन", "en": "90-105 days"},
        "major_districts": {"mr": "अहिल्यानगर, सोलापूर, मराठवाडा, विदर्भ", "hi": "अहिल्यानगर, सोलापुर, मराठवाड़ा, विदर्भ", "en": "Ahilyanagar, Solapur, Marathwada, Vidarbha"},
    },
    "pigeonpeas": {
        "displayName": "Pigeonpea (Tur)",
        "names": {"mr": "तूर", "hi": "अरहर (तूर)", "en": "Pigeonpea (Tur)"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "पाण्याचा उत्तम निचरा होणारी मध्यम ते भारी जमीन", "hi": "गहरी, अच्छी जल निकासी वाली दोमट मिट्टी", "en": "Deep, well-drained loamy soil"},
        "duration": {"mr": "१४०-१८० दिवस", "hi": "140-180 दिन", "en": "140-180 days"},
        "major_districts": {"mr": "लातूर, धाराशिव, नांदेड, अकोला, अमरावती", "hi": "लातूर, धाराशिव, नांदेड़, अकोला, अमरावती", "en": "Latur, Dharashiv, Nanded, Akola, Amravati"},
    },
    "mungbean": {
        "displayName": "Mungbean (Moong)",
        "names": {"mr": "मूग", "hi": "मूंग", "en": "Mungbean (Moong)"},
        "season": {"mr": "खरीप / उन्हाळी", "hi": "खरीफ / जायद", "en": "Kharif / Summer"},
        "soil": {"mr": "हलकी ते मध्यम पाण्याचा उत्तम निचरा होणारी जमीन", "hi": "हल्की से मध्यम अच्छी जल निकासी वाली दोमट मिट्टी", "en": "Loamy to sandy loam soil with good drainage"},
        "duration": {"mr": "६०-७० दिवस", "hi": "60-70 दिन", "en": "60-70 days"},
        "major_districts": {"mr": "जालना, परभणी, बीड, अहिल्यानगर", "hi": "जालना, परभणी, बीड, अहिल्यानगर", "en": "Jalna, Parbhani, Beed, Ahilyanagar"},
    },
    "blackgram": {
        "displayName": "Blackgram (Urad)",
        "names": {"mr": "उडीद", "hi": "उड़द", "en": "Blackgram (Urad)"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "मध्यम काळी किंवा कसदार जमीन", "hi": "मध्यम काली या दोमट मिट्टी", "en": "Medium black or loamy soil"},
        "duration": {"mr": "७०-८० दिवस", "hi": "70-80 दिन", "en": "70-80 days"},
        "major_districts": {"mr": "नांदेड, लातूर, यवतमाळ, वर्धा", "hi": "नांदेड़, लातूर, यवतमाल, वर्धा", "en": "Nanded, Latur, Yavatmal, Wardha"},
    },
    "lentil": {
        "displayName": "Lentil (Masoor)",
        "names": {"mr": "मसूर", "hi": "मसूर", "en": "Lentil (Masoor)"},
        "season": {"mr": "रब्बी", "hi": "रबी", "en": "Rabi"},
        "soil": {"mr": "मध्यम ते भारी चिकणमाती जमीन", "hi": "मध्यम से भारी दोमट मिट्टी", "en": "Clayey or heavy loamy soils"},
        "duration": {"mr": "१००-११० दिवस", "hi": "100-110 दिन", "en": "100-110 days"},
        "major_districts": {"mr": "विदर्भ, मराठवाडा, पश्चिम महाराष्ट्र", "hi": "विदर्भ, मराठवाड़ा, पश्चिम महाराष्ट्र", "en": "Vidarbha, Marathwada, Western Maharashtra"},
    },
    "mothbeans": {
        "displayName": "Moth Bean (Matki)",
        "names": {"mr": "मटकी", "hi": "मोठ", "en": "Moth Bean (Matki)"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "हलकी वालुकामय जमीन", "hi": "हल्की रेतीली मिट्टी", "en": "Light sandy loam soil"},
        "duration": {"mr": "७०-८५ दिवस", "hi": "70-85 दिन", "en": "70-85 days"},
        "major_districts": {"mr": "सोलापूर, अहिल्यानगर, बीड, धुळे", "hi": "सोलापुर, अहिल्यानगर, बीड, धुले", "en": "Solapur, Ahilyanagar, Beed, Dhule"},
    },
    "kidneybeans": {
        "displayName": "Kidney Bean (Rajma)",
        "names": {"mr": "घेवडा / राजमा", "hi": "राजमा", "en": "Kidney Bean (Rajma)"},
        "season": {"mr": "खरीप / रब्बी", "hi": "रबी / खरीफ", "en": "Rabi / Kharif"},
        "soil": {"mr": "उत्तम निचऱ्याची सुपीक दोमट जमीन", "hi": "अच्छी जल निकासी वाली दोमट मिट्टी", "en": "Well-drained fertile loamy soil"},
        "duration": {"mr": "९०-११० दिवस", "hi": "90-110 दिन", "en": "90-110 days"},
        "major_districts": {"mr": "पुणे, सातारा, कोल्हापूर, नाशिक", "hi": "पुणे, सतारा, कोल्हापुर, नासिक", "en": "Pune, Satara, Kolhapur, Nashik"},
    },
    "watermelon": {
        "displayName": "Watermelon",
        "names": {"mr": "कलिंगड", "hi": "तरबूज", "en": "Watermelon"},
        "season": {"mr": "उन्हाळी", "hi": "गर्मी (जायद)", "en": "Summer"},
        "soil": {"mr": "वालुकामय गाळाची जमीन", "hi": "रेतीली दोमट मिट्टी", "en": "Sandy loam alluvial soil"},
        "duration": {"mr": "८०-९५ दिवस", "hi": "80-95 दिन", "en": "80-95 days"},
        "major_districts": {"mr": "सोलापूर, सांगली, पुणे, पालघर", "hi": "सोलापुर, सांगली, पुणे, पालघर", "en": "Solapur, Sangli, Pune, Palghar"},
    },
    "muskmelon": {
        "displayName": "Muskmelon",
        "names": {"mr": "खरबूज", "hi": "खरबूजा", "en": "Muskmelon"},
        "season": {"mr": "उन्हाळी", "hi": "गर्मी (जायद)", "en": "Summer"},
        "soil": {"mr": "भुसभुशीत वालुकामय जमीन", "hi": "भुरभुरी दोमट मिट्टी", "en": "Well-drained sandy loam"},
        "duration": {"mr": "७५-९० दिवस", "hi": "75-90 दिन", "en": "75-90 days"},
        "major_districts": {"mr": "अहिल्यानगर, सोलापूर, नाशिक, जळगाव", "hi": "अहिल्यानगर, सोलापुर, नासिक, जलगांव", "en": "Ahilyanagar, Solapur, Nashik, Jalgaon"},
    },
    "papaya": {
        "displayName": "Papaya",
        "names": {"mr": "पपई", "hi": "पपीता", "en": "Papaya"},
        "season": {"mr": "बारमाही", "hi": "वार्षिक", "en": "Annual"},
        "soil": {"mr": "उत्तम निचऱ्याची मध्यम काळी जमीन", "hi": "अच्छी जल निकासी वाली दोमट मिट्टी", "en": "Well-drained fertile loamy soil"},
        "duration": {"mr": "९-१२ महिने", "hi": "9-12 महीने", "en": "9-12 months"},
        "major_districts": {"mr": "नंदुरबार, धुळे, जळगाव, पुणे", "hi": "नंदुरबार, धुले, जलगांव, पुणे", "en": "Nandurbar, Dhule, Jalgaon, Pune"},
    },
    "apple": {
        "displayName": "Apple",
        "names": {"mr": "सफरचंद", "hi": "सेब", "en": "Apple"},
        "season": {"mr": "थंड हवामान (पर्वतीय)", "hi": "शीतोष्ण", "en": "Temperate"},
        "soil": {"mr": "सेंद्रिय युक्त दोमट जमीन", "hi": "जैविक दोमट मिट्टी", "en": "Well-drained loamy soil"},
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {"mr": "थंड प्रदेश (हिमालयीन पट्टा)", "hi": "शीत जलवायु क्षेत्र", "en": "Temperate high-altitude regions"},
    },
    "coconut": {
        "displayName": "Coconut",
        "names": {"mr": "नारळ", "hi": "नारियल", "en": "Coconut"},
        "season": {"mr": "बारमाही (किनारपट्टी)", "hi": "तटीय", "en": "Coastal Perennial"},
        "soil": {"mr": "किनारपट्टीची वालुकामय किंवा जांभा जमीन", "hi": "तटीय रेतीली या लैटेराइट मिट्टी", "en": "Coastal sandy loam or laterite soil"},
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {"mr": "सिंधुदुर्ग, रत्नागिरी, रायगड, पालघर", "hi": "सिंधुदुर्ग, रत्नागिरी, रायगढ़, पालघर", "en": "Sindhudurg, Ratnagiri, Raigad, Palghar"},
    },
    "jute": {
        "displayName": "Jute",
        "names": {"mr": "ताग / ज्यूट", "hi": "जूट (पटसन)", "en": "Jute"},
        "season": {"mr": "खरीप", "hi": "खरीफ", "en": "Kharif"},
        "soil": {"mr": "गाळाची सुपीक जमीन", "hi": "जलोढ़ दोमट मिट्टी", "en": "Alluvial loamy soil"},
        "duration": {"mr": "१२०-१४० दिवस", "hi": "120-140 दिन", "en": "120-140 days"},
        "major_districts": {"mr": "पूर्व विदर्भ व आर्द्र क्षेत्र", "hi": "आर्द्र और नदी डेल्टा क्षेत्र", "en": "Humid alluvial belts"},
    },
    "coffee": {
        "displayName": "Coffee",
        "names": {"mr": "कॉफी", "hi": "कॉफी", "en": "Coffee"},
        "season": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "soil": {"mr": "उताराची सेंद्रिय जांभा जमीन", "hi": "पहाड़ी लैटेराइट मिट्टी", "en": "Well-drained forest loamy soil"},
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {"mr": "सह्याद्री घाट व दक्षिण भारत", "hi": "पश्चिमी घाट क्षेत्र", "en": "Western Ghats high-rainfall hills"},
    },
}


def load_filtered_maharashtra_dataset(csv_path: str = None) -> Tuple[np.ndarray, np.ndarray, List[str]]:
    """
    Loads all 22 crops from crop_recommendation_raw.csv AND augments with the 8 missing
    Maharashtra staple/cash crops calibrated to verified ICAR / MPKV Rahuri ranges (100 samples each).
    """
    if csv_path is None:
        base_dir = os.path.dirname(__file__)
        csv_path = os.path.join(base_dir, "crop_recommendation_raw.csv")

    features: List[List[float]] = []
    labels: List[str] = []

    with open(csv_path, mode="r", encoding="utf-8") as f:
        reader = csv.reader(f)
        _ = next(reader)
        for row in reader:
            if not row or len(row) < 8:
                continue
            crop_label = row[7].strip().lower()
            if crop_label in SUPPORTED_CROPS:
                features.append([float(x) for x in row[:7]])
                labels.append(crop_label)

    # Deterministic ICAR/MPKV-calibrated samples for the 8 missing Maharashtra crops
    rng = np.random.default_rng(42)
    for crop_name, ranges in MAHARASHTRA_EXTRA_PROFILES.items():
        for _ in range(100):
            sample = [float(rng.uniform(low, high)) for (low, high) in ranges]
            features.append(sample)
            labels.append(crop_name)

    X = np.array(features, dtype=np.float32)
    y = np.array(labels)
    return X, y, sorted(list(set(labels)))
