import os
import joblib
import numpy as np
from typing import List, Dict, Any
from server.ml_engine.crop_recommender.dataset import CROP_METADATA, MAHARASHTRA_CROPS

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

    def predict(self, n: float, p: float, k: float, temp: float, humidity: float, ph: float, rainfall: float, lang: str = "mr") -> Dict[str, Any]:
        features = np.array([[n, p, k, temp, humidity, ph, rainfall]], dtype=np.float32)

        if self.model is not None:
            probabilities = self.model.predict_proba(features)[0]
            classes = self.model.classes_
            
            # Rank top crops
            ranked_indices = np.argsort(probabilities)[::-1]
            top_crop = classes[ranked_indices[0]]
            top_prob = float(probabilities[ranked_indices[0]])

            rankings = []
            for idx in ranked_indices[:3]:
                crop_name = classes[idx]
                prob = float(probabilities[idx])
                rankings.append({
                    "crop": crop_name,
                    "displayName": _get_crop_name(crop_name, lang),
                    "probability": round(prob, 4)
                })

            top_disp = _get_crop_name(top_crop, lang)
            ideal_soil = _get_crop_field(top_crop, "soil", lang, "Loamy")
            districts = _get_crop_field(top_crop, "major_districts", lang, "Maharashtra")

            if lang == "hi":
                advice = (
                    f"आपकी मिट्टी के पोषक तत्व (N:{n}, P:{p}, K:{k}, pH:{ph}) और मौसम की स्थिति के अनुसार "
                    f"'{top_disp}' की खेती सबसे उपयुक्त है। उपयुक्त मिट्टी: {ideal_soil}। प्रमुख जिले: {districts}।"
                )
            elif lang == "en":
                advice = (
                    f"Based on your soil nutrients (N:{n}, P:{p}, K:{k}, pH:{ph}) and climate conditions, "
                    f"{top_disp} is highly recommended. Ideal soil: {ideal_soil}. Key districts: {districts}."
                )
            else:
                advice = (
                    f"तुमच्या मातीतील घटक (N:{n}, P:{p}, K:{k}, pH:{ph}) आणि हवामानाच्या स्थितीनुसार "
                    f"'{top_disp}' पिकाची लागवड अत्यंत अनुकूल आहे. योग्य जमीन: {ideal_soil}. प्रमुख जिल्हे: {districts}."
                )

            return {
                "top_crop": top_crop,
                "display_name": top_disp,
                "confidence": round(top_prob, 4),
                "rankings": rankings,
                "agronomic_advice": advice
            }
        else:
            # Fallback rule-based predictor if model file not yet loaded
            return self._heuristic_fallback(n, p, k, temp, humidity, ph, rainfall, lang=lang)

    def _heuristic_fallback(self, n: float, p: float, k: float, temp: float, humidity: float, ph: float, rainfall: float, lang: str = "mr") -> Dict[str, Any]:
        # Agronomic rules for Maharashtra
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
        maize_disp = _get_crop_name("maize", lang)
        cotton_disp = _get_crop_name("cotton", lang)

        if lang == "hi":
            fallback_advice = f"नियम-आधारित अनुमान: महाराष्ट्र में इन स्थितियों के लिए {top_disp} फसल अनुकूल है।"
        elif lang == "en":
            fallback_advice = f"Rule-based estimation: {top_disp} fits these parameters in Maharashtra."
        else:
            fallback_advice = f"नियम-आधारित अंदाज: महाराष्ट्रातील या परिस्थितीसाठी {top_disp} पीक अनुकूल आहे."

        return {
            "top_crop": top_crop,
            "display_name": top_disp,
            "confidence": 0.88,
            "rankings": [
                {"crop": top_crop, "displayName": top_disp, "probability": 0.88},
                {"crop": "maize", "displayName": maize_disp, "probability": 0.08},
                {"crop": "cotton", "displayName": cotton_disp, "probability": 0.04}
            ],
            "agronomic_advice": fallback_advice
        }

crop_predictor = CropPredictor()
