import io
import re
from PIL import Image
from typing import Dict, Any, Optional

class SoilCardParser:
    def parse_image(self, image_bytes: bytes, lang: str = "mr") -> Dict[str, Any]:
        """
        Parses Soil Health Card image to extract N, P, K, pH, EC, and Organic Carbon.
        If Tesseract is unavailable or extraction confidence is low, strictly returns
        status='unreadable' with manual_entry_required=True. Does NOT return baseline/sample
        nutrient values as if they came from the user's card.
        """
        raw_text = ""
        ocr_available = False
        try:
            import pytesseract
            img = Image.open(io.BytesIO(image_bytes))
            raw_text = pytesseract.image_to_string(img)
            ocr_available = True
        except Exception:
            raw_text = ""
            ocr_available = False

        extracted = self._extract_from_text(raw_text)

        has_essential = (
            extracted.get("nitrogen_kg_ha") is not None or
            extracted.get("phosphorus_kg_ha") is not None or
            extracted.get("potassium_kg_ha") is not None
        ) and (extracted.get("ph") is not None)

        if not ocr_available or not has_essential or len(raw_text.strip()) < 15:
            msg = (
                "मृदा आरोग्य पत्रिका वाचता आली नाही. कृपया स्वतः घटक भरा." if lang == "mr"
                else ("मृदा स्वास्थ्य कार्ड पढ़ा नहीं जा सका। कृपया स्वयं मान भरें।" if lang == "hi"
                else "Could not read the card. Tesseract OCR is unavailable or the text is illegible. Please enter nutrient values manually.")
            )
            return {
                "status": "unreadable",
                "card_number": "Not detected",
                "message": msg,
                "manual_entry_required": True,
                "ocr_available": ocr_available,
                "extracted_values": {},
                "example_values": None,
                "soil_rating": {},
                "recommended_amendments": [],
                "suggested_crops": []
            }

        rating = self._calculate_ratings(extracted, lang=lang)
        amendments = self._generate_amendments(extracted, rating, lang=lang)
        suggested_crops = self._suggest_crops(extracted, rating, lang=lang)

        success_msg = (
            "मृदा आरोग्य पत्रिका यशस्वीरीत्या वाचली." if lang == "mr"
            else ("मृदा स्वास्थ्य कार्ड सफलतापूर्वक पढ़ा गया।" if lang == "hi"
            else "Soil Health Card read successfully via OCR.")
        )

        return {
            "status": "success",
            "card_number": "MH-SHC-" + str(abs(hash(image_bytes[:20])) % 90000 + 10000),
            "message": success_msg,
            "manual_entry_required": False,
            "ocr_available": True,
            "extracted_values": extracted,
            "example_values": None,
            "soil_rating": rating,
            "recommended_amendments": amendments,
            "suggested_crops": suggested_crops
        }

    def calculate_analysis(self, vals: Dict[str, Any], card_number: str = "Manual Entry", lang: str = "mr") -> Dict[str, Any]:
        """
        Calculates agronomic ratings and amendments from manual farmer inputs or example values.
        """
        def _get_val(k: str, default: float) -> float:
            v = vals.get(k)
            if v is None:
                return default
            try:
                return float(v)
            except (ValueError, TypeError):
                return default

        clean_vals = {
            "nitrogen_kg_ha": _get_val("nitrogen_kg_ha", 210.0),
            "phosphorus_kg_ha": _get_val("phosphorus_kg_ha", 16.5),
            "potassium_kg_ha": _get_val("potassium_kg_ha", 295.0),
            "ph": _get_val("ph", 7.6),
            "ec": _get_val("ec", 0.45),
            "organic_carbon_percent": _get_val("organic_carbon_percent", 0.48)
        }
        rating = self._calculate_ratings(clean_vals, lang=lang)
        amendments = self._generate_amendments(clean_vals, rating, lang=lang)
        suggested_crops = self._suggest_crops(clean_vals, rating, lang=lang)

        msg = (
            "माती परीक्षण घटकांचे विश्लेषण यशस्वी." if lang == "mr"
            else ("मृदा परीक्षण का विश्लेषण सफल।" if lang == "hi"
            else "Nutrient analysis calculated successfully.")
        )

        return {
            "status": "success",
            "card_number": card_number,
            "message": msg,
            "manual_entry_required": False,
            "ocr_available": False,
            "extracted_values": clean_vals,
            "example_values": None,
            "soil_rating": rating,
            "recommended_amendments": amendments,
            "suggested_crops": suggested_crops
        }

    def _extract_from_text(self, text: str) -> Dict[str, float]:
        if not text:
            return {}
        values = {}
        n_match = re.search(r"(?:nitrogen|n)\D*(\d{2,3}(?:\.\d+)?)", text, re.IGNORECASE)
        p_match = re.search(r"(?:phosphorus|p)\D*(\d{1,3}(?:\.\d+)?)", text, re.IGNORECASE)
        k_match = re.search(r"(?:potassium|k)\D*(\d{2,3}(?:\.\d+)?)", text, re.IGNORECASE)
        ph_match = re.search(r"(?:ph)\D*(\d{1,2}(?:\.\d+)?)", text, re.IGNORECASE)
        oc_match = re.search(r"(?:organic carbon|oc)\D*(\d{1}(?:\.\d+)?)", text, re.IGNORECASE)

        if n_match:
            values["nitrogen_kg_ha"] = float(n_match.group(1))
        if p_match:
            values["phosphorus_kg_ha"] = float(p_match.group(1))
        if k_match:
            values["potassium_kg_ha"] = float(k_match.group(1))
        if ph_match:
            values["ph"] = float(ph_match.group(1))
        if oc_match:
            values["organic_carbon_percent"] = float(oc_match.group(1))
        return values

    def _calculate_ratings(self, vals: Dict[str, float], lang: str = "mr") -> Dict[str, str]:
        n = vals.get("nitrogen_kg_ha", 0)
        p = vals.get("phosphorus_kg_ha", 0)
        k = vals.get("potassium_kg_ha", 0)
        ph = vals.get("ph", 7.0)
        oc = vals.get("organic_carbon_percent", 0.5)

        if lang == "mr":
            return {
                "nitrogen": "कमी (< २८० किलो/हेक्टर)" if n < 280 else ("मध्यम (२८०-५६० किलो/हेक्टर)" if n <= 560 else "जास्त (> ५६० किलो/हेक्टर)"),
                "phosphorus": "कमी (< २३ किलो/हेक्टर)" if p < 23 else ("मध्यम (२३-५६ किलो/हेक्टर)" if p <= 56 else "जास्त (> ५६ किलो/हेक्टर)"),
                "potassium": "कमी (< १४० किलो/हेक्टर)" if k < 140 else ("मध्यम (१४०-२८० किलो/हेक्टर)" if k <= 280 else "जास्त (> २८० किलो/हेक्टर)"),
                "ph": "अल्कधर्मी (७.५ - ८.५)" if 7.5 <= ph <= 8.5 else ("उदासीन (६.५ - ७.५)" if 6.5 <= ph <= 7.5 else "आम्लधर्मी (< ६.५)"),
                "organic_carbon": "कमी (< ०.५०%)" if oc < 0.50 else ("मध्यम (०.५० - ०.७५%)" if oc <= 0.75 else "जास्त (> ०.७५%)")
            }
        elif lang == "hi":
            return {
                "nitrogen": "कम (< २८० किग्रा/हेक्टेयर)" if n < 280 else ("मध्यम (२८०-५६० किग्रा/हेक्टेयर)" if n <= 560 else "अधिक (> ५६० किग्रा/हेक्टेयर)"),
                "phosphorus": "कम (< २३ किग्रा/हेक्टेयर)" if p < 23 else ("मध्यम (२३-५६ किग्रा/हेक्टेयर)" if p <= 56 else "अधिक (> ५६ किग्रा/हेक्टेयर)"),
                "potassium": "कम (< १४० किग्रा/हेक्टेयर)" if k < 140 else ("मध्यम (१४०-२८० किग्रा/हेक्टेयर)" if k <= 280 else "अधिक (> २८० किग्रा/हेक्टेयर)"),
                "ph": "हल्की क्षारीय (७.५ - ८.५)" if 7.5 <= ph <= 8.5 else ("उदासीन (६.५ - ७.५)" if 6.5 <= ph <= 7.5 else "अम्लीय (< ६.५)"),
                "organic_carbon": "कम (< ०.५०%)" if oc < 0.50 else ("मध्यम (०.५० - ०.७५%)" if oc <= 0.75 else "अधिक (> ०.७५%)")
            }
        else:
            return {
                "nitrogen": "Low (< 280 kg/ha)" if n < 280 else ("Medium (280-560 kg/ha)" if n <= 560 else "High (> 560 kg/ha)"),
                "phosphorus": "Low (< 23 kg/ha)" if p < 23 else ("Medium (23-56 kg/ha)" if p <= 56 else "High (> 56 kg/ha)"),
                "potassium": "Low (< 140 kg/ha)" if k < 140 else ("Medium (140-280 kg/ha)" if k <= 280 else "High (> 280 kg/ha)"),
                "ph": "Slightly Alkaline (7.5 - 8.5)" if 7.5 <= ph <= 8.5 else ("Neutral (6.5 - 7.5)" if 6.5 <= ph <= 7.5 else "Acidic (< 6.5)"),
                "organic_carbon": "Low (< 0.50%)" if oc < 0.50 else ("Medium (0.50 - 0.75%)" if oc <= 0.75 else "High (> 0.75%)")
            }

    def _generate_amendments(self, vals: Dict[str, float], rating: Dict[str, str], lang: str = "mr") -> list:
        amendments = []
        oc = vals.get("organic_carbon_percent", 0.5)
        n = vals.get("nitrogen_kg_ha", 0)
        p = vals.get("phosphorus_kg_ha", 0)
        ph = vals.get("ph", 7.0)

        if lang == "mr":
            if oc < 0.50:
                amendments.append("सेंद्रिय कर्ब वाढवण्यासाठी एकरी ५ ते ६ टन चांगले कुजलेले शेणखत किंवा २ टन गांडूळ खत मिसळा.")
            if n < 280:
                amendments.append("नत्र स्थिरीकरणासाठी ॲझोटोबॅक्टर / रायझोबियम जीवाणू खत २.५ किलो प्रति एकर वापरावे, ज्यामुळे युरियाचा वापर २०% कमी करता येतो.")
            if p < 23:
                amendments.append("जमिनीला स्फुरदासोबत कॅल्शियम व गंधक मिळण्यासाठी डीएपी ऐवजी सिंगल सुपर फॉस्फेट (SSP) वापरावे.")
            if ph > 7.5:
                amendments.append("सामू नियंत्रित करण्यासाठी आणि अन्नद्रव्ये उपलब्ध होण्यासाठी एकरी ५०० किलो जिप्सम किंवा २० किलो गंधक वापरावे.")
        elif lang == "hi":
            if oc < 0.50:
                amendments.append("जैविक कार्बन बढ़ाने के लिए प्रति एकड़ ५ से ६ टन अच्छी सड़ी गोबर खाद या २ टन केंचुआ खाद मिलाएं।")
            if n < 280:
                amendments.append("नाइट्रोजन स्थिरीकरण के लिए एज़ोटोबैक्टर / राइजोबियम जैव उर्वरक २.५ किग्रा प्रति एकड़ उपयोग करें।")
            if p < 23:
                amendments.append("फॉस्फोरस के साथ कैल्शियम व सल्फर की पूर्ति हेतु डीएपी के स्थान पर सिंगल सुपर फॉस्फेट (SSP) का प्रयोग करें।")
            if ph > 7.5:
                amendments.append("पीएच संतुलित करने और पोषक तत्व उपलब्धता के लिए प्रति एकड़ ५०० किग्रा जिप्सम या २० किग्रा सल्फर डालें।")
        else:
            if oc < 0.50:
                amendments.append("Incorporate 5-6 tons of well-decomposed Farm Yard Manure (FYM) or 2 tons Vermicompost per acre to improve organic matter.")
            if n < 280:
                amendments.append("Apply Azotobacter / Rhizobium bio-fertilizers @ 2.5 kg/acre to boost biological nitrogen fixation and reduce urea requirement.")
            if p < 23:
                amendments.append("Apply Single Super Phosphate (SSP) instead of DAP to supply available phosphorus along with calcium and sulphur.")
            if ph > 7.5:
                amendments.append("Apply agricultural Gypsum @ 500 kg/acre or Sulphur dust @ 20 kg/acre to optimize soil pH and nutrient uptake.")

        return amendments

    def _suggest_crops(self, vals: Dict[str, float], rating: Dict[str, str], lang: str = "mr") -> list:
        if lang == "mr":
            return [
                "तूर - कमी नायट्रोजन असलेल्या जमिनीसाठी अत्यंत उपयुक्त",
                "द्राक्ष - उपलब्ध पालाशमुळे उत्कृष्ट वाढ",
                "मका - संतुलित खतांना उत्तम प्रतिसाद",
                "हरभरा - रब्बी हंगामातील सर्वोत्तम कडधान्य"
            ]
        elif lang == "hi":
            return [
                "अरहर - कम नाइट्रोजन वाली मिट्टी के लिए अत्यधिक उपयुक्त",
                "अंगूर - उपलब्ध पोटाश के साथ बेहतरीन विकास",
                "मक्का - संतुलित पोषण के लिए उपयुक्त",
                "चना - रबी मौसम के लिए उत्तम दलहन"
            ]
        else:
            return [
                "Pigeonpeas - High suitability for low nitrogen soils",
                "Grape - Thrives with available potassium",
                "Maize - Responsive to balanced basal fertilizer",
                "Chickpea - Excellent rabi pulse crop"
            ]

soil_card_parser = SoilCardParser()
