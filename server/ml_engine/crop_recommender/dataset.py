import csv
import os
from typing import Tuple, List, Dict, Any
import numpy as np

# In-Scope Maharashtra Crops
MAHARASHTRA_CROPS = [
    "maize",
    "cotton",
    "banana",
    "grapes",
    "pomegranate",
    "mango",
    "orange",
    "chickpea",
    "pigeonpeas",
    "mungbean",
    "blackgram",
    "lentil"
]

CROP_METADATA: Dict[str, Dict[str, Any]] = {
    "maize": {
        "displayName": "Maize",
        "names": {"mr": "मका", "hi": "मक्का", "en": "Maize"},
        "soil": {
            "mr": "पाण्याचा उत्तम निचरा होणारी मध्यम किंवा काळी जमीन",
            "hi": "अच्छी जल निकासी वाली दोमट या काली मिट्टी",
            "en": "Well-drained loamy or black soil"
        },
        "duration": {"mr": "९०-११० दिवस", "hi": "90-110 दिन", "en": "90-110 days"},
        "major_districts": {
            "mr": "कोल्हापूर, सांगली, नाशिक, छत्रपती संभाजीनगर, जळगाव",
            "hi": "कोल्हापुर, सांगली, नासिक, संभाजीनगर, जलगांव",
            "en": "Kolhapur, Sangli, Nashik, Chhatrapati Sambhajinagar, Jalgaon"
        }
    },
    "cotton": {
        "displayName": "Cotton",
        "names": {"mr": "कापूस", "hi": "कपास", "en": "Cotton"},
        "soil": {
            "mr": "भारी काळी रेगुर जमीन",
            "hi": "गहरी काली रेगुर मिट्टी",
            "en": "Deep black cotton soil"
        },
        "duration": {"mr": "१५०-१८० दिवस", "hi": "150-180 दिन", "en": "150-180 days"},
        "major_districts": {
            "mr": "जळगाव, यवतमाळ, नांदेड, छत्रपती संभाजीनगर, अमरावती",
            "hi": "जलगांव, यवतमाल, नांदेड़, संभाजीनगर, अमरावती",
            "en": "Jalgaon, Yavatmal, Nanded, Chhatrapati Sambhajinagar, Amravati"
        }
    },
    "banana": {
        "displayName": "Banana",
        "names": {"mr": "केळी", "hi": "केला", "en": "Banana"},
        "soil": {
            "mr": "पाण्याचा उत्तम निचरा होणारी कसदार गाळाची जमीन",
            "hi": "अच्छी जल निकासी वाली उपजाऊ दोमट मिट्टी",
            "en": "Deep rich loamy soil with good drainage"
        },
        "duration": {"mr": "११-१२ महिने", "hi": "11-12 महीने", "en": "11-12 months"},
        "major_districts": {
            "mr": "जळगाव, सोलापूर, पुणे, नांदेड",
            "hi": "जलगांव, सोलापुर, पुणे, नांदेड़",
            "en": "Jalgaon, Solapur, Pune, Nanded"
        }
    },
    "grapes": {
        "displayName": "Grapes",
        "names": {"mr": "द्राक्ष", "hi": "अंगूर", "en": "Grapes"},
        "soil": {
            "mr": "उत्तम निचऱ्याची हलकी ते मध्यम काळी जमीन",
            "hi": "अच्छी जल निकासी वाली रेतीली दोमट या मध्यम काली मिट्टी",
            "en": "Well-drained sandy loam or medium black soil"
        },
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {
            "mr": "नाशिक, सांगली, सोलापूर, पुणे",
            "hi": "नासिक, सांगली, सोलापुर, पुणे",
            "en": "Nashik, Sangli, Solapur, Pune"
        }
    },
    "pomegranate": {
        "displayName": "Pomegranate",
        "names": {"mr": "डाळिंब", "hi": "अनार", "en": "Pomegranate"},
        "soil": {
            "mr": "पाण्याचा निचरा होणारी हलकी ते मध्यम जमीन",
            "hi": "हल्की से मध्यम अच्छी जल निकासी वाली मिट्टी",
            "en": "Light to medium well-drained soil"
        },
        "duration": {"mr": "बहार नियोजन", "hi": "बहार प्रबंधन", "en": "Bahar management"},
        "major_districts": {
            "mr": "सोलापूर, नाशिक, सांगली, अहिल्यानगर",
            "hi": "सोलापुर, नासिक, सांगली, अहिल्यानगर",
            "en": "Solapur, Nashik, Sangli, Ahilyanagar"
        }
    },
    "mango": {
        "displayName": "Mango",
        "names": {"mr": "आंबा", "hi": "आम", "en": "Mango"},
        "soil": {
            "mr": "कोकणातील जांभा जमीन किंवा उत्तम मध्यम काळी जमीन",
            "hi": "कोंकण की लैटेराइट या मध्यम काली मिट्टी",
            "en": "Laterite soil or medium black soil"
        },
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {
            "mr": "रत्नागिरी, सिंधुदुर्ग, मराठवाडा",
            "hi": "रत्नागिरी, सिंधुदुर्ग, मराठवाड़ा",
            "en": "Ratnagiri, Sindhudurg, Marathwada"
        }
    },
    "orange": {
        "displayName": "Orange",
        "names": {"mr": "संत्रा", "hi": "संतरा", "en": "Orange"},
        "soil": {
            "mr": "मध्यम ते भारी उत्तम निचऱ्याची जमीन",
            "hi": "मध्यम से गहरी अच्छी जल निकासी वाली दोमट मिट्टी",
            "en": "Medium to deep well-drained loamy soil"
        },
        "duration": {"mr": "बारमाही", "hi": "बारहमासी", "en": "Perennial"},
        "major_districts": {
            "mr": "नागपूर, अमरावती, वर्धा",
            "hi": "नागपुर, अमरावती, वर्धा",
            "en": "Nagpur, Amravati, Wardha"
        }
    },
    "chickpea": {
        "displayName": "Chickpea",
        "names": {"mr": "हरभरा", "hi": "चना", "en": "Chickpea"},
        "soil": {
            "mr": "ओलावा टिकवून ठेवणारी मध्यम ते भारी काळी जमीन",
            "hi": "नमी धारण करने वाली मध्यम से भारी काली मिट्टी",
            "en": "Moisture-retentive black cotton soil"
        },
        "duration": {"mr": "९०-१०५ दिवस", "hi": "90-105 दिन", "en": "90-105 days"},
        "major_districts": {
            "mr": "अहिल्यानगर, सोलापूर, मराठवाडा, विदर्भ",
            "hi": "अहिल्यानगर, सोलापुर, मराठवाड़ा, विदर्भ",
            "en": "Ahilyanagar, Solapur, Marathwada, Vidarbha"
        }
    },
    "pigeonpeas": {
        "displayName": "Pigeonpea",
        "names": {"mr": "तूर", "hi": "अरहर", "en": "Pigeonpea"},
        "soil": {
            "mr": "पाण्याचा उत्तम निचरा होणारी मध्यम ते भारी जमीन",
            "hi": "गहरी, अच्छी जल निकासी वाली दोमट मिट्टी",
            "en": "Deep, well-drained loamy soil"
        },
        "duration": {"mr": "१४०-१८० दिवस", "hi": "140-180 दिन", "en": "140-180 days"},
        "major_districts": {
            "mr": "लातूर, धाराशिव, नांदेड, अकोला, अमरावती",
            "hi": "लातूर, धाराशिव, नांदेड़, अकोला, अमरावती",
            "en": "Latur, Dharashiv, Nanded, Akola, Amravati"
        }
    },
    "mungbean": {
        "displayName": "Mungbean",
        "names": {"mr": "मूग", "hi": "मूंग", "en": "Mungbean"},
        "soil": {
            "mr": "हलकी ते मध्यम पाण्याचा उत्तम निचरा होणारी जमीन",
            "hi": "हल्की से मध्यम अच्छी जल निकासी वाली दोमट मिट्टी",
            "en": "Loamy to sandy loam soil with good drainage"
        },
        "duration": {"mr": "६०-७० दिवस", "hi": "60-70 दिन", "en": "60-70 days"},
        "major_districts": {
            "mr": "जालना, परभणी, बीड, अहिल्यानगर",
            "hi": "जालना, परभणी, बीड, अहिल्यानगर",
            "en": "Jalna, Parbhani, Beed, Ahilyanagar"
        }
    },
    "blackgram": {
        "displayName": "Blackgram",
        "names": {"mr": "उडीद", "hi": "उड़द", "en": "Blackgram"},
        "soil": {
            "mr": "मध्यम काळी किंवा कसदार जमीन",
            "hi": "मध्यम काली या दोमट मिट्टी",
            "en": "Medium black or loamy soil"
        },
        "duration": {"mr": "७०-८० दिवस", "hi": "70-80 दिन", "en": "70-80 days"},
        "major_districts": {
            "mr": "नांदेड, लातूर, यवतमाळ, वर्धा",
            "hi": "नांदेड़, लातूर, यवतमाल, वर्धा",
            "en": "Nanded, Latur, Yavatmal, Wardha"
        }
    },
    "lentil": {
        "displayName": "Lentil",
        "names": {"mr": "मसूर", "hi": "मसूर", "en": "Lentil"},
        "soil": {
            "mr": "मध्यम ते भारी चिकणमाती जमीन",
            "hi": "मध्यम से भारी दोमट मिट्टी",
            "en": "Clayey or heavy loamy soils"
        },
        "duration": {"mr": "१००-११० दिवस", "hi": "100-110 दिन", "en": "100-110 days"},
        "major_districts": {
            "mr": "विदर्भ, मराठवाडा, पश्चिम महाराष्ट्र",
            "hi": "विदर्भ, मराठवाड़ा, पश्चिम महाराष्ट्र",
            "en": "Vidarbha, Marathwada, Western Maharashtra"
        }
    }
}

def load_filtered_maharashtra_dataset(csv_path: str = None) -> Tuple[np.ndarray, np.ndarray, List[str]]:
    """Loads and filters the Kaggle dataset to the 12 Maharashtra-approved crops."""
    if csv_path is None:
        base_dir = os.path.dirname(__file__)
        csv_path = os.path.join(base_dir, "crop_recommendation_raw.csv")

    features = []
    labels = []

    with open(csv_path, mode="r", encoding="utf-8") as f:
        reader = csv.reader(f)
        header = next(reader)  # ['N', 'P', 'K', 'temperature', 'humidity', 'ph', 'rainfall', 'label']

        for row in reader:
            if not row or len(row) < 8:
                continue
            crop_label = row[7].strip().lower()
            if crop_label in MAHARASHTRA_CROPS:
                # Features: N, P, K, temp, humidity, ph, rainfall
                feature_vals = [float(x) for x in row[:7]]
                features.append(feature_vals)
                labels.append(crop_label)

    X = np.array(features, dtype=np.float32)
    y = np.array(labels)
    return X, y, MAHARASHTRA_CROPS
