"""
Verified Maharashtra NARP Agro-Climatic Zones, Dominant Soil Types,
and District Crop Suitability Registry for all 36 Districts of Maharashtra.

References: MPKV Rahuri, PDKV Akola, VNMKV Parbhani, Dr. BSKKV Dapoli NARP zones.
"""

from typing import Dict, List

AGRO_ZONES: Dict[str, Dict[str, str]] = {
    "south_konkan": {
        "en": "South Konkan Coastal Very High Rainfall Zone (Dr. BSKKV Dapoli)",
        "mr": "दक्षिण कोकण अतिवृष्टी किनारपट्टी विभाग (डॉ. बा. सा. को. कृ. वि. दापोली)",
        "hi": "दक्षिण कोंकण तटीय भारी वर्षा क्षेत्र (BSKKV दापोली)",
    },
    "north_konkan": {
        "en": "North Konkan Coastal High Rainfall Zone (Dr. BSKKV Dapoli)",
        "mr": "उत्तर कोकण किनारपट्टी अतिवृष्टी विभाग (डॉ. बा. सा. को. कृ. वि. दापोली)",
        "hi": "उत्तर कोंकण तटीय उच्च वर्षा क्षेत्र (BSKKV दापोली)",
    },
    "western_ghat": {
        "en": "Western Maharashtra Sub-Montane / Ghat Zone (MPKV Rahuri)",
        "mr": "पश्चिम महाराष्ट्र घाट व उप-पर्वतीय विभाग (म. फु. कृ. वि. राहुरी)",
        "hi": "पश्चिम महाराष्ट्र उप-पर्वतीय / घाट क्षेत्र (MPKV राहुरी)",
    },
    "western_plain": {
        "en": "Western Maharashtra Plain / Transition Zone (MPKV Rahuri)",
        "mr": "पश्चिम महाराष्ट्र मैदानी व संक्रमण विभाग (म. फु. कृ. वि. राहुरी)",
        "hi": "पश्चिम महाराष्ट्र मैदानी क्षेत्र (MPKV राहुरी)",
    },
    "scarcity_zone": {
        "en": "Maharashtra Scarcity / Rain-Shadow Zone (MPKV Solapur)",
        "mr": "अवर्षणप्रवण / पर्जन्यछायेचा विभाग (म. फु. कृ. वि. सोलापूर)",
        "hi": "कम वर्षा / वृष्टि-छाया क्षेत्र (MPKV सोलापुर)",
    },
    "khandesh_tapi": {
        "en": "Khandesh / Tapi Basin Assured & Transition Zone (MPKV Jalgaon)",
        "mr": "खानदेश / तापी खोरे निश्चित पाऊस विभाग (जळगाव)",
        "hi": "खानदेश / तापी बेसिन क्षेत्र (जलगांव)",
    },
    "marathwada_assured": {
        "en": "Central Maharashtra Plateau / Marathwada Assured Zone (VNMKV Parbhani)",
        "mr": "मराठवाडा निश्चित पावसाचा पठारी विभाग (व. ना. म. कृ. वि. परभणी)",
        "hi": "मराठवाड़ा निश्चित वर्षा पठारी क्षेत्र (VNMKV परभणी)",
    },
    "central_vidarbha": {
        "en": "Central Vidarbha Plateau & Citrus Belt (Dr. PDKV Akola)",
        "mr": "मध्य विदर्भ पठार व संत्रा पट्टा विभाग (डॉ. पं. दे. कृ. वि. अकोला)",
        "hi": "मध्य विदर्भ पठार व संतरा पट्टी क्षेत्र (Dr. PDKV अकोला)",
    },
    "eastern_vidarbha": {
        "en": "Eastern Vidarbha High Rainfall Paddy Zone (Dr. PDKV Sindewahi)",
        "mr": "पूर्व विदर्भ अधिक पाऊस भात व कापूस विभाग (डॉ. पं. दे. कृ. वि.)",
        "hi": "पूर्वी विदर्भ उच्च वर्षा धान क्षेत्र (Dr. PDKV)",
    },
}

SOIL_TYPES: Dict[str, Dict[str, str]] = {
    "lateritic_coastal": {
        "en": "Reddish-Brown Lateritic Soil (Jambha) & Coastal Alluvial",
        "mr": "जांभा लाल-तपकिरी व किनारपट्टी गाळाची जमीन",
        "hi": "लाल लैटेराइट (जांभा) व तटीय जलोढ़ मिट्टी",
    },
    "submontane_alluvial": {
        "en": "Sub-montane Loamy to Deep Fertile Black River-Basin Soil",
        "mr": "सुपीक गाळाची व मध्यम ते भारी काळी जमीन",
        "hi": "उपजाऊ दोमट व गहरी काली नदी-घाटी मिट्टी",
    },
    "basalt_medium_black": {
        "en": "Basaltic Medium Black Loamy Soil (Well-Drained)",
        "mr": "बॅसॉल्ट खडकापासून तयार मध्यम काळी व उत्तम निचऱ्याची जमीन",
        "hi": "अच्छी जल निकासी वाली मध्यम काली दोमट मिट्टी",
    },
    "shallow_medium_black": {
        "en": "Shallow to Medium Coarse Calcareous Black Soil",
        "mr": "हलकी ते मध्यम मुरमाड व चुनखडीयुक्त काळी जमीन",
        "hi": "हल्की से मध्यम मुरम व चूना-युक्त काली मिट्टी",
    },
    "tapi_deep_alluvial": {
        "en": "Deep Fertile Tapi Alluvial & Regur Black Soil",
        "mr": "खोल सुपीक तापी गाळाची व भारी काळी रेगुर जमीन",
        "hi": "गहरी उपजाऊ तापी जलोढ़ व रेगुर काली मिट्टी",
    },
    "marathwada_black": {
        "en": "Medium to Heavy Basalt Black Soil (Vertisol)",
        "mr": "मध्यम ते भारी काळी कसदार जमीन (व्हर्टिसॉल)",
        "hi": "मध्यम से भारी काली कपास मिट्टी (वर्टिसोल)",
    },
    "vidarbha_black_loam": {
        "en": "Deep Black Cotton Regur & Well-Drained Citrus Loam",
        "mr": "खोल काळी रेगुर व संत्र्यासाठी उत्तम निचऱ्याची भारी दोमट जमीन",
        "hi": "गहरी काली रेगुर व संतरा के लिए उत्तम जल निकासी वाली दोमट मिट्टी",
    },
    "eastern_clay_loam": {
        "en": "Mixed Clay Loam to Yellow-Brown Moisture-Retentive Paddy Soil",
        "mr": "मिश्र चिकणमाती ते पिवळसर-तपकिरी पाणी धरून ठेवणारी जमीन",
        "hi": "चिकनी दोमट से पीली-भूरी जल-धारक धान मिट्टी",
    },
}

# Complete 36-District Registry mapping canonical district key -> agronomic suitability
DISTRICT_AGRO_REGISTRY: Dict[str, Dict] = {
    "amravati": {
        "zone": "central_vidarbha",
        "soil": "vidarbha_black_loam",
        "primary_crops": ["orange", "cotton", "soybean", "pigeonpeas", "chickpea", "wheat", "mosambi"],
        "secondary_crops": ["chilli", "turmeric", "jowar", "mungbean", "lemon", "onion"],
    },
    "nagpur": {
        "zone": "central_vidarbha",
        "soil": "vidarbha_black_loam",
        "primary_crops": ["orange", "cotton", "soybean", "pigeonpeas", "wheat", "chilli"],
        "secondary_crops": ["chickpea", "rice", "mosambi", "lemon", "tomato", "onion"],
    },
    "wardha": {
        "zone": "central_vidarbha",
        "soil": "vidarbha_black_loam",
        "primary_crops": ["orange", "cotton", "soybean", "pigeonpeas", "wheat", "chickpea"],
        "secondary_crops": ["turmeric", "chilli", "jowar", "onion", "lemon"],
    },
    "akola": {
        "zone": "central_vidarbha",
        "soil": "vidarbha_black_loam",
        "primary_crops": ["cotton", "soybean", "pigeonpeas", "chickpea", "orange", "wheat"],
        "secondary_crops": ["mungbean", "blackgram", "jowar", "onion", "lemon"],
    },
    "washim": {
        "zone": "central_vidarbha",
        "soil": "marathwada_black",
        "primary_crops": ["soybean", "cotton", "pigeonpeas", "chickpea", "turmeric", "wheat"],
        "secondary_crops": ["mungbean", "blackgram", "orange", "jowar", "onion"],
    },
    "buldhana": {
        "zone": "central_vidarbha",
        "soil": "marathwada_black",
        "primary_crops": ["cotton", "soybean", "maize", "pigeonpeas", "wheat", "onion"],
        "secondary_crops": ["chickpea", "jowar", "bajra", "orange", "chilli"],
    },
    "yavatmal": {
        "zone": "central_vidarbha",
        "soil": "vidarbha_black_loam",
        "primary_crops": ["cotton", "soybean", "pigeonpeas", "chickpea", "turmeric", "jowar"],
        "secondary_crops": ["wheat", "mungbean", "orange", "chilli", "banana"],
    },
    "chandrapur": {
        "zone": "eastern_vidarbha",
        "soil": "eastern_clay_loam",
        "primary_crops": ["rice", "cotton", "soybean", "pigeonpeas", "chilli", "wheat"],
        "secondary_crops": ["chickpea", "turmeric", "maize", "mungbean"],
    },
    "bhandara": {
        "zone": "eastern_vidarbha",
        "soil": "eastern_clay_loam",
        "primary_crops": ["rice", "soybean", "chickpea", "wheat", "chilli", "lentil"],
        "secondary_crops": ["pigeonpeas", "maize", "mungbean", "tomato"],
    },
    "gondia": {
        "zone": "eastern_vidarbha",
        "soil": "eastern_clay_loam",
        "primary_crops": ["rice", "chickpea", "wheat", "lentil", "soybean"],
        "secondary_crops": ["maize", "pigeonpeas", "chilli", "tomato"],
    },
    "gadchiroli": {
        "zone": "eastern_vidarbha",
        "soil": "eastern_clay_loam",
        "primary_crops": ["rice", "cotton", "soybean", "chilli", "maize"],
        "secondary_crops": ["pigeonpeas", "chickpea", "blackgram", "mungbean"],
    },
    "jalgaon": {
        "zone": "khandesh_tapi",
        "soil": "tapi_deep_alluvial",
        "primary_crops": ["banana", "cotton", "maize", "papaya", "jowar", "groundnut"],
        "secondary_crops": ["onion", "wheat", "chickpea", "lemon", "muskmelon"],
    },
    "dhule": {
        "zone": "khandesh_tapi",
        "soil": "basalt_medium_black",
        "primary_crops": ["cotton", "maize", "bajra", "onion", "papaya", "groundnut"],
        "secondary_crops": ["jowar", "wheat", "chickpea", "mungbean", "chilli"],
    },
    "nandurbar": {
        "zone": "khandesh_tapi",
        "soil": "tapi_deep_alluvial",
        "primary_crops": ["papaya", "cotton", "maize", "chilli", "jowar", "pigeonpeas"],
        "secondary_crops": ["banana", "sugarcane", "soybean", "groundnut", "rice"],
    },
    "nashik": {
        "zone": "western_plain",
        "soil": "basalt_medium_black",
        "primary_crops": ["grapes", "onion", "tomato", "pomegranate", "wheat", "maize"],
        "secondary_crops": ["bajra", "soybean", "groundnut", "sugarcane", "guava"],
    },
    "ahmednagar": {
        "zone": "scarcity_zone",
        "soil": "shallow_medium_black",
        "primary_crops": ["onion", "sugarcane", "pomegranate", "tomato", "mosambi", "jowar"],
        "secondary_crops": ["bajra", "wheat", "chickpea", "soybean", "guava"],
    },
    "pune": {
        "zone": "western_plain",
        "soil": "basalt_medium_black",
        "primary_crops": ["sugarcane", "onion", "tomato", "grapes", "jowar", "groundnut"],
        "secondary_crops": ["wheat", "soybean", "custard_apple", "guava", "chickpea"],
    },
    "satara": {
        "zone": "western_ghat",
        "soil": "submontane_alluvial",
        "primary_crops": ["sugarcane", "strawberry", "turmeric", "ginger", "soybean", "jowar"],
        "secondary_crops": ["groundnut", "onion", "pomegranate", "wheat", "tomato"],
    },
    "sangli": {
        "zone": "western_plain",
        "soil": "submontane_alluvial",
        "primary_crops": ["sugarcane", "grapes", "turmeric", "pomegranate", "soybean", "maize"],
        "secondary_crops": ["jowar", "groundnut", "tomato", "banana", "watermelon"],
    },
    "kolhapur": {
        "zone": "western_ghat",
        "soil": "submontane_alluvial",
        "primary_crops": ["sugarcane", "rice", "soybean", "groundnut", "maize", "chilli"],
        "secondary_crops": ["turmeric", "chickpea", "kidneybeans", "watermelon"],
    },
    "solapur": {
        "zone": "scarcity_zone",
        "soil": "shallow_medium_black",
        "primary_crops": ["pomegranate", "sugarcane", "jowar", "banana", "grapes", "watermelon"],
        "secondary_crops": ["chickpea", "onion", "lemon", "custard_apple", "muskmelon"],
    },
    "chhatrapati sambhajinagar": {
        "zone": "marathwada_assured",
        "soil": "marathwada_black",
        "primary_crops": ["cotton", "maize", "mosambi", "onion", "bajra", "ginger"],
        "secondary_crops": ["pigeonpeas", "soybean", "pomegranate", "wheat", "chickpea"],
    },
    "jalna": {
        "zone": "marathwada_assured",
        "soil": "marathwada_black",
        "primary_crops": ["mosambi", "cotton", "soybean", "maize", "pigeonpeas", "lemon"],
        "secondary_crops": ["chickpea", "onion", "ginger", "jowar", "wheat"],
    },
    "beed": {
        "zone": "scarcity_zone",
        "soil": "shallow_medium_black",
        "primary_crops": ["cotton", "soybean", "pigeonpeas", "jowar", "bajra", "custard_apple"],
        "secondary_crops": ["chickpea", "mosambi", "onion", "sugarcane", "mungbean"],
    },
    "latur": {
        "zone": "marathwada_assured",
        "soil": "marathwada_black",
        "primary_crops": ["soybean", "pigeonpeas", "chickpea", "jowar", "cotton", "sugarcane"],
        "secondary_crops": ["mungbean", "blackgram", "wheat", "turmeric"],
    },
    "dharashiv": {
        "zone": "scarcity_zone",
        "soil": "marathwada_black",
        "primary_crops": ["soybean", "pigeonpeas", "chickpea", "jowar", "sugarcane", "grapes"],
        "secondary_crops": ["cotton", "onion", "custard_apple", "mungbean"],
    },
    "parbhani": {
        "zone": "marathwada_assured",
        "soil": "marathwada_black",
        "primary_crops": ["cotton", "soybean", "pigeonpeas", "turmeric", "jowar", "wheat"],
        "secondary_crops": ["chickpea", "mosambi", "mungbean", "blackgram"],
    },
    "hingoli": {
        "zone": "marathwada_assured",
        "soil": "marathwada_black",
        "primary_crops": ["turmeric", "soybean", "cotton", "pigeonpeas", "chickpea", "banana"],
        "secondary_crops": ["jowar", "wheat", "mungbean", "blackgram"],
    },
    "nanded": {
        "zone": "marathwada_assured",
        "soil": "marathwada_black",
        "primary_crops": ["cotton", "soybean", "banana", "turmeric", "pigeonpeas", "jowar"],
        "secondary_crops": ["chickpea", "mosambi", "mungbean", "sugarcane"],
    },
    "ratnagiri": {
        "zone": "south_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["mango", "rice", "coconut", "chikoo", "watermelon"],
        "secondary_crops": ["banana", "blackgram", "papaya"],
    },
    "sindhudurg": {
        "zone": "south_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["mango", "coconut", "rice", "chikoo", "banana"],
        "secondary_crops": ["watermelon", "blackgram", "papaya"],
    },
    "raigad": {
        "zone": "north_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["rice", "mango", "coconut", "watermelon", "chikoo"],
        "secondary_crops": ["banana", "blackgram", "papaya"],
    },
    "palghar": {
        "zone": "north_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["chikoo", "rice", "mango", "coconut", "watermelon"],
        "secondary_crops": ["banana", "tomato", "guava", "papaya"],
    },
    "thane": {
        "zone": "north_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["rice", "chikoo", "mango", "coconut", "watermelon"],
        "secondary_crops": ["banana", "guava", "tomato"],
    },
    "mumbai city": {
        "zone": "north_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["coconut", "mango", "chikoo", "rice"],
        "secondary_crops": ["banana", "watermelon", "guava"],
    },
    "mumbai suburban": {
        "zone": "north_konkan",
        "soil": "lateritic_coastal",
        "primary_crops": ["coconut", "mango", "chikoo", "rice"],
        "secondary_crops": ["banana", "watermelon", "guava"],
    },
}


def get_district_agronomy(district_key: str) -> Dict:
    """Returns trilingual agro-climatic zone, soil type, and primary/secondary suited crops for a district."""
    reg = DISTRICT_AGRO_REGISTRY.get(district_key or "")
    if not reg:
        return {
            "agro_zone": {
                "en": "Maharashtra Plateau Agro-Climatic Zone",
                "mr": "महाराष्ट्र पठारी कृषी हवामान विभाग",
                "hi": "महाराष्ट्र पठारी कृषि जलवायु क्षेत्र",
            },
            "dominant_soil": SOIL_TYPES["basalt_medium_black"],
            "primary_crops": ["soybean", "cotton", "wheat", "chickpea", "onion"],
            "secondary_crops": ["jowar", "maize", "pigeonpeas", "tomato"],
        }
    return {
        "agro_zone": AGRO_ZONES[reg["zone"]],
        "dominant_soil": SOIL_TYPES[reg["soil"]],
        "primary_crops": list(reg["primary_crops"]),
        "secondary_crops": list(reg["secondary_crops"]),
    }


def list_best_districts_for_crop(crop_key: str) -> List[str]:
    """Returns canonical district keys where crop_key is a Tier-1 primary crop."""
    c = (crop_key or "").strip().lower()
    return [dist for dist, info in DISTRICT_AGRO_REGISTRY.items() if c in info["primary_crops"]]
