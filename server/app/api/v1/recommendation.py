from fastapi import APIRouter, Header, Query
from typing import Optional, Dict
from server.app.schemas.recommendation import (
    CropRecommendationRequest,
    CropRecommendationResponse,
    FertilizerRequest,
    FertilizerResponse,
    FertilizerDose
)
from server.ml_engine.crop_recommender.predictor import crop_predictor

router = APIRouter(prefix="/recommendation", tags=["Crop & Fertilizer Recommendations"])

def _resolve_lang(accept_language: Optional[str] = None, lang: Optional[str] = None) -> str:
    if lang in ("mr", "hi", "en"):
        return lang
    if accept_language:
        al = accept_language.lower().strip()
        if al.startswith("mr"):
            return "mr"
        if al.startswith("hi"):
            return "hi"
        if al.startswith("en"):
            return "en"
    return "en"

DEFICIT_MAP = {
    "Low": {"mr": "कमी", "hi": "कम", "en": "Low"},
    "Moderate": {"mr": "मध्यम", "hi": "मध्यम", "en": "Moderate"},
    "Sufficient": {"mr": "पुरेसे", "hi": "पर्याप्त", "en": "Sufficient"},
    "High Deficit": {"mr": "अति तुटवडा", "hi": "अत्यधिक कमी", "en": "High Deficit"},
    "Low Deficit": {"mr": "कमी तुटवडा", "hi": "हल्की कमी", "en": "Low Deficit"}
}

NUTRIENT_NAMES = {
    "Nitrogen": {"mr": "नायट्रोजन", "hi": "नाइट्रोजन", "en": "Nitrogen"},
    "Phosphorus": {"mr": "फॉस्फरस", "hi": "फास्फोरस", "en": "Phosphorus"},
    "Potassium": {"mr": "पोटॅशियम", "hi": "पोटेशियम", "en": "Potassium"}
}

TIMING_MAP = {
    "Apply via drip at pre-bloom stage": {
        "mr": "फुलोऱ्यापूर्वी ठिबकद्वारे द्या",
        "hi": "फूल आने से पहले ड्रिप द्वारा दें",
        "en": "Apply via drip at pre-bloom stage"
    },
    "Drip fertigation every 4 days": {
        "mr": "दर ४ दिवसांनी ठिबकमधून खत द्या",
        "hi": "हर 4 दिन में ड्रिप से दें",
        "en": "Drip fertigation every 4 days"
    },
    "Foliar spray at 1g/L for flower setting": {
        "mr": "फुलगळ रोखण्यासाठी १ ग्रॅम/लिटर फवारणी करा",
        "hi": "फूलों के विकास के लिए 1 ग्राम/लीटर छिड़काव करें",
        "en": "Foliar spray at 1g/L for flower setting"
    },
    "Apply in 3 split doses via drip": {
        "mr": "ठिबकद्वारे ३ हप्त्यांमध्ये द्या",
        "hi": "ड्रिप द्वारा 3 किस्तों में दें",
        "en": "Apply in 3 split doses via drip"
    },
    "Apply separately to prevent berry cracking": {
        "mr": "मणी तडकणे रोखण्यासाठी स्वतंत्रपणे द्या",
        "hi": "फल फटने से रोकने के लिए अलग से दें",
        "en": "Apply separately to prevent berry cracking"
    },
    "Basal dressing post foundation pruning": {
        "mr": "खरड छाटणीनंतर जमिनीतून द्या",
        "hi": "छंटाई के बाद बेसल खुराक के रूप में दें",
        "en": "Basal dressing post foundation pruning"
    },
    "Sub-surface placement in root zone": {
        "mr": "मुळे असलेल्या भागात मातीत मिसळा",
        "hi": "जड़ क्षेत्र में मिट्टी में मिलाएं",
        "en": "Sub-surface placement in root zone"
    },
    "Basal application": {
        "mr": "लागवडीवेळी बेसल डोस द्या",
        "hi": "बुवाई के समय बेसल खुराक दें",
        "en": "Basal application"
    },
    "Twice weekly via drip": {
        "mr": "आठवड्यातून दोनदा ठिबकमधून द्या",
        "hi": "सप्ताह में दो बार ड्रिप से दें",
        "en": "Twice weekly via drip"
    },
    "Foliar spray at 5g/L": {
        "mr": "५ ग्रॅम/लिटर प्रमाणात पानांवर फवारणी",
        "hi": "5 ग्राम/लीटर की दर से पर्णीय छिड़काव",
        "en": "Foliar spray at 5g/L"
    },
    "Weekly drip split during fruit development": {
        "mr": "फळ वाढीदरम्यान दर आठवड्याला ठिबकमधून द्या",
        "hi": "फल विकास के दौरान साप्ताहिक ड्रिप दें",
        "en": "Weekly drip split during fruit development"
    },
    "Foliar spray at 1.5g/L": {
        "mr": "१.५ ग्रॅम/लिटर प्रमाणात पानांवर फवारणी",
        "hi": "1.5 ग्राम/लीटर की दर से छिड़काव",
        "en": "Foliar spray at 1.5g/L"
    },
    "Basal dose during bed preparation": {
        "mr": "गादीवाफा तयार करताना बेसल डोस",
        "hi": "क्यारी तैयार करते समय बेसल खुराक",
        "en": "Basal dose during bed preparation"
    },
    "Soil incorporation against nematodes": {
        "mr": "सूत्रकृमी नियंत्रणासाठी जमिनीत मिसळा",
        "hi": "नेमाटोड नियंत्रण हेतु मिट्टी में मिलाएं",
        "en": "Soil incorporation against nematodes"
    },
    "Basal placement at sowing": {
        "mr": "पेरणीवेळी बेसल डोस द्या",
        "hi": "बुवाई के समय बेसल रूप से दें",
        "en": "Basal placement at sowing"
    },
    "Top dressing at 30 days after sowing": {
        "mr": "पेरणीनंतर ३० दिवसांनी खताचा हप्ता द्या",
        "hi": "बुवाई के 30 दिन बाद टॉप ड्रेसिंग",
        "en": "Top dressing at 30 days after sowing"
    },
    "Top dressing at squaring stage (60 DAS)": {
        "mr": "पात्या धरण्याच्या अवस्थेत (६० दिवसांनी) द्या",
        "hi": "कली बनने की अवस्था (60 दिन) पर दें",
        "en": "Top dressing at squaring stage (60 DAS)"
    },
    "2% foliar spray at peak boll formation": {
        "mr": "बोंड भरण्याच्या अवस्थेत २% फवारणी",
        "hi": "गूलर बनने की अवस्था पर 2% छिड़काव",
        "en": "2% foliar spray at peak boll formation"
    },
    "Split: 50% basal, 50% at knee-high stage": {
        "mr": "५०% पेरणीवेळी, ५०% गुडघाभर उंचीच्या वेळी",
        "hi": "50% बुवाई पर, 50% घुटने तक ऊंचाई पर",
        "en": "Split: 50% basal, 50% at knee-high stage"
    },
    "Basal dose": {
        "mr": "पेरणीवेळी बेसल डोस द्या",
        "hi": "बुवाई के समय बेसल खुराक",
        "en": "Basal dose"
    },
    "Soil application for maize vigor": {
        "mr": "मक्याच्या जोमदार वाढीसाठी जमिनीत मिसळा",
        "hi": "मक्का के जोरदार विकास के लिए मिट्टी में दें",
        "en": "Soil application for maize vigor"
    }
}

def _localize_timing(timing: str, lang: str) -> str:
    mapped = TIMING_MAP.get(timing)
    if mapped:
        return mapped.get(lang, timing)
    return timing

@router.post("/crop", response_model=CropRecommendationResponse)
def recommend_crop(
    req: CropRecommendationRequest,
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None)
):
    resolved_lang = _resolve_lang(accept_language, lang)
    result = crop_predictor.predict(
        n=req.nitrogen,
        p=req.phosphorus,
        k=req.potassium,
        temp=req.temperature,
        humidity=req.humidity,
        ph=req.ph,
        rainfall=req.rainfall,
        lang=resolved_lang
    )
    return result

@router.post("/fertilizer", response_model=FertilizerResponse)
def recommend_fertilizer(
    req: FertilizerRequest,
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None)
):
    resolved_lang = _resolve_lang(accept_language, lang)
    crop = req.crop.lower()
    stage = req.growth_stage.lower()

    # Determine nutrient deficits
    n_key = "Low" if req.nitrogen < 50 else ("Moderate" if req.nitrogen < 100 else "Sufficient")
    p_key = "High Deficit" if req.phosphorus < 30 else ("Low Deficit" if req.phosphorus < 60 else "Sufficient")
    k_key = "High Deficit" if req.potassium < 80 else ("Low Deficit" if req.potassium < 180 else "Sufficient")

    fertilizer_plan = []

    if "grape" in crop or "द्राक्ष" in crop:
        if "flowering" in stage or "फूल" in stage:
            fertilizer_plan = [
                FertilizerDose(fertilizer="12:61:00 (Mono Ammonium Phosphate)", quantity_kg_per_acre=15.0, timing=_localize_timing("Apply via drip at pre-bloom stage", resolved_lang)),
                FertilizerDose(fertilizer="SOP (00:00:50 Sulphate of Potash)", quantity_kg_per_acre=20.0, timing=_localize_timing("Drip fertigation every 4 days", resolved_lang)),
                FertilizerDose(fertilizer="Soluble Boron (20%)", quantity_kg_per_acre=1.5, timing=_localize_timing("Foliar spray at 1g/L for flower setting", resolved_lang))
            ]
        elif "berry" in stage or "फळ" in stage:
            fertilizer_plan = [
                FertilizerDose(fertilizer="00:00:50 (Potassium Sulphate)", quantity_kg_per_acre=35.0, timing=_localize_timing("Apply in 3 split doses via drip", resolved_lang)),
                FertilizerDose(fertilizer="Calcium Nitrate", quantity_kg_per_acre=18.0, timing=_localize_timing("Apply separately to prevent berry cracking", resolved_lang))
            ]
        else:
            fertilizer_plan = [
                FertilizerDose(fertilizer="Well-rotted FYM / Compost", quantity_kg_per_acre=2000.0, timing=_localize_timing("Basal dressing post foundation pruning", resolved_lang)),
                FertilizerDose(fertilizer="DAP (18:46:0)", quantity_kg_per_acre=50.0, timing=_localize_timing("Sub-surface placement in root zone", resolved_lang)),
                FertilizerDose(fertilizer="MOP (Muriate of Potash)", quantity_kg_per_acre=40.0, timing=_localize_timing("Basal application", resolved_lang))
            ]
    elif "tomato" in crop or "टोमॅटो" in crop:
        if "vegetative" in stage:
            fertilizer_plan = [
                FertilizerDose(fertilizer="19:19:19 (Water Soluble NPK)", quantity_kg_per_acre=10.0, timing=_localize_timing("Twice weekly via drip", resolved_lang)),
                FertilizerDose(fertilizer="Magnesium Sulphate", quantity_kg_per_acre=5.0, timing=_localize_timing("Foliar spray at 5g/L", resolved_lang))
            ]
        elif "flowering" in stage or "fruiting" in stage:
            fertilizer_plan = [
                FertilizerDose(fertilizer="13:00:45 (Potassium Nitrate)", quantity_kg_per_acre=15.0, timing=_localize_timing("Weekly drip split during fruit development", resolved_lang)),
                FertilizerDose(fertilizer="Chelated Zinc + Boron", quantity_kg_per_acre=1.0, timing=_localize_timing("Foliar spray at 1.5g/L", resolved_lang))
            ]
        else:
            fertilizer_plan = [
                FertilizerDose(fertilizer="Single Super Phosphate (SSP)", quantity_kg_per_acre=75.0, timing=_localize_timing("Basal dose during bed preparation", resolved_lang)),
                FertilizerDose(fertilizer="Neem Cake", quantity_kg_per_acre=100.0, timing=_localize_timing("Soil incorporation against nematodes", resolved_lang))
            ]
    elif "cotton" in crop or "कापूस" in crop:
        fertilizer_plan = [
            FertilizerDose(fertilizer="10:26:26 Complex", quantity_kg_per_acre=50.0, timing=_localize_timing("Basal placement at sowing", resolved_lang)),
            FertilizerDose(fertilizer="Urea (46% N)", quantity_kg_per_acre=25.0, timing=_localize_timing("Top dressing at 30 days after sowing", resolved_lang)),
            FertilizerDose(fertilizer="Urea (46% N)", quantity_kg_per_acre=25.0, timing=_localize_timing("Top dressing at squaring stage (60 DAS)", resolved_lang)),
            FertilizerDose(fertilizer="13:00:45 (Potassium Nitrate)", quantity_kg_per_acre=4.0, timing=_localize_timing("2% foliar spray at peak boll formation", resolved_lang))
        ]
    else:  # Maize, Pulses, etc.
        fertilizer_plan = [
            FertilizerDose(fertilizer="Urea (46% N)", quantity_kg_per_acre=40.0, timing=_localize_timing("Split: 50% basal, 50% at knee-high stage", resolved_lang)),
            FertilizerDose(fertilizer="DAP (18:46:0)", quantity_kg_per_acre=35.0, timing=_localize_timing("Basal dose", resolved_lang)),
            FertilizerDose(fertilizer="MOP (60% K)", quantity_kg_per_acre=20.0, timing=_localize_timing("Basal dose", resolved_lang)),
            FertilizerDose(fertilizer="Zinc Sulphate", quantity_kg_per_acre=10.0, timing=_localize_timing("Soil application for maize vigor", resolved_lang))
        ]

    n_label = NUTRIENT_NAMES["Nitrogen"][resolved_lang]
    p_label = NUTRIENT_NAMES["Phosphorus"][resolved_lang]
    k_label = NUTRIENT_NAMES["Potassium"][resolved_lang]

    deficit_dict = {
        n_label: DEFICIT_MAP[n_key][resolved_lang],
        p_label: DEFICIT_MAP[p_key][resolved_lang],
        k_label: DEFICIT_MAP[k_key][resolved_lang]
    }

    return FertilizerResponse(
        crop=req.crop,
        growth_stage=req.growth_stage,
        deficit=deficit_dict,
        fertilizer_plan=fertilizer_plan
    )
