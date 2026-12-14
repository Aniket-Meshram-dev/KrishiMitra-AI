import base64
import ctypes
import gc
import io
import json
import os
import re
import threading
import time
from typing import Dict, Any, Optional, Tuple, List
import numpy as np
from PIL import Image
from server.app.core.config import settings
from server.app.core.maharashtra_districts import get_district_meta
from server.ml_engine.crop_recommender.predictor import crop_predictor

_LOW_MEM_CLOUD = os.getenv("USE_ONNX_RUNTIME", "").lower() in ("1", "true", "yes")


def _trim_process_memory() -> None:
    gc.collect()
    try:
        ctypes.CDLL("libc.so.6").malloc_trim(0)
    except Exception:
        pass


_DISTRICT_WEATHER_CACHE: Dict[str, Tuple[float, float, float]] = {}
_DISTRICT_WEATHER_LOCK = threading.Lock()
_DISTRICT_WEATHER_TTL_SEC = 900.0  # 15 minutes


def _get_district_weather(meta: Dict[str, Any]) -> Tuple[float, float]:
    """Fetch district (temp_c, relative_humidity) from Open-Meteo with a 15-minute in-memory TTL cache."""
    cache_key = f"{round(float(meta.get('lat', 19.75)), 3)}:{round(float(meta.get('lon', 75.71)), 3)}"
    now = time.monotonic()
    with _DISTRICT_WEATHER_LOCK:
        cached = _DISTRICT_WEATHER_CACHE.get(cache_key)
        if cached and cached[2] > now:
            return cached[0], cached[1]

    temp = 27.0
    humidity = 65.0
    fetched_live = False
    try:
        import httpx
        w_url = (
            f"https://api.open-meteo.com/v1/forecast?"
            f"latitude={meta['lat']}&longitude={meta['lon']}&"
            f"current=temperature_2m,relative_humidity_2m"
        )
        r = httpx.get(w_url, timeout=2.0)
        if r.status_code == 200:
            cur = r.json().get("current", {})
            if cur.get("temperature_2m") is not None:
                temp = round(float(cur["temperature_2m"]), 1)
                fetched_live = True
            if cur.get("relative_humidity_2m") is not None:
                humidity = float(cur["relative_humidity_2m"])
                fetched_live = True
    except Exception:
        pass

    if fetched_live:
        with _DISTRICT_WEATHER_LOCK:
            _DISTRICT_WEATHER_CACHE[cache_key] = (temp, humidity, time.monotonic() + _DISTRICT_WEATHER_TTL_SEC)
    return temp, humidity


class SoilCardParser:
    def __init__(self):
        self._rapid_ocr = None
        self._ocr_init_attempted = False
        self._ocr_lock = threading.Lock()

    def _get_rapid_ocr(self):
        if not self._ocr_init_attempted:
            self._ocr_init_attempted = True
            try:
                from rapidocr_onnxruntime import RapidOCR
                self._rapid_ocr = RapidOCR(
                    intra_op_num_threads=1,
                    inter_op_num_threads=1,
                    use_cls=False,
                    rec_batch_num=1,
                )
            except Exception:
                self._rapid_ocr = None
        return self._rapid_ocr

    def _run_rapid_ocr(self, image_bytes: bytes) -> Tuple[bool, str]:
        with self._ocr_lock:
            ocr = self._get_rapid_ocr()
            if ocr is None:
                return False, ""
            try:
                import cv2
                np_arr = np.frombuffer(image_bytes, dtype=np.uint8)
                img = cv2.imdecode(np_arr, cv2.IMREAD_COLOR)
                if img is None:
                    pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
                    pil_img.thumbnail((960, 960), Image.Resampling.BILINEAR)
                    img = np.array(pil_img)[:, :, ::-1]

                # Normalize resolution to [640, 800] max dimension: sharp enough for digits, fast on 0.1 vCPU
                h, w = img.shape[:2]
                max_dim = max(h, w)
                if max_dim > 800:
                    scale = 800.0 / max_dim
                    img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_AREA)
                elif max_dim < 640:
                    scale = 640.0 / max_dim
                    img = cv2.resize(img, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)

                result, _ = ocr(img)
                if not result:
                    return True, ""
                lines = [item[1] for item in result if len(item) >= 2 and item[1]]
                return True, "\n".join(lines)
            except Exception:
                return False, ""
            finally:
                if _LOW_MEM_CLOUD and self._rapid_ocr is not None:
                    self._rapid_ocr = None
                    self._ocr_init_attempted = False
                    _trim_process_memory()

    @staticmethod
    def _is_non_blank_image(image_bytes: bytes) -> bool:
        try:
            thumb = Image.open(io.BytesIO(image_bytes))
            thumb.draft("RGB", (256, 256))
            thumb = thumb.convert("RGB")
            thumb.thumbnail((256, 256), Image.Resampling.BILINEAR)
            arr = np.asarray(thumb, dtype=np.float32)
            return float(np.std(arr)) >= 12.0
        except Exception:
            return False

    def _run_gemini_vision_ocr(self, image_bytes: bytes) -> Dict[str, Any]:
        api_key = settings.GEMINI_API_KEY
        if not api_key:
            return {}
        try:
            import httpx
            img = Image.open(io.BytesIO(image_bytes))
            img.draft("RGB", (1024, 1024))
            img = img.convert("RGB")
            img.thumbnail((1024, 1024), Image.Resampling.BILINEAR)
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=85)
            b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

            prompt = (
                "You are reading an Indian Soil Health Card (English, Marathi, or Hindi). "
                "If this image is NOT a Soil Health Card or soil lab report (e.g. blank image, leaf, random object), "
                "return ONLY JSON: {\"is_soil_card\": false}. "
                "Otherwise return ONLY JSON with numeric values found on the card (use null if a field is not visible): "
                "{\"is_soil_card\": true, \"card_number\": string|null, "
                "\"nitrogen_kg_ha\": number|null, \"phosphorus_kg_ha\": number|null, \"potassium_kg_ha\": number|null, "
                "\"ph\": number|null, \"ec\": number|null, \"organic_carbon_percent\": number|null, "
                "\"sulphur_ppm\": number|null, \"zinc_ppm\": number|null, \"iron_ppm\": number|null, \"boron_ppm\": number|null}."
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={api_key}"
            payload = {
                "contents": [
                    {
                        "parts": [
                            {"text": prompt},
                            {"inline_data": {"mime_type": "image/jpeg", "data": b64}},
                        ]
                    }
                ],
                "generationConfig": {"temperature": 0.0, "responseMimeType": "application/json"},
            }
            resp = httpx.post(url, json=payload, timeout=9.0)
            if resp.status_code != 200:
                return {}
            data = resp.json()
            text = data["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(text)
            if isinstance(parsed, list) and parsed:
                parsed = parsed[0]
            if not isinstance(parsed, dict):
                return {}
            if parsed.get("is_soil_card") is False:
                return {"_not_soil_card": True}
            if not parsed.get("is_soil_card"):
                return {}
            return parsed
        except Exception:
            return {}

    def parse_image(self, image_bytes: bytes, lang: str = "mr", district: str = "Nashik") -> Dict[str, Any]:
        """
        Parses Soil Health Card image using Gemini Vision OCR first (fast, zero local CPU/RAM spike
        on tabular cards) with RapidOCR (ONNX, offline) fallback.
        Never fabricates baseline readings for unreadable/blank images.
        """
        smart_reader_lbl = (
            "स्मार्ट मृदा कार्ड वाचन"
            if lang == "mr"
            else ("स्मार्ट मृदा कार्ड रीडर" if lang == "hi" else "Smart Soil Card Scan")
        )
        ocr_engine_used = smart_reader_lbl
        extracted: Dict[str, float] = {}
        detected_card_no: Optional[str] = None
        ocr_available = False
        explicit_non_card = False

        def _has_essential(vals: Dict[str, float]) -> bool:
            return (
                (
                    vals.get("nitrogen_kg_ha") is not None
                    or vals.get("phosphorus_kg_ha") is not None
                    or vals.get("potassium_kg_ha") is not None
                )
                and vals.get("ph") is not None
            )

        is_non_blank = self._is_non_blank_image(image_bytes)

        # 1. Primary cloud path: Gemini Vision OCR (handles multi-column tabular cards in ~1-2s without CPU spikes)
        if is_non_blank and settings.GEMINI_API_KEY:
            gem = self._run_gemini_vision_ocr(image_bytes)
            if gem.get("_not_soil_card"):
                explicit_non_card = True
                ocr_available = True
            elif gem:
                for key in (
                    "nitrogen_kg_ha",
                    "phosphorus_kg_ha",
                    "potassium_kg_ha",
                    "ph",
                    "ec",
                    "organic_carbon_percent",
                    "sulphur_ppm",
                    "zinc_ppm",
                    "iron_ppm",
                    "boron_ppm",
                ):
                    if gem.get(key) is not None:
                        try:
                            extracted[key] = float(gem[key])
                        except (ValueError, TypeError):
                            pass
                if gem.get("card_number"):
                    detected_card_no = str(gem["card_number"])
                ocr_available = True

        has_essential = _has_essential(extracted)

        # 2. Offline / API-fallback path: RapidOCR ONNX
        if is_non_blank and not has_essential and not explicit_non_card:
            rapid_ok, raw_text = self._run_rapid_ocr(image_bytes)
            ocr_available = ocr_available or rapid_ok
            rapid_vals = self._extract_from_text(raw_text)
            for key, val in rapid_vals.items():
                extracted.setdefault(key, val)
            if not detected_card_no:
                detected_card_no = self._extract_card_number(raw_text)
            has_essential = _has_essential(extracted)

        if not has_essential:
            msg = (
                "मृदा आरोग्य पत्रिका वाचता आली नाही. कृपया स्पष्ट फोटो अपलोड करा किंवा स्वतः घटक भरा."
                if lang == "mr"
                else (
                    "मृदा स्वास्थ्य कार्ड पढ़ा नहीं जा सका। कृपया स्पष्ट फोटो अपलोड करें या स्वयं मान भरें।"
                    if lang == "hi"
                    else "Could not read the card. Please upload a clearer Soil Health Card photo or enter nutrient values manually."
                )
            )
            return {
                "status": "unreadable",
                "card_number": "Not detected",
                "message": msg,
                "manual_entry_required": True,
                "ocr_available": ocr_available,
                "ocr_engine": ocr_engine_used,
                "soil_health_score": None,
                "health_grade": None,
                "extracted_values": {},
                "example_values": None,
                "soil_rating": {},
                "micronutrient_status": {},
                "recommended_amendments": [],
                "suggested_crops": [],
                "crop_reco_prefill": None,
            }

        return self._build_full_analysis(
            extracted=extracted,
            card_number=detected_card_no or ("MH-SHC-" + str(abs(hash(image_bytes[:20])) % 90000 + 10000)),
            lang=lang,
            district=district,
            ocr_available=True,
            ocr_engine=ocr_engine_used,
        )

    def calculate_analysis(
        self, vals: Dict[str, Any], card_number: str = "Manual Entry", lang: str = "mr", district: str = "Nashik"
    ) -> Dict[str, Any]:
        def _opt_float(k: str) -> Optional[float]:
            v = vals.get(k)
            if v is None or v == "":
                return None
            try:
                return float(v)
            except (ValueError, TypeError):
                return None

        # Only store genuinely entered readings — never inject fake EC/OC defaults
        clean_vals: Dict[str, float] = {}
        for key in (
            "nitrogen_kg_ha",
            "phosphorus_kg_ha",
            "potassium_kg_ha",
            "ph",
            "ec",
            "organic_carbon_percent",
            "sulphur_ppm",
            "zinc_ppm",
            "iron_ppm",
            "boron_ppm",
        ):
            val = _opt_float(key)
            if val is not None:
                clean_vals[key] = val

        calc_lbl = (
            "मृदा परीक्षण विश्लेषण"
            if lang == "mr"
            else ("मृदा स्वास्थ्य विश्लेषण" if lang == "hi" else "Soil Health Lab Analysis")
        )
        return self._build_full_analysis(
            extracted=clean_vals,
            card_number=card_number,
            lang=lang,
            district=district,
            ocr_available=False,
            ocr_engine=calc_lbl,
        )

    def _build_full_analysis(
        self,
        extracted: Dict[str, float],
        card_number: str,
        lang: str,
        district: str,
        ocr_available: bool,
        ocr_engine: str,
    ) -> Dict[str, Any]:
        rating = self._calculate_ratings(extracted, lang=lang)
        micro_status = self._calculate_micronutrient_status(extracted, lang=lang)
        score, grade, breakdown = self._calculate_health_score(extracted, lang=lang)
        amendments = self._generate_amendments(extracted, lang=lang)
        suggested_crops, prefill = self._suggest_crops_dynamically(extracted, district=district, lang=lang)
        _, meta = get_district_meta(district)
        agro_zone = (meta.get("agro_zone") or {}).get(lang)
        dominant_soil = (meta.get("dominant_soil") or {}).get(lang)

        msg = (
            "माती परीक्षण घटकांचे विश्लेषण यशस्वी."
            if lang == "mr"
            else (
                "मृदा स्वास्थ्य कार्ड का विश्लेषण सफल।"
                if lang == "hi"
                else "Soil Health analysis completed successfully."
            )
        )
        return {
            "status": "success",
            "card_number": card_number,
            "message": msg,
            "manual_entry_required": False,
            "ocr_available": ocr_available,
            "ocr_engine": ocr_engine,
            "soil_health_score": score,
            "health_grade": grade,
            "score_breakdown": breakdown,
            "extracted_values": extracted,
            "example_values": None,
            "soil_rating": rating,
            "micronutrient_status": micro_status,
            "recommended_amendments": amendments,
            "suggested_crops": suggested_crops,
            "agro_zone": agro_zone,
            "dominant_soil": dominant_soil,
            "crop_reco_prefill": prefill,
        }

    @staticmethod
    def _normalize_digits(text: str) -> str:
        dev_map = str.maketrans("०१२३४५६७८९", "0123456789")
        return text.translate(dev_map)

    def _extract_card_number(self, text: str) -> Optional[str]:
        if not text:
            return None
        norm = self._normalize_digits(text)
        m = re.search(r"\b(?:MH|SHC|IN)[-/A-Z0-9]{4,20}\b", norm, re.IGNORECASE)
        return m.group(0).upper() if m else None

    def _extract_from_text(self, text: str) -> Dict[str, float]:
        if not text:
            return {}
        norm_text = self._normalize_digits(text)
        # Remove chemical subscripts/formulas & dilution ratios so their digits aren't misread as values
        norm_text = re.sub(r"\bP2O5\b", "Phosphorus", norm_text, flags=re.IGNORECASE)
        norm_text = re.sub(r"\bK2O\b", "Potassium", norm_text, flags=re.IGNORECASE)
        norm_text = re.sub(r"\(\s*1\s*:\s*2(?:\.5)?\s*\)", " ", norm_text)
        norm_text = re.sub(r"\b1\s*:\s*2(?:\.5)?\b", " ", norm_text)
        values: Dict[str, float] = {}
        # Allow unit annotations like "(kg/ha)", "(ppm)", "(dS/m)" between label and value
        sep = r"[^0-9.\n]{0,36}?"
        patterns = {
            "nitrogen_kg_ha": (rf"(?:available\s+nitrogen|nitrogen|\bN\b|नत्र|नाइट्रोजन){sep}(\d{{1,3}}(?:\.\d{{1,2}})?)", 10, 900),
            "phosphorus_kg_ha": (rf"(?:available\s+phosphorus|phosphorus|\bP2O5\b|\bP\b|स्फुरद|फास्फोरस){sep}(\d{{1,3}}(?:\.\d{{1,2}})?)", 1, 300),
            "potassium_kg_ha": (rf"(?:available\s+potassium|potassium|\bK2O\b|\bK\b|पालाश|पोटाश){sep}(\d{{1,4}}(?:\.\d{{1,2}})?)", 10, 1200),
            "ph": (rf"(?:\bpH\b|सामू|पीएच){sep}(\d{{1,2}}(?:\.\d{{1,2}})?)", 3.0, 10.5),
            "ec": (rf"(?:\bEC\b|electrical\s+conductivity|क्षारता|विद्युत\s+वाहकता){sep}(\d{{1,2}}(?:\.\d{{1,2}})?)", 0.01, 15.0),
            "organic_carbon_percent": (rf"(?:organic\s+carbon|\bOC\b|सेंद्रिय\s*कर्ब|जैविक\s*कार्बन){sep}(\d{{1}}(?:\.\d{{1,2}})?)", 0.05, 5.0),
            "sulphur_ppm": (rf"(?:sulphur|sulfur|\bS\b|गंधक|सल्फर){sep}(\d{{1,3}}(?:\.\d{{1,2}})?)", 0.5, 200),
            "zinc_ppm": (rf"(?:zinc|\bZn\b|जस्त|जिंक){sep}(\d{{1,2}}(?:\.\d{{1,2}})?)", 0.05, 50),
            "iron_ppm": (rf"(?:iron|\bFe\b|लोह|आयरन){sep}(\d{{1,3}}(?:\.\d{{1,2}})?)", 0.2, 150),
            "boron_ppm": (rf"(?:boron|\bB\b|बोरॉन){sep}(\d{{1,2}}(?:\.\d{{1,2}})?)", 0.05, 25),
        }
        for key, (pat, lo, hi) in patterns.items():
            m = re.search(pat, norm_text, re.IGNORECASE)
            if m:
                try:
                    val = float(m.group(1))
                    if lo <= val <= hi:
                        values[key] = val
                except ValueError:
                    pass
        return values

    def _calculate_health_score(
        self, vals: Dict[str, float], lang: str
    ) -> Tuple[int, str, List[Dict[str, Any]]]:
        earned = 0.0
        possible = 0.0
        breakdown: List[Dict[str, Any]] = []

        labels = {
            "N": {"mr": "नत्र (N)", "hi": "नाइट्रोजन (N)", "en": "Nitrogen (N)"},
            "P": {"mr": "स्फुरद (P)", "hi": "फास्फोरस (P)", "en": "Phosphorus (P)"},
            "K": {"mr": "पालाश (K)", "hi": "पोटाश (K)", "en": "Potassium (K)"},
            "pH": {"mr": "मातीचा सामू (pH)", "hi": "मिट्टी का पीएच (pH)", "en": "Soil pH"},
            "OC": {"mr": "सेंद्रिय कर्ब (OC)", "hi": "जैविक कार्बन (OC)", "en": "Organic Carbon"},
            "EC": {"mr": "क्षारता (EC)", "hi": "लवणता (EC)", "en": "Electrical Conductivity"},
        }

        def _lbl(key: str) -> str:
            return labels[key].get(lang, labels[key]["en"])

        # N (20 pts)
        n = vals.get("nitrogen_kg_ha")
        if n is not None:
            pts = 20.0 if 280 <= n <= 560 else (13.0 if n >= 180 else 7.0)
            st = "optimal" if pts == 20.0 else ("moderate" if pts == 13.0 else "deficient")
            possible += 20.0
            earned += pts
            breakdown.append({"parameter": _lbl("N"), "value": f"{n:g} kg/ha", "earned": pts, "possible": 20.0, "status": st})

        # P (15 pts)
        p = vals.get("phosphorus_kg_ha")
        if p is not None:
            pts = 15.0 if 23 <= p <= 56 else (10.0 if p >= 12 else 5.0)
            st = "optimal" if pts == 15.0 else ("moderate" if pts == 10.0 else "deficient")
            possible += 15.0
            earned += pts
            breakdown.append({"parameter": _lbl("P"), "value": f"{p:g} kg/ha", "earned": pts, "possible": 15.0, "status": st})

        # K (15 pts)
        k = vals.get("potassium_kg_ha")
        if k is not None:
            pts = 15.0 if 140 <= k <= 280 else (12.0 if k > 280 else 6.0)
            st = "optimal" if pts == 15.0 else ("moderate" if pts == 12.0 else "deficient")
            possible += 15.0
            earned += pts
            breakdown.append({"parameter": _lbl("K"), "value": f"{k:g} kg/ha", "earned": pts, "possible": 15.0, "status": st})

        # pH (20 pts)
        ph = vals.get("ph")
        if ph is not None:
            pts = 20.0 if 6.5 <= ph <= 7.5 else (14.0 if 6.0 <= ph <= 8.0 else 6.0)
            st = "optimal" if pts == 20.0 else ("moderate" if pts == 14.0 else "deficient")
            possible += 20.0
            earned += pts
            breakdown.append({"parameter": _lbl("pH"), "value": f"{ph:g}", "earned": pts, "possible": 20.0, "status": st})

        # OC (15 pts)
        oc = vals.get("organic_carbon_percent")
        if oc is not None:
            pts = 15.0 if oc >= 0.75 else (11.0 if oc >= 0.50 else 5.0)
            st = "optimal" if pts == 15.0 else ("moderate" if pts == 11.0 else "deficient")
            possible += 15.0
            earned += pts
            breakdown.append({"parameter": _lbl("OC"), "value": f"{oc:g}%", "earned": pts, "possible": 15.0, "status": st})

        # EC (5 pts)
        ec = vals.get("ec")
        if ec is not None:
            pts = 5.0 if ec <= 1.0 else (3.0 if ec <= 2.0 else 1.0)
            st = "optimal" if pts == 5.0 else ("moderate" if pts == 3.0 else "deficient")
            possible += 5.0
            earned += pts
            breakdown.append({"parameter": _lbl("EC"), "value": f"{ec:g} dS/m", "earned": pts, "possible": 5.0, "status": st})

        # Micronutrients (up to 10 pts)
        micro_thresholds = [
            ("sulphur_ppm", "Sulphur (S)", 10.0),
            ("zinc_ppm", "Zinc (Zn)", 0.6),
            ("iron_ppm", "Iron (Fe)", 4.5),
            ("boron_ppm", "Boron (B)", 0.5),
        ]
        for mk, title, thr in micro_thresholds:
            mv = vals.get(mk)
            if mv is not None:
                pts = 2.5 if mv >= thr else 1.0
                st = "optimal" if pts == 2.5 else "deficient"
                possible += 2.5
                earned += pts
                breakdown.append({"parameter": title, "value": f"{mv:g} ppm", "earned": pts, "possible": 2.5, "status": st})

        score = int(round((earned / possible) * 100)) if possible > 0 else 50
        score = max(10, min(100, score))

        if score >= 82:
            grade = "उत्कृष्ट (Excellent)" if lang == "mr" else ("उत्कृष्ट (Excellent)" if lang == "hi" else "Excellent")
        elif score >= 65:
            grade = "चांगली (Good)" if lang == "mr" else ("अच्छी (Good)" if lang == "hi" else "Good")
        elif score >= 45:
            grade = "मध्यम (Moderate)" if lang == "mr" else ("मध्यम (Moderate)" if lang == "hi" else "Moderate")
        else:
            grade = "सुधारणेची गरज (Needs Attention)" if lang == "mr" else ("सुधार आवश्यक (Needs Attention)" if lang == "hi" else "Needs Attention")
        return score, grade, breakdown

    def _calculate_ratings(self, vals: Dict[str, float], lang: str = "mr") -> Dict[str, str]:
        na_txt = "तपासले नाही" if lang == "mr" else ("परीक्षण नहीं" if lang == "hi" else "Not measured")
        n = vals.get("nitrogen_kg_ha")
        p = vals.get("phosphorus_kg_ha")
        k = vals.get("potassium_kg_ha")
        ph = vals.get("ph")
        oc = vals.get("organic_carbon_percent")
        ec = vals.get("ec")

        if lang == "mr":
            return {
                "nitrogen": na_txt if n is None else ("कमी (< २८० किलो/हेक्टर)" if n < 280 else ("मध्यम (२८०-५६० किलो/हेक्टर)" if n <= 560 else "जास्त (> ५६० किलो/हेक्टर)")),
                "phosphorus": na_txt if p is None else ("कमी (< २३ किलो/हेक्टर)" if p < 23 else ("मध्यम (२३-५६ किलो/हेक्टर)" if p <= 56 else "जास्त (> ५६ किलो/हेक्टर)")),
                "potassium": na_txt if k is None else ("कमी (< १४० किलो/हेक्टर)" if k < 140 else ("मध्यम (१४०-२८० किलो/हेक्टर)" if k <= 280 else "जास्त (> २८० किलो/हेक्टर)")),
                "ph": na_txt if ph is None else ("अल्कधर्मी (> ७.५)" if ph > 7.5 else ("उदासीन (६.५ - ७.५)" if ph >= 6.5 else "आम्लधर्मी (< ६.५)")),
                "organic_carbon": na_txt if oc is None else ("कमी (< ०.५०%)" if oc < 0.50 else ("मध्यम (०.५० - ०.७५%)" if oc <= 0.75 else "जास्त (> ०.७५%)")),
                "ec": na_txt if ec is None else ("सामान्य (<= १.० dS/m)" if ec <= 1.0 else ("मध्यम क्षारयुक्त (१.० - २.० dS/m)" if ec <= 2.0 else "अति क्षारयुक्त (> २.० dS/m)")),
            }
        elif lang == "hi":
            return {
                "nitrogen": na_txt if n is None else ("कम (< २८० किग्रा/हेक्टेयर)" if n < 280 else ("मध्यम (२८०-५६० किग्रा/हेक्टेयर)" if n <= 560 else "अधिक (> ५६० किग्रा/हेक्टेयर)")),
                "phosphorus": na_txt if p is None else ("कम (< २३ किग्रा/हेक्टेयर)" if p < 23 else ("मध्यम (२३-५६ किग्रा/हेक्टेयर)" if p <= 56 else "अधिक (> ५६ किग्रा/हेक्टेयर)")),
                "potassium": na_txt if k is None else ("कम (< १४० किग्रा/हेक्टेयर)" if k < 140 else ("मध्यम (१४०-२८० किग्रा/हेक्टेयर)" if k <= 280 else "अधिक (> २८० किग्रा/हेक्टेयर)")),
                "ph": na_txt if ph is None else ("क्षारीय (> ७.५)" if ph > 7.5 else ("उदासीन (६.५ - ७.५)" if ph >= 6.5 else "अम्लीय (< ६.५)")),
                "organic_carbon": na_txt if oc is None else ("कम (< ०.५०%)" if oc < 0.50 else ("मध्यम (०.५० - ०.७५%)" if oc <= 0.75 else "अधिक (> ०.७५%)")),
                "ec": na_txt if ec is None else ("सामान्य (<= १.० dS/m)" if ec <= 1.0 else ("मध्यम लवणीय (१.० - २.० dS/m)" if ec <= 2.0 else "अधिक लवणीय (> २.० dS/m)")),
            }
        return {
            "nitrogen": na_txt if n is None else ("Low (< 280 kg/ha)" if n < 280 else ("Medium (280-560 kg/ha)" if n <= 560 else "High (> 560 kg/ha)")),
            "phosphorus": na_txt if p is None else ("Low (< 23 kg/ha)" if p < 23 else ("Medium (23-56 kg/ha)" if p <= 56 else "High (> 56 kg/ha)")),
            "potassium": na_txt if k is None else ("Low (< 140 kg/ha)" if k < 140 else ("Medium (140-280 kg/ha)" if k <= 280 else "High (> 280 kg/ha)")),
            "ph": na_txt if ph is None else ("Alkaline (> 7.5)" if ph > 7.5 else ("Neutral (6.5 - 7.5)" if ph >= 6.5 else "Acidic (< 6.5)")),
            "organic_carbon": na_txt if oc is None else ("Low (< 0.50%)" if oc < 0.50 else ("Medium (0.50 - 0.75%)" if oc <= 0.75 else "High (> 0.75%)")),
            "ec": na_txt if ec is None else ("Normal (<= 1.0 dS/m)" if ec <= 1.0 else ("Moderate Saline (1.0 - 2.0 dS/m)" if ec <= 2.0 else "Saline (> 2.0 dS/m)")),
        }

    def _calculate_micronutrient_status(self, vals: Dict[str, float], lang: str) -> Dict[str, str]:
        defs = [
            ("sulphur_ppm", "Sulphur (S)", 10.0, "ppm"),
            ("zinc_ppm", "Zinc (Zn)", 0.6, "ppm"),
            ("iron_ppm", "Iron (Fe)", 4.5, "ppm"),
            ("boron_ppm", "Boron (B)", 0.5, "ppm"),
        ]
        out: Dict[str, str] = {}
        for k, label, thr, unit in defs:
            v = vals.get(k)
            if v is None:
                continue
            deficient = v < thr
            if lang == "mr":
                out[label] = f"{'कमी' if deficient else 'पुरेसे'} ({v} {unit})"
            elif lang == "hi":
                out[label] = f"{'कम' if deficient else 'पर्याप्त'} ({v} {unit})"
            else:
                out[label] = f"{'Deficient' if deficient else 'Sufficient'} ({v} {unit})"
        return out

    def _generate_amendments(self, vals: Dict[str, float], lang: str = "mr") -> List[str]:
        amendments: List[str] = []
        oc = vals.get("organic_carbon_percent")
        n = vals.get("nitrogen_kg_ha")
        p = vals.get("phosphorus_kg_ha")
        k = vals.get("potassium_kg_ha")
        ph = vals.get("ph")
        ec = vals.get("ec")
        s = vals.get("sulphur_ppm")
        zn = vals.get("zinc_ppm")
        fe = vals.get("iron_ppm")
        b = vals.get("boron_ppm")

        if lang == "mr":
            if oc is not None and oc < 0.50:
                amendments.append("सेंद्रिय कर्ब वाढवण्यासाठी एकरी ५ ते ६ टन चांगले कुजलेले शेणखत किंवा २ टन गांडूळ खत मिसळा.")
            if n is not None and n < 280:
                amendments.append("नत्र स्थिरीकरणासाठी ॲझोटोबॅक्टर / रायझोबियम जीवाणू खत २.५ किलो प्रति एकर वापरावे.")
            if p is not None and p < 23:
                amendments.append("जमिनीला स्फुरदासोबत कॅल्शियम व गंधक मिळण्यासाठी डीएपी ऐवजी सिंगल सुपर फॉस्फेट (SSP) वापरावे.")
            if k is not None and k < 140:
                amendments.append("पालाश कमतरतेसाठी लागवडीवेळी म्युरेट ऑफ पोटॅश (MOP) किंवा SOP योग्य प्रमाणात द्यावे.")
            if (ph is not None and ph > 7.5) or (ec is not None and ec > 1.0):
                amendments.append("सामू व क्षारता नियंत्रित करण्यासाठी एकरी ४००-५०० किलो जिप्सम वापरावे व पाण्याचा निचरा सुधारावा.")
            elif ph is not None and ph < 6.0:
                amendments.append("आम्लधर्मी जमीन सुधारण्यासाठी एकरी २००-३०० किलो कृषी चुना (Lime) मातीत मिसळावा.")
            if zn is not None and zn < 0.6:
                amendments.append("जस्ताच्या (Zn) कमतरतेसाठी एकरी १० किलो झिंक सल्फेट (ZnSO₄) शेणखतातून द्यावे.")
            if fe is not None and fe < 4.5:
                amendments.append("लोह (Fe) कमतरतेसाठी एकरी १० किलो फेरस सल्फेट किंवा ०.५% चिलेटेड Fe फवारणी करावी.")
            if s is not None and s < 10.0:
                amendments.append("गंधक (S) कमतरतेसाठी एकरी १० किलो बेंटोनाइट सल्फर द्यावे.")
            if b is not None and b < 0.5:
                amendments.append("बोरॉन (B) कमतरतेसाठी एकरी ४ किलो बोरॅक्स मातीत मिसळावे.")
        elif lang == "hi":
            if oc is not None and oc < 0.50:
                amendments.append("जैविक कार्बन बढ़ाने के लिए प्रति एकड़ ५-६ टन सड़ी गोबर खाद या २ टन केंचुआ खाद मिलाएं।")
            if n is not None and n < 280:
                amendments.append("नाइट्रोजन स्थिरीकरण के लिए एज़ोटोबैक्टर / राइजोबियम जैव उर्वरक २.५ किग्रा/एकड़ उपयोग करें।")
            if p is not None and p < 23:
                amendments.append("फास्फोरस के साथ कैल्शियम व सल्फर हेतु सिंगल सुपर फॉस्फेट (SSP) का प्रयोग करें।")
            if k is not None and k < 140:
                amendments.append("पोटाश की पूर्ति के लिए बुवाई के समय म्यूरेट ऑफ पोटाश (MOP) या SOP डालें।")
            if (ph is not None and ph > 7.5) or (ec is not None and ec > 1.0):
                amendments.append("क्षारीय पीएच और लवणता सुधारने हेतु प्रति एकड़ ४००-५०० किग्रा जिप्सम डालें व जल निकासी सुधारें।")
            elif ph is not None and ph < 6.0:
                amendments.append("अम्लीय मिट्टी के सुधार हेतु प्रति एकड़ २००-३०० किग्रा कृषि चूना मिलाएं।")
            if zn is not None and zn < 0.6:
                amendments.append("जिंक (Zn) की कमी दूर करने के लिए प्रति एकड़ १० किग्रा जिंक सल्फेट गोबर खाद में मिलाकर डालें।")
            if fe is not None and fe < 4.5:
                amendments.append("आयरन (Fe) की कमी हेतु १० किग्रा/एकड़ फेरस सल्फेट या चिलेटेड आयरन छिड़काव करें।")
            if s is not None and s < 10.0:
                amendments.append("सल्फर की कमी के लिए प्रति एकड़ १० किग्रा बेंटोनाइट सल्फर का उपयोग करें।")
            if b is not None and b < 0.5:
                amendments.append("बोरॉन की कमी के लिए प्रति एकड़ ४ किग्रा बोरेक्स मिट्टी में मिलाएं।")
        else:
            if oc is not None and oc < 0.50:
                amendments.append("Incorporate 5-6 tons of well-decomposed FYM or 2 tons Vermicompost per acre to boost organic carbon.")
            if n is not None and n < 280:
                amendments.append("Apply Azotobacter / Rhizobium bio-fertilizer @ 2.5 kg/acre to improve nitrogen availability.")
            if p is not None and p < 23:
                amendments.append("Use Single Super Phosphate (SSP) instead of DAP to supply available phosphorus with calcium and sulphur.")
            if k is not None and k < 140:
                amendments.append("Supplement potassium with MOP or SOP at basal planting based on crop target.")
            if (ph is not None and ph > 7.5) or (ec is not None and ec > 1.0):
                amendments.append("Apply agricultural Gypsum @ 400-500 kg/acre and ensure good drainage to manage alkalinity/salinity.")
            elif ph is not None and ph < 6.0:
                amendments.append("Apply agricultural Lime @ 200-300 kg/acre to neutralize soil acidity.")
            if zn is not None and zn < 0.6:
                amendments.append("Zinc deficient: apply Zinc Sulphate (ZnSO₄) @ 10 kg/acre blended with compost.")
            if fe is not None and fe < 4.5:
                amendments.append("Iron deficient: apply Ferrous Sulphate @ 10 kg/acre or 0.5% chelated Fe foliar spray.")
            if s is not None and s < 10.0:
                amendments.append("Sulphur deficient: apply Bentonite Sulphur @ 10 kg/acre.")
            if b is not None and b < 0.5:
                amendments.append("Boron deficient: apply Borax @ 4 kg/acre soil application.")

        if not amendments:
            amendments.append(
                "मातीचे सर्व घटक संतुलित आहेत; पिकाच्या अवस्थेनुसार नियमित खत व्यवस्थापन करा."
                if lang == "mr"
                else (
                    "मिट्टी के सभी प्रमुख पोषक तत्व संतुलित हैं; नियमित फसल पोषण बनाए रखें।"
                    if lang == "hi"
                    else "All key soil indicators are well-balanced; maintain regular crop-stage nutrient management."
                )
            )
        return amendments

    def _suggest_crops_dynamically(
        self, vals: Dict[str, float], district: str, lang: str = "mr"
    ) -> Tuple[List[str], Optional[Dict[str, Any]]]:
        """Convert complete Soil Health Card kg/ha readings -> Crop Recommender features & run ML prediction."""
        raw_n = vals.get("nitrogen_kg_ha")
        raw_p = vals.get("phosphorus_kg_ha")
        raw_k = vals.get("potassium_kg_ha")
        raw_ph = vals.get("ph")
        if raw_n is None or raw_p is None or raw_k is None or raw_ph is None:
            return [], None

        n_idx = round(min(140.0, max(5.0, raw_n * 0.30)), 1)
        p_idx = round(min(145.0, max(5.0, raw_p * 2.0)), 1)
        k_idx = round(min(205.0, max(5.0, raw_k * 0.35)), 1)
        ph = round(min(9.9, max(3.5, raw_ph)), 2)

        _, meta = get_district_meta(district)
        seasonal_rain = round(min(280.0, max(35.0, meta.get("rainfall_mm", 800.0) / 8.0)), 1)
        temp, humidity = _get_district_weather(meta)

        reco = crop_predictor.predict(
            n=n_idx,
            p=p_idx,
            k=k_idx,
            temp=temp,
            humidity=humidity,
            ph=ph,
            rainfall=seasonal_rain,
            lang=lang,
            district=meta["name"],
        )
        suggestions: List[str] = []
        for r in reco.get("rankings", [])[:5]:
            pct = round(r["probability"] * 100, 1)
            season = r.get("season") or ""
            suffix = f" ({season} · {pct}%)" if season else f" ({pct}%)"
            suggestions.append(f"{r['displayName']}{suffix}")

        prefill = {
            "nitrogen": n_idx,
            "phosphorus": p_idx,
            "potassium": k_idx,
            "ph": ph,
            "temperature": temp,
            "humidity": humidity,
            "rainfall": seasonal_rain,
            "district": meta["name"],
            "raw_n_kg_ha": raw_n,
            "raw_p_kg_ha": raw_p,
            "raw_k_kg_ha": raw_k,
        }
        return suggestions, prefill


soil_card_parser = SoilCardParser()
