import os
import joblib
import numpy as np
from typing import Dict, Any, Optional
from server.ml_engine.crop_recommender.dataset import CROP_METADATA


def _get_crop_name(crop_key: str, lang: str) -> str:
    meta = CROP_METADATA.get(crop_key, {})
    names = meta.get("names", {})
    return names.get(lang) or meta.get("displayName") or crop_key.title()


def _get_crop_field(crop_key: str, field: str, lang: str, default: str = "") -> str:
    meta = CROP_METADATA.get(crop_key, {})
    val = meta.get(field, {})
    if isinstance(val, dict):
        return val.get(lang) or val.get("en") or default
    return str(val) if val else default


class CropPredictor:
    def __init__(self, model_path: str = None):
        if model_path is None:
            base_dir = os.path.dirname(__file__)
            model_path = os.path.join(base_dir, "crop_model.joblib")
        self.model_path = model_path
        self.model = None
        self._load_model()

    def _load_model(self):
        if os.path.exists(self.model_path):
            try:
                self.model = joblib.load(self.model_path)
            except Exception as e:
                print(f"Warning: Failed to load crop model: {e}")
                self.model = None
        else:
            self.model = None

    # Crops requiring assured irrigation (unsuitable for purely rainfed dryland)
    HIGH_WATER_CROPS = {"sugarcane", "banana", "rice", "papaya", "jute", "watermelon", "muskmelon", "grapes", "coconut"}

    def _crop_matches_constraints(
        self, crop_name: str, season: Optional[str], irrigation: Optional[str], temp: float
    ) -> bool:
        # Temperate exclusion: avoid recommending chill-hour apples in tropical Maharashtra heat (>22C)
        if crop_name == "apple" and temp > 22.0 and (season or irrigation):
            return False

        if irrigation and irrigation.lower() == "rainfed" and crop_name in self.HIGH_WATER_CROPS:
            return False

        if season and season.lower() not in ("", "all"):
            s_target = season.lower().strip()
            s_meta = _get_crop_field(crop_name, "season", "en", "").lower()
            if "all season" in s_meta or "annual" in s_meta or "perennial" in s_meta or "bahar" in s_meta:
                return True
            if s_target not in s_meta:
                return False

        return True

    def predict(
        self,
        n: float,
        p: float,
        k: float,
        temp: float,
        humidity: float,
        ph: float,
        rainfall: float,
        lang: str = "mr",
        season: Optional[str] = None,
        irrigation: Optional[str] = None,
    ) -> Dict[str, Any]:
        features = np.array([[n, p, k, temp, humidity, ph, rainfall]], dtype=np.float32)

        if self.model is not None:
            raw_probs = np.array(self.model.predict_proba(features)[0], dtype=np.float64)
            classes = self.model.classes_

            # Apply seasonal & irrigation feasibility mask if farmer selected constraints
            if (season and season.lower() not in ("", "all")) or (irrigation and irrigation.lower() not in ("", "all")):
                mask = np.array(
                    [1.0 if self._crop_matches_constraints(str(c), season, irrigation, temp) else 0.0 for c in classes],
                    dtype=np.float64,
                )
                masked_probs = raw_probs * mask
                if float(masked_probs.sum()) > 1e-6:
                    probabilities = masked_probs / masked_probs.sum()
                else:
                    # Relax season while preserving rainfed safety if exact intersection was too strict
                    fallback_mask = np.array(
                        [
                            1.0
                            if not (irrigation and irrigation.lower() == "rainfed" and str(c) in self.HIGH_WATER_CROPS)
                            else 0.0
                            for c in classes
                        ],
                        dtype=np.float64,
                    )
                    mp2 = raw_probs * fallback_mask
                    probabilities = (mp2 / mp2.sum()) if float(mp2.sum()) > 1e-6 else raw_probs
            else:
                probabilities = raw_probs

            ranked_indices = np.argsort(probabilities)[::-1]

            top_crop = str(classes[ranked_indices[0]])
            top_prob = float(probabilities[ranked_indices[0]])

            rankings = []
            for idx in ranked_indices[:5]:
                crop_name = str(classes[idx])
                prob = float(probabilities[idx])
                if prob <= 0.0:
                    continue
                rankings.append({
                    "crop": crop_name,
                    "displayName": _get_crop_name(crop_name, lang),
                    "probability": round(prob, 4),
                    "season": _get_crop_field(crop_name, "season", lang, ""),
                    "duration": _get_crop_field(crop_name, "duration", lang, ""),
                    "ideal_soil": _get_crop_field(crop_name, "soil", lang, ""),
                    "major_districts": _get_crop_field(crop_name, "major_districts", lang, ""),
                })

            top_disp = _get_crop_name(top_crop, lang)
            ideal_soil = _get_crop_field(top_crop, "soil", lang, "Loamy")
            crop_season = _get_crop_field(top_crop, "season", lang, "")
            duration = _get_crop_field(top_crop, "duration", lang, "")
            districts = _get_crop_field(top_crop, "major_districts", lang, "Maharashtra")

            filter_tag = ""
            if (season and season.lower() not in ("", "all")) or (irrigation and irrigation.lower() not in ("", "all")):
                parts = [p_val for p_val in (season, irrigation) if p_val and p_val.lower() != "all"]
                filter_tag = f" [{' / '.join(parts)}]"

            if lang == "hi":
                advice = (
                    f"आपकी मिट्टी (N:{n}, P:{p}, K:{k}, pH:{ph}) और मौसम (तापमान:{temp}°C, नमी:{humidity}%, वर्षा:{rainfall}mm){filter_tag} "
                    f"के आधार पर '{top_disp}' ({crop_season}, अवधि: {duration}) की खेती सबसे उपयुक्त है। "
                    f"उपयुक्त मिट्टी: {ideal_soil}। प्रमुख जिले: {districts}।"
                )
            elif lang == "en":
                advice = (
                    f"Based on your soil nutrients (N:{n}, P:{p}, K:{k}, pH:{ph}) and climate ({temp}°C, {humidity}% RH, {rainfall}mm rain){filter_tag}, "
                    f"{top_disp} ({crop_season}, {duration}) is best suited. Ideal soil: {ideal_soil}. Key districts: {districts}."
                )
            else:
                advice = (
                    f"तुमच्या मातीतील घटक (N:{n}, P:{p}, K:{k}, pH:{ph}) आणि हवामानानुसार ({temp}°C, आर्द्रता:{humidity}%, पाऊस:{rainfall}mm){filter_tag} "
                    f"'{top_disp}' ({crop_season}, कालावधी: {duration}) पिकाची लागवड सर्वोत्तम आहे. "
                    f"योग्य जमीन: {ideal_soil}. प्रमुख जिल्हे: {districts}."
                )

            return {
                "top_crop": top_crop,
                "display_name": top_disp,
                "confidence": round(top_prob, 4),
                "season": crop_season,
                "duration": duration,
                "ideal_soil": ideal_soil,
                "major_districts": districts,
                "rankings": rankings,
                "agronomic_advice": advice,
            }

        return self._heuristic_fallback(n, p, k, temp, humidity, ph, rainfall, lang=lang)

    def _heuristic_fallback(
        self, n: float, p: float, k: float, temp: float, humidity: float, ph: float, rainfall: float, lang: str = "mr"
    ) -> Dict[str, Any]:
        if k > 120 and p > 80:
            top_crop = "grapes"
        elif n > 80 and rainfall < 120:
            top_crop = "cotton"
        elif n > 60 and rainfall > 70:
            top_crop = "maize"
        elif rainfall > 90 and temp > 25:
            top_crop = "banana"
        else:
            top_crop = "chickpea"

        top_disp = _get_crop_name(top_crop, lang)
        return {
            "top_crop": top_crop,
            "display_name": top_disp,
            "confidence": 0.85,
            "season": _get_crop_field(top_crop, "season", lang, ""),
            "duration": _get_crop_field(top_crop, "duration", lang, ""),
            "ideal_soil": _get_crop_field(top_crop, "soil", lang, ""),
            "major_districts": _get_crop_field(top_crop, "major_districts", lang, ""),
            "rankings": [
                {"crop": top_crop, "displayName": top_disp, "probability": 0.85},
                {"crop": "maize", "displayName": _get_crop_name("maize", lang), "probability": 0.10},
                {"crop": "cotton", "displayName": _get_crop_name("cotton", lang), "probability": 0.05},
            ],
            "agronomic_advice": f"Estimated suitability: {top_disp}",
        }


crop_predictor = CropPredictor()
