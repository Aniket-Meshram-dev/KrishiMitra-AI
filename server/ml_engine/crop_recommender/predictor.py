import os
import threading
import numpy as np
from typing import Dict, Any, Optional, Tuple
from server.ml_engine.crop_recommender.dataset import CROP_METADATA, MAHARASHTRA_EXTRA_PROFILES
from server.app.core.maharashtra_districts import get_district_meta, resolve_district_key


# Complete 39-Crop ICAR / PDKV / MPKV / NRC-Citrus / BSKKV Agronomic Suitability Bounds
# Format: (N_idx, P_idx, K_idx, Temp_C, Humidity_%, pH, Seasonal_Rain_mm)
BASE_CROP_BOUNDS: Dict[str, Tuple[Tuple[float, float], ...]] = {
    "rice": ((60, 105), (35, 60), (35, 50), (20, 31), (75, 92), (5.0, 7.5), (145, 310)),
    "maize": ((60, 105), (35, 65), (15, 35), (18, 32), (50, 78), (5.5, 7.6), (55, 125)),
    "chickpea": ((20, 60), (50, 85), (65, 95), (15, 27), (20, 55), (5.8, 8.3), (35, 95)),
    "kidneybeans": ((15, 45), (55, 80), (15, 35), (16, 27), (25, 60), (5.5, 7.2), (60, 150)),
    "pigeonpeas": ((15, 55), (40, 80), (15, 45), (20, 35), (35, 75), (5.6, 8.0), (65, 175)),
    "mothbeans": ((10, 45), (30, 60), (15, 35), (24, 36), (35, 68), (5.0, 8.3), (25, 75)),
    "mungbean": ((15, 50), (35, 65), (15, 40), (24, 35), (60, 88), (6.0, 7.8), (35, 85)),
    "blackgram": ((20, 60), (45, 80), (15, 40), (24, 35), (55, 82), (6.0, 7.8), (50, 100)),
    "lentil": ((15, 45), (50, 80), (15, 35), (16, 28), (45, 75), (5.8, 7.8), (35, 75)),
    "pomegranate": ((20, 75), (20, 55), (35, 75), (19, 34), (40, 80), (5.8, 8.0), (45, 115)),
    "banana": ((75, 130), (50, 95), (45, 85), (23, 35), (65, 88), (5.8, 7.8), (75, 150)),
    "mango": ((20, 75), (20, 55), (25, 70), (23, 35), (50, 86), (5.2, 7.6), (80, 260)),
    "grapes": ((20, 75), (90, 150), (140, 210), (16, 33), (55, 86), (5.8, 7.5), (45, 105)),
    "watermelon": ((75, 120), (15, 45), (40, 70), (23, 34), (60, 88), (6.0, 7.5), (30, 75)),
    "muskmelon": ((75, 120), (15, 45), (40, 70), (25, 36), (60, 90), (6.0, 7.5), (20, 50)),
    "apple": ((15, 45), (110, 150), (175, 210), (8, 21), (75, 95), (5.5, 6.8), (95, 140)),
    "orange": ((20, 100), (20, 75), (25, 120), (16, 35), (42, 85), (6.0, 7.8), (65, 145)),
    "papaya": ((35, 85), (40, 75), (40, 75), (23, 36), (62, 92), (6.0, 7.6), (65, 190)),
    "coconut": ((20, 65), (15, 45), (30, 75), (24, 33), (78, 96), (5.2, 7.4), (140, 310)),
    "cotton": ((65, 140), (30, 65), (20, 65), (21, 36), (42, 82), (6.0, 8.2), (60, 125)),
    "jute": ((60, 100), (35, 60), (35, 50), (22, 31), (70, 92), (6.0, 7.5), (140, 220)),
    "coffee": ((80, 120), (15, 45), (25, 40), (19, 27), (55, 78), (5.5, 7.0), (120, 220)),
}
CROP_AGRONOMIC_BOUNDS: Dict[str, Tuple[Tuple[float, float], ...]] = {
    **BASE_CROP_BOUNDS,
    **MAHARASHTRA_EXTRA_PROFILES,
}


def _range_fit(val: float, low: float, high: float, softness: float) -> float:
    """Returns 1.0 when val is inside [low, high], smoothly decaying outside."""
    if low <= val <= high:
        return 1.0
    dist = (low - val) if val < low else (val - high)
    return float(max(0.05, np.exp(-((dist / max(1e-3, softness)) ** 2))))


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


class _NumpyForestModel:
    """Zero-dependency pure-NumPy tree ensemble evaluator (~3 MB RAM vs ~115 MB scikit-learn + joblib)."""

    def __init__(self, npz_path: str):
        with np.load(npz_path, allow_pickle=False) as data:
            self.offsets = data["offsets"]
            self.children_left = data["children_left"]
            self.children_right = data["children_right"]
            self.feature = data["feature"]
            self.threshold = data["threshold"]
            self.leaf_probs = data["leaf_probs"]
            self.classes_ = data["classes"]

    def predict_proba(self, X: np.ndarray) -> np.ndarray:
        n_samples = X.shape[0]
        n_classes = len(self.classes_)
        n_trees = len(self.offsets)
        out = np.zeros((n_samples, n_classes), dtype=np.float64)
        for row_idx in range(n_samples):
            row = X[row_idx]
            acc = out[row_idx]
            for offset in self.offsets:
                o = int(offset)
                idx = o
                while True:
                    f = int(self.feature[idx])
                    if f < 0:
                        acc += self.leaf_probs[idx]
                        break
                    if row[f] <= self.threshold[idx]:
                        idx = o + int(self.children_left[idx])
                    else:
                        idx = o + int(self.children_right[idx])
            acc /= max(1, n_trees)
        return out


class CropPredictor:
    def __init__(self, model_path: str = None):
        if model_path is None:
            base_dir = os.path.dirname(__file__)
            model_path = os.path.join(base_dir, "crop_model.joblib")
        self.model_path = model_path
        self.npz_path = (
            f"{model_path[:-7]}.npz"
            if model_path.endswith(".joblib")
            else os.path.join(os.path.dirname(model_path), "crop_model.npz")
        )
        self.model = None
        self._load_attempted = False
        self._load_lock = threading.Lock()

    def _load_model(self):
        if self._load_attempted:
            return
        with self._load_lock:
            if self._load_attempted:
                return
            self._load_attempted = True
            if os.path.exists(self.npz_path):
                try:
                    self.model = _NumpyForestModel(self.npz_path)
                    return
                except Exception as e:
                    print(f"Warning: Failed to load compact crop NPZ model: {e}")
                    self.model = None
            if os.path.exists(self.model_path):
                try:
                    import joblib
                    self.model = joblib.load(self.model_path)
                except Exception as e:
                    print(f"Warning: Failed to load crop model: {e}")
                    self.model = None
            else:
                self.model = None

    # Crops requiring assured irrigation (unsuitable for purely rainfed dryland)
    HIGH_WATER_CROPS = {
        "sugarcane", "banana", "rice", "papaya", "jute",
        "watermelon", "muskmelon", "grapes", "coconut", "strawberry", "ginger",
    }

    def _crop_matches_constraints(
        self, crop_name: str, season: Optional[str], irrigation: Optional[str], temp: float
    ) -> bool:
        # Temperate exclusion: avoid recommending chill-hour apples / cool strawberries in hot tropical plains
        if crop_name == "apple" and temp > 22.0 and (season or irrigation):
            return False
        if crop_name == "strawberry" and temp > 26.5 and (season or irrigation):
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

    def _compute_soil_climate_fit(
        self, crop_name: str, n: float, p: float, k: float, temp: float, humidity: float, ph: float, rainfall: float
    ) -> float:
        bounds = CROP_AGRONOMIC_BOUNDS.get(crop_name)
        if not bounds:
            return 0.45
        (n_lo, n_hi), (p_lo, p_hi), (k_lo, k_hi), (t_lo, t_hi), (h_lo, h_hi), (ph_lo, ph_hi), (r_lo, r_hi) = bounds
        ph_fit = _range_fit(ph, ph_lo, ph_hi, 0.9)
        t_fit = _range_fit(temp, t_lo, t_hi, 5.5)
        r_fit = _range_fit(rainfall, r_lo, r_hi, max(35.0, (r_hi - r_lo) * 0.7))
        h_fit = _range_fit(humidity, h_lo, h_hi, 22.0)
        n_fit = _range_fit(n, n_lo, n_hi, 40.0)
        p_fit = _range_fit(p, p_lo, p_hi, 35.0)
        k_fit = _range_fit(k, k_lo, k_hi, 50.0)
        npk_avg = (n_fit + p_fit + k_fit) / 3.0
        # Physical soil pH + Temp + Rain act as real agronomic gates (NPK can be balanced with fertilizer)
        return float(ph_fit * t_fit * r_fit * (0.45 + 0.55 * (0.65 * npk_avg + 0.35 * h_fit)))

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
        district: Optional[str] = None,
    ) -> Dict[str, Any]:
        features = np.array([[n, p, k, temp, humidity, ph, rainfall]], dtype=np.float32)

        dist_key = resolve_district_key(district) if district else None
        dist_meta = get_district_meta(district)[1] if dist_key else None
        primary_set = set(dist_meta.get("primary_crops", [])) if dist_meta else set()
        secondary_set = set(dist_meta.get("secondary_crops", [])) if dist_meta else set()
        dist_loc = dist_meta.get(lang, dist_meta["name"]) if dist_meta else None
        agro_zone_loc = (dist_meta.get("agro_zone") or {}).get(lang) if dist_meta else None
        dom_soil_loc = (dist_meta.get("dominant_soil") or {}).get(lang) if dist_meta else None

        if not self._load_attempted:
            self._load_model()

        if self.model is not None:
            raw_probs = np.array(self.model.predict_proba(features)[0], dtype=np.float64)
            classes = self.model.classes_

            # Apply seasonal & irrigation feasibility mask if farmer selected constraints
            constraint_mask = np.ones(len(classes), dtype=np.float64)
            if (season and season.lower() not in ("", "all")) or (irrigation and irrigation.lower() not in ("", "all")):
                constraint_mask = np.array(
                    [1.0 if self._crop_matches_constraints(str(c), season, irrigation, temp) else 0.0 for c in classes],
                    dtype=np.float64,
                )
                if float((raw_probs * constraint_mask).sum()) <= 1e-6:
                    constraint_mask = np.array(
                        [
                            1.0
                            if not (irrigation and irrigation.lower() == "rainfed" and str(c) in self.HIGH_WATER_CROPS)
                            else 0.0
                            for c in classes
                        ],
                        dtype=np.float64,
                    )

            regional_tiers: Dict[str, str] = {}
            if dist_meta:
                # 3-Layer Hybrid Agronomic Score:
                # Trained ML + Verified Soil/Climate Physics Gate + Regional Agro-Climatic Fit
                hybrid_scores = np.zeros(len(classes), dtype=np.float64)
                for idx, c in enumerate(classes):
                    cname = str(c)
                    if constraint_mask[idx] <= 0.0:
                        regional_tiers[cname] = "excluded"
                        continue
                    soil_fit = self._compute_soil_climate_fit(cname, n, p, k, temp, humidity, ph, rainfall)
                    ml_boosted = float(min(1.0, raw_probs[idx] * 3.0))
                    base_suit = 0.25 * ml_boosted + 0.75 * soil_fit
                    if cname in primary_set:
                        tier = "primary"
                        # Genuine soil-safety gate: regional bonus only applies if soil/climate actually fits!
                        factor = 1.18 if soil_fit >= 0.42 else 0.78
                    elif cname in secondary_set:
                        tier = "secondary"
                        factor = 1.04 if soil_fit >= 0.42 else 0.75
                    else:
                        tier = "general"
                        factor = 0.62
                    regional_tiers[cname] = tier
                    hybrid_scores[idx] = min(0.95, base_suit * factor)
                probabilities = hybrid_scores
            else:
                masked_probs = raw_probs * constraint_mask
                probabilities = (masked_probs / masked_probs.sum()) if float(masked_probs.sum()) > 1e-6 else raw_probs

            ranked_indices = np.argsort(probabilities)[::-1]

            top_crop = str(classes[ranked_indices[0]])
            top_prob = float(probabilities[ranked_indices[0]])

            def _match_reason(crop_name: str, tier: Optional[str]) -> Optional[str]:
                if not dist_loc or not tier:
                    return None
                if tier == "primary":
                    if lang == "mr":
                        return f"{dist_loc} मुख्य कृषी झोन + माती जुळणी"
                    if lang == "hi":
                        return f"{dist_loc} प्रमुख कृषि क्षेत्र + मिट्टी मिलान"
                    return f"{dist_loc} Primary Agro-Zone + Soil Match"
                if tier == "secondary":
                    if lang == "mr":
                        return f"{dist_loc} अनुकूल पीक + माती जुळणी"
                    if lang == "hi":
                        return f"{dist_loc} उपयुक्त फसल + मिट्टी मिलान"
                    return f"{dist_loc} Adapted Crop + Soil Match"
                if lang == "mr":
                    return "माती व हवामान गुणोत्तर"
                if lang == "hi":
                    return "मिट्टी व जलवायु मिलान"
                return "Soil & Climate Match"

            rankings = []
            for idx in ranked_indices[:5]:
                crop_name = str(classes[idx])
                prob = float(probabilities[idx])
                if prob <= 0.0:
                    continue
                r_tier = regional_tiers.get(crop_name)
                rankings.append({
                    "crop": crop_name,
                    "displayName": _get_crop_name(crop_name, lang),
                    "probability": round(prob, 4),
                    "season": _get_crop_field(crop_name, "season", lang, ""),
                    "duration": _get_crop_field(crop_name, "duration", lang, ""),
                    "ideal_soil": _get_crop_field(crop_name, "soil", lang, ""),
                    "major_districts": _get_crop_field(crop_name, "major_districts", lang, ""),
                    "regional_tier": r_tier,
                    "match_reason": _match_reason(crop_name, r_tier),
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

            zone_note_mr = f" ({dist_loc} · {agro_zone_loc})" if dist_loc and agro_zone_loc else ""
            zone_note_hi = f" ({dist_loc} · {agro_zone_loc})" if dist_loc and agro_zone_loc else ""
            zone_note_en = f" in {dist_loc} ({agro_zone_loc})" if dist_loc and agro_zone_loc else ""

            if lang == "hi":
                advice = (
                    f"आपकी मिट्टी (N:{n}, P:{p}, K:{k}, pH:{ph}) और मौसम (तापमान:{temp}°C, नमी:{humidity}%, वर्षा:{rainfall}mm){zone_note_hi}{filter_tag} "
                    f"के आधार पर '{top_disp}' ({crop_season}, अवधि: {duration}) की खेती सबसे उपयुक्त है। "
                    f"उपयुक्त मिट्टी: {ideal_soil}। प्रमुख जिले: {districts}।"
                )
            elif lang == "en":
                advice = (
                    f"Based on your soil nutrients (N:{n}, P:{p}, K:{k}, pH:{ph}) and climate ({temp}°C, {humidity}% RH, {rainfall}mm rain){zone_note_en}{filter_tag}, "
                    f"{top_disp} ({crop_season}, {duration}) is best suited. Ideal soil: {ideal_soil}. Key districts: {districts}."
                )
            else:
                advice = (
                    f"तुमच्या मातीतील घटक (N:{n}, P:{p}, K:{k}, pH:{ph}) आणि हवामानानुसार ({temp}°C, आर्द्रता:{humidity}%, पाऊस:{rainfall}mm){zone_note_mr}{filter_tag} "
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
                "district": dist_loc,
                "agro_zone": agro_zone_loc,
                "dominant_soil": dom_soil_loc,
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
