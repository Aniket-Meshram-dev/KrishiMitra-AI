import json
from fastapi import APIRouter, Header, Query, Depends
from sqlalchemy.orm import Session
from typing import Any, Optional, Dict, List, Tuple
from server.app.core.database import get_db
from server.app.api.v1.auth import get_current_user
from server.app.models.user import User
from server.app.models.recommendation import CropRecommendationRecord
from server.app.schemas.recommendation import (
    CropRecommendationRequest,
    CropRecommendationResponse,
    FertilizerRequest,
    FertilizerResponse,
    FertilizerDose,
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
    "High Deficit": {"mr": "अति तुटवडा", "hi": "अत्यधिक कमी", "en": "High Deficit"},
    "Low": {"mr": "कमी", "hi": "कम", "en": "Low"},
    "Low Deficit": {"mr": "कमी तुटवडा", "hi": "हल्की कमी", "en": "Low Deficit"},
    "Moderate": {"mr": "मध्यम", "hi": "मध्यम", "en": "Moderate"},
    "Sufficient": {"mr": "पुरेसे", "hi": "पर्याप्त", "en": "Sufficient"},
}

NUTRIENT_NAMES = {
    "Nitrogen": {"mr": "नायट्रोजन (N)", "hi": "नाइट्रोजन (N)", "en": "Nitrogen (N)"},
    "Phosphorus": {"mr": "फॉस्फरस (P)", "hi": "फास्फोरस (P)", "en": "Phosphorus (P)"},
    "Potassium": {"mr": "पोटॅशियम (K)", "hi": "पोटेशियम (K)", "en": "Potassium (K)"},
}

# ICAR / MPKV Rahuri Full-Cycle Crop Nutrient Targets (N, P2O5, K2O in kg/acre)
CROP_NPK_TARGETS: Dict[str, Tuple[float, float, float, bool]] = {
    # (target_N_kg_acre, target_P2O5_kg_acre, target_K2O_kg_acre, chloride_sensitive)
    "sugarcane": (100.0, 45.0, 45.0, False),
    "banana": (85.0, 35.0, 100.0, True),
    "grapes": (65.0, 40.0, 80.0, True),
    "tomato": (60.0, 35.0, 45.0, True),
    "onion": (45.0, 25.0, 35.0, True),
    "potato": (55.0, 30.0, 45.0, True),
    "cotton": (50.0, 25.0, 25.0, False),
    "maize": (50.0, 25.0, 20.0, False),
    "wheat": (48.0, 24.0, 18.0, False),
    "rice": (45.0, 22.0, 20.0, False),
    "jowar": (35.0, 18.0, 16.0, False),
    "bajra": (25.0, 14.0, 12.0, False),
    "soybean": (15.0, 32.0, 18.0, False),
    "groundnut": (12.0, 24.0, 16.0, False),
    "chickpea": (12.0, 24.0, 12.0, False),
    "pigeonpeas": (12.0, 25.0, 12.0, False),
    "mungbean": (10.0, 20.0, 10.0, False),
    "blackgram": (10.0, 20.0, 10.0, False),
    "lentil": (10.0, 20.0, 10.0, False),
    "pomegranate": (50.0, 25.0, 50.0, True),
    "mango": (40.0, 20.0, 40.0, False),
    "orange": (55.0, 25.0, 45.0, True),
    "mosambi": (52.0, 24.0, 42.0, True),
    "lemon": (45.0, 20.0, 35.0, True),
    "guava": (45.0, 22.0, 45.0, False),
    "custard_apple": (25.0, 15.0, 25.0, False),
    "chikoo": (50.0, 25.0, 50.0, False),
    "turmeric": (60.0, 35.0, 65.0, True),
    "chilli": (55.0, 28.0, 35.0, True),
    "ginger": (50.0, 30.0, 60.0, True),
    "strawberry": (45.0, 35.0, 60.0, True),
    "papaya": (60.0, 40.0, 60.0, False),
    "watermelon": (45.0, 25.0, 35.0, True),
    "muskmelon": (40.0, 25.0, 35.0, True),
    "coconut": (50.0, 32.0, 100.0, False),
    "coffee": (45.0, 30.0, 45.0, True),
    "jute": (30.0, 15.0, 15.0, False),
    "kidneybeans": (12.0, 24.0, 12.0, False),
    "mothbeans": (10.0, 20.0, 10.0, False),
    "apple": (55.0, 30.0, 55.0, True),
}

# Stage fraction of total N, P2O5, K2O recommended in the current growth stage
STAGE_FRACTIONS: Dict[str, Tuple[float, float, float]] = {
    "basal": (0.35, 0.85, 0.65),
    "sowing": (0.35, 0.85, 0.65),
    "vegetative": (0.45, 0.15, 0.25),
    "flowering": (0.20, 0.25, 0.35),
    "fruiting": (0.15, 0.10, 0.45),
    "berry": (0.15, 0.10, 0.45),
}


def _match_crop_key(raw_crop: str) -> str:
    c = (raw_crop or "").strip().lower()
    aliases = {
        "grape": "grapes",
        "द्राक्ष": "grapes",
        "अंगूर": "grapes",
        "टोमॅटो": "tomato",
        "टमाटर": "tomato",
        "कांदा": "onion",
        "प्याज": "onion",
        "ऊस": "sugarcane",
        "गन्ना": "sugarcane",
        "कापूस": "cotton",
        "कपास": "cotton",
        "मका": "maize",
        "मक्का": "maize",
        "गहू": "wheat",
        "गेहूं": "wheat",
        "सोयाबीन": "soybean",
        "भात": "rice",
        "धान": "rice",
        "ज्वारी": "jowar",
        "ज्वार": "jowar",
        "बाजरी": "bajra",
        "बाजरा": "bajra",
        "भुईमूग": "groundnut",
        "मूंगफली": "groundnut",
        "हरभरा": "chickpea",
        "चना": "chickpea",
        "तूर": "pigeonpeas",
        "अरहर": "pigeonpeas",
        "केळी": "banana",
        "केला": "banana",
        "डाळिंब": "pomegranate",
        "अनार": "pomegranate",
        "बटाटा": "potato",
        "आलू": "potato",
        "संत्रा": "orange",
        "संतरा": "orange",
        "citrus": "orange",
        "nagpur santra": "orange",
        "मोसंबी": "mosambi",
        "मौसंबी": "mosambi",
        "sweet lime": "mosambi",
        "लिंबू": "lemon",
        "नींबू": "lemon",
        "lime": "lemon",
        "पेरू": "guava",
        "अमरूद": "guava",
        "सीताफळ": "custard_apple",
        "शरीफा": "custard_apple",
        "custard apple": "custard_apple",
        "चिकू": "chikoo",
        "चीकू": "chikoo",
        "sapota": "chikoo",
        "आंबा": "mango",
        "आम": "mango",
        "पपई": "papaya",
        "पपीता": "papaya",
        "कलिंगड": "watermelon",
        "तरबूज": "watermelon",
        "खरबूज": "muskmelon",
        "खरबूजा": "muskmelon",
        "नारळ": "coconut",
        "नारियल": "coconut",
        "हळद": "turmeric",
        "हल्दी": "turmeric",
        "मिरची": "chilli",
        "मिर्च": "chilli",
        "आले": "ginger",
        "अदरक": "ginger",
        "स्ट्रॉबेरी": "strawberry",
        "मूग": "mungbean",
        "मूंग": "mungbean",
        "उडीद": "blackgram",
        "उड़द": "blackgram",
        "मसूर": "lentil",
    }
    for k, target in aliases.items():
        if k in c:
            return target
    if c in CROP_NPK_TARGETS:
        return c
    return "maize"


def _match_stage_key(raw_stage: str) -> str:
    s = (raw_stage or "").strip().lower()
    if "basal" in s or "sow" in s or "पेरणी" in s or "बुवाई" in s or "लागवड" in s:
        return "basal"
    if "veg" in s or "वाढ" in s or "वानस्पतिक" in s:
        return "vegetative"
    if "fruit" in s or "berry" in s or "फळ" in s or "फल" in s or "boll" in s:
        return "fruiting"
    if "flower" in s or "फूल" in s or "फुलोरा" in s:
        return "flowering"
    return "basal"


def _format_bags(qty_kg: float, bag_kg: float, lang: str) -> str:
    bags = round(qty_kg / bag_kg, 1)
    if lang == "mr":
        return f"~{bags} गोणी ({int(bag_kg)} kg)"
    if lang == "hi":
        return f"~{bags} बोरी ({int(bag_kg)} kg)"
    return f"~{bags} bags ({int(bag_kg)} kg)"


CROP_TO_AGMARKNET_TERMS: Dict[str, List[str]] = {
    "orange": ["orange", "santra"],
    "mosambi": ["mousambi", "mosambi", "sweet lime"],
    "lemon": ["lemon", "lime"],
    "cotton": ["cotton"],
    "soybean": ["soybean", "soyabean", "soya"],
    "pigeonpeas": ["red gram", "arhar", "tur"],
    "chickpea": ["bengal gram", "chickpea", "gram", "chana"],
    "wheat": ["wheat"],
    "jowar": ["jowar", "sorghum"],
    "bajra": ["bajra", "pearl millet"],
    "maize": ["maize"],
    "rice": ["paddy", "rice"],
    "onion": ["onion"],
    "tomato": ["tomato"],
    "grapes": ["grapes"],
    "banana": ["banana"],
    "pomegranate": ["pomegranate"],
    "mango": ["mango"],
    "guava": ["guava"],
    "papaya": ["papaya"],
    "chikoo": ["chikoo", "sapota"],
    "watermelon": ["water melon", "watermelon"],
    "muskmelon": ["muskmelon", "karbuja"],
    "groundnut": ["groundnut"],
    "turmeric": ["turmeric"],
    "chilli": ["chilli", "chillies"],
    "ginger": ["ginger"],
    "mungbean": ["green gram", "moong"],
    "blackgram": ["black gram", "urad"],
    "lentil": ["lentil", "masur"],
    "apple": ["apple"],
    "coconut": ["coconut"],
}


def _match_mandi_item(crop_key: str, raw_items: List[Dict[str, Any]]) -> Optional[Dict[str, Any]]:
    terms = CROP_TO_AGMARKNET_TERMS.get(crop_key, [crop_key])
    for item in raw_items:
        raw_name = str(item.get("raw_crop") or item.get("crop") or "").lower()
        if any(t in raw_name for t in terms) and (item.get("modal_price") or 0) > 0:
            return {
                "modal_price": int(item["modal_price"]),
                "min_price": item.get("min_price"),
                "max_price": item.get("max_price"),
                "market": item.get("market") or "",
                "arrival_date": item.get("arrival_date") or "",
                "trend": item.get("trend") or "stable",
                "change_pct": float(item.get("change_pct") or 0.0),
                "unit": item.get("unit") or "₹ / Quintal",
            }
    return None


def _attach_live_mandi_prices(result: Dict[str, Any], district: Optional[str], db: Session, lang: str) -> None:
    """Enriches recommended crops with verified District APMC Mandi modal rates from memory/DB cache (no fabricated prices)."""
    if not district:
        return
    try:
        from server.app.core.maharashtra_districts import resolve_district_key, get_district_meta
        from server.app.api.v1.weather_mandi import _MANDI_CACHE, _is_recent_mandi_date
        from server.app.models.mandi import MandiPriceCache

        d_key = resolve_district_key(district)
        if not d_key:
            return
        _, meta = get_district_meta(district)
        canonical = meta["name"]

        raw_items: List[Dict[str, Any]] = []
        # 1) Instant in-memory check (any language cached for this district has raw_crop + modal_price)
        for ck, entry in _MANDI_CACHE.items():
            if ck.startswith(f"{d_key}:all:"):
                mandi_resp = entry.get("data")
                coms = getattr(mandi_resp, "commodities", None) or []
                if coms:
                    raw_items = [
                        {
                            "raw_crop": getattr(c, "raw_crop", "") or getattr(c, "crop", ""),
                            "crop": getattr(c, "crop", ""),
                            "modal_price": getattr(c, "modal_price", 0),
                            "min_price": getattr(c, "min_price", None),
                            "max_price": getattr(c, "max_price", None),
                            "market": getattr(c, "market", ""),
                            "arrival_date": getattr(c, "arrival_date", ""),
                            "trend": getattr(c, "trend", "stable"),
                            "change_pct": getattr(c, "change_pct", 0.0),
                            "unit": getattr(c, "unit", "₹ / Quintal"),
                        }
                        for c in coms
                    ]
                    break

        # 2) DB cache check if memory cache cold
        if not raw_items:
            row = (
                db.query(MandiPriceCache)
                .filter(MandiPriceCache.district.ilike(canonical))
                .first()
            )
            if (
                row
                and row.commodities_json
                and row.record_count > 0
                and (not row.last_api_arrival_date or _is_recent_mandi_date(row.last_api_arrival_date))
            ):
                parsed = json.loads(row.commodities_json)
                if isinstance(parsed, list):
                    raw_items = parsed

        if not raw_items:
            return

        for r in result.get("rankings", []):
            matched = _match_mandi_item(r.get("crop", ""), raw_items)
            if matched:
                r["mandi_price"] = matched
        if result.get("rankings") and result["rankings"][0].get("mandi_price"):
            result["top_mandi_rate"] = result["rankings"][0]["mandi_price"]
    except Exception:
        pass


@router.post("/crop", response_model=CropRecommendationResponse)
def recommend_crop(
    req: CropRecommendationRequest,
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    resolved_lang = _resolve_lang(accept_language, lang)
    res = crop_predictor.predict(
        n=req.nitrogen,
        p=req.phosphorus,
        k=req.potassium,
        temp=req.temperature,
        humidity=req.humidity,
        ph=req.ph,
        rainfall=req.rainfall,
        lang=resolved_lang,
        season=req.season,
        irrigation=req.irrigation,
        district=req.district,
    )
    _attach_live_mandi_prices(res, req.district, db=db, lang=resolved_lang)

    if current_user:
        try:
            rankings = res.get("rankings") or []
            conf_raw = float(res.get("confidence") or 0.0)
            conf_pct = round(conf_raw * 100.0 if conf_raw <= 1.0 else conf_raw, 1)
            meta_notes = json.dumps(
                {
                    "display_name": res.get("display_name"),
                    "agro_zone": res.get("agro_zone"),
                    "dominant_soil": res.get("dominant_soil"),
                    "season": res.get("season"),
                    "agronomic_advice": res.get("agronomic_advice"),
                    "lang": resolved_lang,
                },
                ensure_ascii=False,
            )
            rec = CropRecommendationRecord(
                user_id=current_user.id,
                district=req.district,
                season=req.season,
                irrigation=req.irrigation,
                nitrogen=req.nitrogen,
                phosphorus=req.phosphorus,
                potassium=req.potassium,
                ph=req.ph,
                temperature=req.temperature,
                humidity=req.humidity,
                rainfall=req.rainfall,
                top_crop=res.get("top_crop") or "Crop Recommendation",
                confidence_pct=conf_pct,
                rankings_json=json.dumps(rankings[:5], ensure_ascii=False),
                notes=meta_notes,
            )
            db.add(rec)
            db.commit()
        except Exception:
            db.rollback()

    return res


@router.post("/fertilizer", response_model=FertilizerResponse)
def recommend_fertilizer(
    req: FertilizerRequest,
    accept_language: Optional[str] = Header(None),
    lang: Optional[str] = Query(None),
    current_user: Optional[User] = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Dynamic ICAR Soil-Test Crop Response (STCR) Fertilizer Calculator.
    Computes exact Urea, DAP/SSP, MOP/SOP, or Drip Soluble NPK quantities (kg/acre)
    from the farmer's actual N, P, K soil readings, crop nutrient target, soil type, and growth stage.
    """
    resolved_lang = _resolve_lang(accept_language, lang)
    crop_key = _match_crop_key(req.crop)
    stage_key = _match_stage_key(req.growth_stage)

    target_n, target_p2o5, target_k2o, chloride_sensitive = CROP_NPK_TARGETS.get(
        crop_key, (40.0, 20.0, 20.0, False)
    )

    # Normalize soil test readings to ICAR kg/ha if caller passed index values (0-300)
    if req.input_unit == "kg_ha":
        n_ha, p_ha, k_ha = req.nitrogen, req.phosphorus, req.potassium
    else:
        n_ha = round(req.nitrogen / 0.30, 1)
        p_ha = round(req.phosphorus / 2.0, 1)
        k_ha = round(req.potassium / 0.35, 1)

    # Soil status rating & ICAR STCR adjustment factor:
    # Low soil nutrient -> +25% dose; Medium -> 100% target; High -> 70% maintenance dose
    def _status_and_factor(val_ha: float, low_thr: float, high_thr: float) -> Tuple[str, float]:
        if val_ha < low_thr * 0.6:
            return "High Deficit", 1.30
        if val_ha < low_thr:
            return "Low", 1.15
        if val_ha <= high_thr:
            return "Moderate", 0.90
        return "Sufficient", 0.55

    n_status, n_factor = _status_and_factor(n_ha, 280.0, 560.0)
    p_status, p_factor = _status_and_factor(p_ha, 23.0, 56.0)
    k_status, k_factor = _status_and_factor(k_ha, 140.0, 280.0)

    # Soil-type retention modifier (Sandy soil leaches N/K slightly faster; Black soil locks some P)
    soil_low = (req.soil_type or "").lower()
    p_soil_mult = 1.10 if "black" in soil_low else 1.0
    n_soil_mult = 1.10 if "sandy" in soil_low or "laterite" in soil_low else 1.0

    # Stage-adjusted nutrient demand (kg/acre)
    f_n, f_p, f_k = STAGE_FRACTIONS.get(stage_key, (0.4, 0.5, 0.4))
    req_n = round(target_n * n_factor * n_soil_mult * f_n, 1)
    req_p2o5 = round(target_p2o5 * p_factor * p_soil_mult * f_p, 1)
    req_k2o = round(target_k2o * k_factor * f_k, 1)

    fertilizer_plan: List[FertilizerDose] = []

    if stage_key in ("flowering", "fruiting") and crop_key in ("grapes", "tomato", "onion", "pomegranate", "banana"):
        # Drip / Water-soluble fertigation schedule for horticultural crops
        if req_p2o5 >= 2.0:
            map_kg = round(req_p2o5 / 0.61, 1)  # 12:61:00 supplies 61% P2O5 & 12% N
            req_n = max(0.0, round(req_n - map_kg * 0.12, 1))
            t_map = (
                "ठिबक सिंचनातून ३ दिवसांच्या अंतराने द्या" if resolved_lang == "mr"
                else ("ड्रिप सिंचाई से 3 दिन के अंतराल पर दें" if resolved_lang == "hi"
                else "Apply in split doses via drip fertigation")
            )
            fertilizer_plan.append(
                FertilizerDose(
                    fertilizer="12:61:00 (Mono Ammonium Phosphate)",
                    quantity_kg_per_acre=map_kg,
                    bags_label=_format_bags(map_kg, 25.0, resolved_lang),
                    timing=t_map,
                    nutrient_supplied=f"P₂O₅: {req_p2o5} kg/ac",
                )
            )
        if req_k2o >= 2.0:
            # Use 13:00:45 or 00:00:50
            if req_n >= 3.0:
                kno3_kg = round(min(req_k2o / 0.45, req_n / 0.13), 1)
                req_n = max(0.0, round(req_n - kno3_kg * 0.13, 1))
                rem_k = max(0.0, round(req_k2o - kno3_kg * 0.45, 1))
                t_kno3 = (
                    "फुलोरा व फळधारणा अवस्थेत ठिबकद्वारे द्या" if resolved_lang == "mr"
                    else ("फूल और फल बनते समय ड्रिप से दें" if resolved_lang == "hi"
                    else "Drip fertigation during flowering & fruit set")
                )
                fertilizer_plan.append(
                    FertilizerDose(
                        fertilizer="13:00:45 (Potassium Nitrate)",
                        quantity_kg_per_acre=kno3_kg,
                        bags_label=_format_bags(kno3_kg, 25.0, resolved_lang),
                        timing=t_kno3,
                        nutrient_supplied=f"N + K₂O",
                    )
                )
                if rem_k >= 2.0:
                    sop_kg = round(rem_k / 0.50, 1)
                    fertilizer_plan.append(
                        FertilizerDose(
                            fertilizer="00:00:50 (SOP - Sulphate of Potash)",
                            quantity_kg_per_acre=sop_kg,
                            bags_label=_format_bags(sop_kg, 25.0, resolved_lang),
                            timing=t_kno3,
                            nutrient_supplied=f"K₂O: {rem_k} kg/ac",
                        )
                    )
            else:
                sop_kg = round(req_k2o / 0.50, 1)
                t_sop = (
                    "फळांची गुणवत्ता व वजन वाढवण्यासाठी ठिबकद्वारे द्या" if resolved_lang == "mr"
                    else ("फलों की गुणवत्ता बढ़ाने हेतु ड्रिप से दें" if resolved_lang == "hi"
                    else "Apply via drip for fruit size & TSS quality")
                )
                fertilizer_plan.append(
                    FertilizerDose(
                        fertilizer="00:00:50 (SOP - Sulphate of Potash)",
                        quantity_kg_per_acre=sop_kg,
                        bags_label=_format_bags(sop_kg, 25.0, resolved_lang),
                        timing=t_sop,
                        nutrient_supplied=f"K₂O: {req_k2o} kg/ac",
                    )
                )
        if req_n >= 2.0:
            urea_kg = round(req_n / 0.46, 1)
            t_u = (
                "ठिबकद्वारे २ समान हप्त्यांत द्या" if resolved_lang == "mr"
                else ("ड्रिप से 2 समान किस्तों में दें" if resolved_lang == "hi"
                else "Split into 2 drip/top-dress applications")
            )
            fertilizer_plan.append(
                FertilizerDose(
                    fertilizer="Urea (46% N)",
                    quantity_kg_per_acre=urea_kg,
                    bags_label=_format_bags(urea_kg, 45.0, resolved_lang),
                    timing=t_u,
                    nutrient_supplied=f"N: {req_n} kg/ac",
                )
            )
    else:
        # Standard Basal / Vegetative Soil Application using DAP/SSP + Urea + MOP/SOP
        if req_p2o5 >= 2.0:
            if crop_key in ("soybean", "groundnut", "onion", "chickpea"):
                # SSP supplies Phosphorus + Calcium + Sulphur (ideal for oilseeds/pulses/onion)
                ssp_kg = round(req_p2o5 / 0.16, 1)
                t_ssp = (
                    "लागवडीवेळी किंवा पेरणीच्या सरीमध्ये मातीत मिसळा" if resolved_lang == "mr"
                    else ("बुवाई के समय मिट्टी में मिलाएं" if resolved_lang == "hi"
                    else "Basal soil incorporation at sowing/planting")
                )
                fertilizer_plan.append(
                    FertilizerDose(
                        fertilizer="SSP - Single Super Phosphate (16% P₂O₅ + 11% S)",
                        quantity_kg_per_acre=ssp_kg,
                        bags_label=_format_bags(ssp_kg, 50.0, resolved_lang),
                        timing=t_ssp,
                        nutrient_supplied=f"P₂O₅: {req_p2o5} kg/ac",
                    )
                )
            else:
                dap_kg = round(req_p2o5 / 0.46, 1)
                n_from_dap = dap_kg * 0.18
                req_n = max(0.0, round(req_n - n_from_dap, 1))
                t_dap = (
                    "पेरणीवेळी किंवा लागवडीच्या वेळी मुळांच्या भागात द्या" if resolved_lang == "mr"
                    else ("बुवाई के समय जड़ क्षेत्र में बेसल खुराक के रूप में दें" if resolved_lang == "hi"
                    else "Basal placement near root zone at sowing")
                )
                fertilizer_plan.append(
                    FertilizerDose(
                        fertilizer="DAP (18:46:00)",
                        quantity_kg_per_acre=dap_kg,
                        bags_label=_format_bags(dap_kg, 50.0, resolved_lang),
                        timing=t_dap,
                        nutrient_supplied=f"P₂O₅: {req_p2o5} kg/ac + N: {round(n_from_dap,1)} kg/ac",
                    )
                )

        if req_n >= 2.0:
            urea_kg = round(req_n / 0.46, 1)
            t_urea = (
                "ओलावा असताना मुळाजवळ देऊन मातीने झाकून घ्या" if resolved_lang == "mr"
                else ("मिट्टी में पर्याप्त नमी होने पर समान रूप से दें" if resolved_lang == "hi"
                else "Apply in moist soil (avoid broadcasting on dry soil)")
            )
            fertilizer_plan.append(
                FertilizerDose(
                    fertilizer="Urea (46% N)",
                    quantity_kg_per_acre=urea_kg,
                    bags_label=_format_bags(urea_kg, 45.0, resolved_lang),
                    timing=t_urea,
                    nutrient_supplied=f"N: {req_n} kg/ac",
                )
            )

        if req_k2o >= 2.0:
            if chloride_sensitive:
                sop_kg = round(req_k2o / 0.50, 1)
                pot_name = "SOP - Sulphate of Potash (00:00:50)"
                qty = sop_kg
            else:
                mop_kg = round(req_k2o / 0.60, 1)
                pot_name = "MOP - Muriate of Potash (00:00:60)"
                qty = mop_kg
            t_pot = (
                "पेरणीवेळी किंवा माती भर देताना द्या" if resolved_lang == "mr"
                else ("बुवाई या मिट्टी चढ़ाते समय दें" if resolved_lang == "hi"
                else "Apply as basal dose or during earthing-up")
            )
            fertilizer_plan.append(
                FertilizerDose(
                    fertilizer=pot_name,
                    quantity_kg_per_acre=qty,
                    bags_label=_format_bags(qty, 50.0, resolved_lang),
                    timing=t_pot,
                    nutrient_supplied=f"K₂O: {req_k2o} kg/ac",
                )
            )

    if not fertilizer_plan:
        t_org = (
            "जमिनीतील अन्नद्रव्ये पुरेशी आहेत; फक्त सेंद्रिय शेणखत वापरा" if resolved_lang == "mr"
            else ("मिट्टी में पोषक तत्व पर्याप्त हैं; केवल जैविक खाद डालें" if resolved_lang == "hi"
            else "Soil nutrients are sufficient; apply organic FYM/compost only.")
        )
        fertilizer_plan.append(
            FertilizerDose(fertilizer="Well-rotted FYM / Vermicompost", quantity_kg_per_acre=1000.0, timing=t_org)
        )

    n_label = NUTRIENT_NAMES["Nitrogen"][resolved_lang]
    p_label = NUTRIENT_NAMES["Phosphorus"][resolved_lang]
    k_label = NUTRIENT_NAMES["Potassium"][resolved_lang]

    deficit_dict = {
        n_label: DEFICIT_MAP[n_status][resolved_lang],
        p_label: DEFICIT_MAP[p_status][resolved_lang],
        k_label: DEFICIT_MAP[k_status][resolved_lang],
    }

    notes = (
        f"तुमच्या N:{req.nitrogen}, P:{req.phosphorus}, K:{req.potassium} आणि '{req.soil_type}' नुसार ही अचूक मात्रा मोजली आहे."
        if resolved_lang == "mr"
        else (
            f"यह सटीक खुराक आपके मिट्टी के मान (N:{req.nitrogen}, P:{req.phosphorus}, K:{req.potassium}) के आधार पर गणना की गई है।"
            if resolved_lang == "hi"
            else f"Dosage dynamically computed from soil NPK ({req.nitrogen}, {req.phosphorus}, {req.potassium}) using ICAR STCR ratios."
        )
    )

    resp_obj = FertilizerResponse(
        crop=req.crop,
        growth_stage=req.growth_stage,
        input_unit_used=req.input_unit,
        deficit=deficit_dict,
        nutrient_gap_kg_per_acre={"N": req_n, "P2O5": req_p2o5, "K2O": req_k2o},
        fertilizer_plan=fertilizer_plan,
        notes=notes,
    )

    if current_user:
        try:
            fert_meta = json.dumps(
                {
                    "record_kind": "fertilizer",
                    "display_name": req.crop,
                    "growth_stage": req.growth_stage,
                    "soil_type": req.soil_type,
                    "input_unit": req.input_unit,
                    "deficit": deficit_dict,
                    "nutrient_gap_kg_per_acre": {"N": req_n, "P2O5": req_p2o5, "K2O": req_k2o},
                    "fertilizer_plan": [d.model_dump() for d in fertilizer_plan],
                    "agronomic_advice": notes,
                    "lang": resolved_lang,
                },
                ensure_ascii=False,
            )
            f_rec = CropRecommendationRecord(
                user_id=current_user.id,
                district=current_user.district or "Maharashtra",
                season="fertilizer",
                irrigation=req.growth_stage,
                nitrogen=req.nitrogen,
                phosphorus=req.phosphorus,
                potassium=req.potassium,
                top_crop=req.crop,
                confidence_pct=100.0,
                rankings_json="[]",
                notes=fert_meta,
            )
            db.add(f_rec)
            db.commit()
        except Exception:
            db.rollback()

    return resp_obj
