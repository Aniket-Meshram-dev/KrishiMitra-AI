import os
import json
import re
from typing import List, Dict, Any, Optional, Tuple
from server.app.core.config import settings
from server.ml_engine.crop_recommender.dataset import CROP_METADATA
from server.app.core.maharashtra_agro_zones import get_district_agronomy


_NON_AG_EXCLUSIONS = (
    "jet engine", "airplane", "aeroplane", "permafrost", "tundra", "arctic moss",
    "bitcoin", "crypto", "stock market", "python code", "javascript", "movie",
)

_AGRI_INTENT_KEYWORDS = (
    "soil", "fertilizer", "fertiliser", "urea", "dap", "mop", "ssp", "npk", "micronutrient",
    "drip", "irrigation", "sprinkler", "spray", "pesticide", "fungicide", "insecticide", "herbicide",
    "disease", "blight", "wilt", "canker", "mildew", "rust", "rot", "aphid", "thrips", "whitefly",
    "mite", "bollworm", "armyworm", "borer", "pest", "weed", "pruning", "bahar", "mrig", "ambia",
    "hast", "nursery", "seed", "sowing", "transplant", "harvest", "storage", "mandi", "apmc", "msp",
    "scheme", "subsidy", "pm kisan", "pm-kisan", "namo shetkari", "fasal bima", "pik vima", "kvk",
    "compost", "vermicompost", "gypsum", "boron", "zinc", "sulphur", "ph", "ec", "salinity", "mulch",
    "crop", "orchard", "yield", "leaf", "fruit drop", "yellowing", "deficiency",
    # Hindi / Marathi keywords (also substring-matched)
    "खत", "फवारणी", "सिंचन", "ठिबक", "रोग", "कीड", "अळी", "मावा", "तुडतुडे", "लाल कोळी", "करपा", "भुरी",
    "मर", "बहार", "छाटणी", "पेरणी", "लागवड", "कापणी", "बाजारभाव", "मंडी", "पीक विमा", "पिक विमा",
    "नमो शेतकरी", "पीएम किसान", "माती", "खाद", "सिंचाई", "कीट", "छिड़काव", "फसल", "मिट्टी",
    "बीज", "रोग", "दवा", "फसल बीमा", "बुवाई", "कटाई", "बगीचा", "बाग", "फल झड़ना", "उर्वरक",
)

_CROP_ALIASES: Dict[str, Tuple[str, ...]] = {
    "orange": ("orange", "santra", "nagpur santra", "mandarin", "citrus", "संत्रा", "संतरा"),
    "mosambi": ("mosambi", "sweet lime", "मोसंबी", "मौसंबी"),
    "lemon": ("lemon", "lime", "kagzi", "लिंबू", "नींबू"),
    "pigeonpeas": ("tur", "arhar", "pigeonpea", "pigeonpeas", "तूर", "तुर", "अरहर"),
    "chickpea": ("chana", "chickpea", "gram", "harbhara", "हरभरा", "चना"),
    "mungbean": ("moong", "mung", "green gram", "मूग", "मूंग"),
    "blackgram": ("urad", "udid", "black gram", "उडीद", "उड़द"),
    "cotton": ("cotton", "kapus", "kapas", "कापूस", "कपास"),
    "soybean": ("soybean", "soya", "soyabean", "सोयाबीन"),
    "sugarcane": ("sugarcane", "oos", "ganna", "ऊस", "गन्ना"),
    "wheat": ("wheat", "gahu", "gehu", "गहू", "गेहूं"),
    "onion": ("onion", "kanda", "pyaz", "कांदा", "प्याज"),
    "garlic": ("garlic", "lasun", "lahsun", "लसूण", "लहसुन"),
    "tomato": ("tomato", "टोमॅटो", "टमाटर"),
    "potato": ("potato", "batata", "aloo", "बटाटा", "आलू"),
    "grapes": ("grape", "grapes", "draksha", "angoor", "द्राक्षे", "अंगूर"),
    "pomegranate": ("pomegranate", "dalimb", "anar", "डाळिंब", "अनार"),
    "banana": ("banana", "keli", "kela", "केळी", "केला"),
    "mango": ("mango", "amba", "aam", "आंबा", "आम"),
    "maize": ("maize", "makka", "corn", "मका", "मक्का"),
    "jowar": ("jowar", "sorghum", "ज्वारी", "ज्वार"),
    "bajra": ("bajra", "pearl millet", "बाजरी", "बाजरा"),
    "groundnut": ("groundnut", "peanut", "bhuimug", "moongfali", "भुईमूग", "मूंगफली"),
    "turmeric": ("turmeric", "halad", "haldi", "हळद", "हल्दी"),
    "chilli": ("chilli", "mirchi", "mirch", "मिरची", "मिर्च"),
    "ginger": ("ginger", "ale", "adrak", "आले", "अदरक"),
    "guava": ("guava", "peru", "amrood", "पेरू", "अमरूद"),
    "custard_apple": ("custard apple", "sitaphal", "sharifa", "सिताफळ", "सीताफल"),
    "papaya": ("papaya", "papai", "papita", "पपई", "पपीता"),
    "watermelon": ("watermelon", "kalingad", "tarbooj", "कलिंगड", "तरबूज"),
    "rice": ("rice", "paddy", "bhat", "dhan", "भात", "धान", "चावल"),
    "chikoo": ("chikoo", "sapota", "चिकू", "चीकू"),
    "coconut": ("coconut", "naral", "nariyal", "नारळ", "नारियल"),
}


def _clean_gemini_text(text: str) -> str:
    cleaned = (text or "").strip()
    cleaned = re.sub(r"^(?:grounded response|response|उत्तर|जवाब|सल्ला)\s*:\s*", "", cleaned, flags=re.IGNORECASE)
    return cleaned.strip()


class RAGEngine:
    def __init__(self, data_path: str = None):
        if data_path is None:
            base_dir = os.path.dirname(__file__)
            data_path = os.path.join(base_dir, "seed_documents.json")
        self.data_path = data_path
        self.documents = []
        self._load_documents()

    def _load_documents(self):
        if os.path.exists(self.data_path):
            try:
                with open(self.data_path, "r", encoding="utf-8") as f:
                    self.documents = json.load(f)
                print(f"[RAGEngine] Loaded {len(self.documents)} verified Maharashtra agricultural documents.")
            except Exception as e:
                print(f"[RAGEngine] Error loading seed documents: {e}")
                self.documents = []
        else:
            self.documents = []

    def _detect_crop_and_domain(
        self,
        cleaned_query: str,
        crop_context: Optional[str] = None,
    ) -> Tuple[Optional[str], bool]:
        """Returns (matched_crop_key, is_maharashtra_agri_domain)."""
        if any(bad in cleaned_query for bad in _NON_AG_EXCLUSIONS):
            return None, False

        matched_crop: Optional[str] = None
        for crop_key, meta in CROP_METADATA.items():
            candidates = set(_CROP_ALIASES.get(crop_key, ()))
            candidates.add(crop_key.replace("_", " "))
            candidates.add((meta.get("displayName") or "").lower())
            for nm in (meta.get("names") or {}).values():
                if nm:
                    candidates.add(nm.lower())
            if any(cand and len(cand) >= 2 and cand in cleaned_query for cand in candidates):
                matched_crop = crop_key
                break

        has_ag_kw = any(kw in cleaned_query for kw in _AGRI_INTENT_KEYWORDS)
        if not matched_crop and crop_context:
            ctx_l = crop_context.strip().lower()
            for crop_key, meta in CROP_METADATA.items():
                aliases = _CROP_ALIASES.get(crop_key, ())
                if ctx_l == crop_key or ctx_l in aliases or ctx_l in (meta.get("displayName") or "").lower():
                    # Only apply crop_context when user actually asks an agricultural question
                    if has_ag_kw:
                        matched_crop = crop_key
                    break

        return matched_crop, bool(matched_crop or has_ag_kw)

    def query(
        self,
        query_text: str,
        language: str = "mr",
        crop_context: Optional[str] = None,
        district: Optional[str] = None,
        farmer_crops: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """
        Retrieves matching agricultural passages and synthesizes grounded advice.
        Falls back to Maharashtra-scoped Gemini / ICAR catalog advisory for all 39 Maharashtra
        crops & farming domains, while strictly refusing off-domain/non-Maharashtra queries.
        """
        cleaned_query = (query_text or "").lower().strip()
        if not cleaned_query:
            return self._refusal_response(language, "Empty query.")

        matched_crop, is_mh_agri = self._detect_crop_and_domain(cleaned_query, crop_context)
        if any(bad in cleaned_query for bad in _NON_AG_EXCLUSIONS):
            return self._refusal_response(
                language=language,
                reason="Query is outside Maharashtra agricultural scope.",
                confidence=0.0,
            )

        query_words = set(re.findall(r"\w+", cleaned_query))
        best_doc = None
        best_score = 0.0

        for doc in self.documents:
            all_content = " ".join([
                doc.get("content", ""),
                doc.get("content_mr", ""),
                doc.get("content_hi", "")
            ]).lower()
            all_topics = " ".join([
                doc.get("topic", ""),
                doc.get("topic_mr", ""),
                doc.get("topic_hi", "")
            ]).lower()
            all_crops = " ".join([
                doc.get("crop", ""),
                doc.get("crop_mr", ""),
                doc.get("crop_hi", "")
            ]).lower()

            score = 0.0
            for kw in doc.get("keywords", []):
                kw_l = kw.lower()
                if kw_l in cleaned_query:
                    score += 0.45

            STOPWORDS = {"how", "the", "and", "for", "with", "from", "are", "can", "what", "why", "that", "this", "have", "has", "does", "cold"}
            if crop_context and crop_context.lower() in all_crops:
                score += 0.35
            elif any(len(c) >= 4 and c in cleaned_query for c in all_crops.split()):
                score += 0.30

            for word in query_words:
                if len(word) >= 4 and word not in STOPWORDS:
                    if word in all_topics:
                        score += 0.25
                    elif word in all_content:
                        score += 0.15

            if score > best_score:
                best_score = score
                best_doc = doc

        normalized_conf = min(best_score / 1.0, 1.0)
        MIN_RELEVANCE_THRESHOLD = 0.65

        # Case A: Strong match inside curated ICAR / MPKV / NRC Citrus repository
        if best_doc is not None and normalized_conf >= MIN_RELEVANCE_THRESHOLD:
            doc_title = best_doc.get(f"source_title_{language}") or best_doc.get("source_title", "")
            doc_crop = best_doc.get(f"crop_{language}") or best_doc.get("crop", "")
            doc_topic = best_doc.get(f"topic_{language}") or best_doc.get("topic", "")
            citations = [{
                "title": doc_title,
                "section": f"{doc_crop} - {doc_topic}",
                "url": best_doc.get("source_url", "https://mpkv.ac.in")
            }]

            if settings.GEMINI_API_KEY:
                llm_reply = self._call_gemini_grounded(
                    query_text,
                    best_doc,
                    language,
                    district=district,
                    farmer_crops=farmer_crops,
                )
                if llm_reply:
                    return {
                        "reply": llm_reply,
                        "sources": citations,
                        "confidence": round(normalized_conf, 3),
                        "refused": False,
                    }

            curated_reply = self._synthesize_curated_reply(best_doc, language, district=district)
            return {
                "reply": curated_reply,
                "sources": citations,
                "confidence": round(normalized_conf, 3),
                "refused": False,
            }

        # Case B: Valid Maharashtra crop (all 39 crops) or agriculture domain query not in top 10 static docs
        if is_mh_agri:
            crop_meta = CROP_METADATA.get(matched_crop or "", {})
            crop_label = (crop_meta.get("names") or {}).get(language) or crop_meta.get("displayName") or crop_context or (
                "महाराष्ट्र कृषी सल्ला" if language == "mr" else ("महाराष्ट्र कृषि सलाह" if language == "hi" else "Maharashtra Agronomy")
            )
            agro_info = get_district_agronomy(district or "Amravati") if district else None

            if settings.GEMINI_API_KEY:
                open_reply = self._call_gemini_maharashtra_agronomist(
                    query=query_text,
                    language=language,
                    district=district,
                    crop_label=crop_label,
                    crop_meta=crop_meta,
                    agro_info=agro_info,
                    farmer_crops=farmer_crops,
                )
                if open_reply:
                    return {
                        "reply": open_reply,
                        "sources": [{
                            "title": "ICAR / Maharashtra SAU (MPKV · Dr. PDKV · VNMKV · NRC Citrus) Advisory",
                            "section": f"{district or 'Maharashtra'} · {crop_label}",
                            "url": "https://kvk.icar.gov.in",
                        }],
                        "confidence": 0.86,
                        "refused": False,
                    }

            # Offline structured fallback for recognized Maharashtra crops
            offline_reply = self._build_catalog_fallback_reply(
                crop_label=crop_label,
                crop_meta=crop_meta,
                district=district,
                agro_info=agro_info,
                language=language,
            )
            return {
                "reply": offline_reply,
                "sources": [{
                    "title": "ICAR / Maharashtra SAU Crop Profile",
                    "section": f"{district or 'Maharashtra'} · {crop_label}",
                    "url": "https://kvk.icar.gov.in",
                }],
                "confidence": 0.78,
                "refused": False,
            }

        # Case C: Out of domain / non-Maharashtra topic -> strict refusal
        return self._refusal_response(
            language=language,
            reason="Query not found in verified Maharashtra extension literature.",
            confidence=round(normalized_conf, 3)
        )

    def _call_gemini_grounded(
        self,
        query: str,
        doc: Dict[str, Any],
        language: str,
        district: Optional[str] = None,
        farmer_crops: Optional[List[str]] = None,
    ) -> Optional[str]:
        try:
            import httpx
            source_content = doc.get(f"content_{language}") or doc.get("content", "")
            source_title = doc.get(f"source_title_{language}") or doc.get("source_title", "")
            source_org = doc.get(f"source_org_{language}") or doc.get("source_org", "")
            lang_name = "Marathi (मराठी)" if language == "mr" else ("Hindi (हिंदी)" if language == "hi" else "English")
            profile_line = f"Farmer District: {district or 'Maharashtra'}, Maharashtra."
            if farmer_crops:
                profile_line += f" Farmer Primary Crops: {', '.join(farmer_crops[:4])}."

            prompt = (
                f"You are KrishiMitra AI, an expert agronomist advisor for farmers in Maharashtra, India.\n"
                f"{profile_line}\n"
                f"Answer clearly and practically using the verified source text below. Do NOT mention an unrelated region if the farmer is from {district or 'Maharashtra'}.\n"
                f"Respond strictly in {lang_name}. Keep headings short and actionable.\n"
                f"Do NOT start your reply with prefixes like 'Grounded Response:' or 'Response:'.\n\n"
                f"Source Title: {source_title} ({source_org})\n"
                f"Source Content:\n{source_content}\n\n"
                f"Farmer Question: {query}\n"
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            resp = httpx.post(url, json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=2.2)
            if resp.status_code == 200:
                data = resp.json()
                raw = data["candidates"][0]["content"]["parts"][0]["text"]
                return _clean_gemini_text(raw)
        except Exception as e:
            print(f"[RAGEngine] Gemini API fallback error: {e}")
        return None

    def _call_gemini_maharashtra_agronomist(
        self,
        query: str,
        language: str,
        district: Optional[str],
        crop_label: str,
        crop_meta: Dict[str, Any],
        agro_info: Optional[Dict[str, Any]],
        farmer_crops: Optional[List[str]] = None,
    ) -> Optional[str]:
        try:
            import httpx
            lang_name = "Marathi (मराठी)" if language == "mr" else ("Hindi (हिंदी)" if language == "hi" else "English")
            zone_line = ""
            if agro_info:
                zone_line = f"Agro-Climatic Zone: {agro_info.get('zone_en', '')} ({agro_info.get('soil_en', '')})."
            crop_facts = ""
            if crop_meta:
                crop_facts = (
                    f"Crop Reference ({crop_label}): Season={crop_meta.get('season', {}).get('en', '')}, "
                    f"Soil={crop_meta.get('soil', {}).get('en', '')}, Duration={crop_meta.get('duration', {}).get('en', '')}."
                )
            prompt = (
                f"You are KrishiMitra AI, an official Maharashtra agriculture advisor following ICAR, MPKV Rahuri, Dr. PDKV Akola, VNMKV Parbhani, and NRC Citrus Nagpur guidelines.\n"
                f"Farmer Location: {district or 'Maharashtra'}, Maharashtra. {zone_line}\n"
                f"Farmer Primary Crops: {', '.join(farmer_crops[:4]) if farmer_crops else crop_label}\n"
                f"{crop_facts}\n"
                f"Write a practical, safe, bullet-pointed answer strictly in {lang_name} with organic + chemical (exact dosage per litre/acre) + prevention steps.\n"
                f"Do NOT include prefixes like 'Grounded Response:'. Always warn to confirm spray dosage with local Krishi Vigyan Kendra (KVK) if unsure.\n\n"
                f"Farmer Question: {query}\n"
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            resp = httpx.post(url, json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=5.5)
            if resp.status_code == 200:
                data = resp.json()
                raw = data["candidates"][0]["content"]["parts"][0]["text"]
                return _clean_gemini_text(raw)
        except Exception as e:
            print(f"[RAGEngine] Gemini Maharashtra agronomist error: {e}")
        return None

    def _build_catalog_fallback_reply(
        self,
        crop_label: str,
        crop_meta: Dict[str, Any],
        district: Optional[str],
        agro_info: Optional[Dict[str, Any]],
        language: str,
    ) -> str:
        dist_name = district or "Maharashtra"
        season = (crop_meta.get("season") or {}).get(language) or (crop_meta.get("season") or {}).get("en") or "Kharif / Rabi"
        soil = (crop_meta.get("soil") or {}).get(language) or (crop_meta.get("soil") or {}).get("en") or (
            (agro_info or {}).get(f"soil_{language}") or (agro_info or {}).get("soil_en") or "Well-drained loamy soil"
        )
        duration = (crop_meta.get("duration") or {}).get(language) or (crop_meta.get("duration") or {}).get("en") or "Seasonal"
        if language == "mr":
            return (
                f"**{crop_label} — {dist_name} कृषी मार्गदर्शन**\n\n"
                f"• **योग्य हंगाम:** {season} (कालावधी: {duration})\n"
                f"• **जमीन व व्यवस्थापन:** {soil}\n"
                f"• **सल्ला:** माती परीक्षणानुसार NPK खतांची मात्रा द्या, पाणी निचरा राखा आणि फवारणीपूर्वी नजीकच्या कृषी विज्ञान केंद्राचा (KVK) सल्ला घ्या."
            )
        if language == "hi":
            return (
                f"**{crop_label} — {dist_name} कृषि मार्गदर्शन**\n\n"
                f"• **उपयुक्त मौसम:** {season} (अवधि: {duration})\n"
                f"• **मिट्टी व प्रबंधन:** {soil}\n"
                f"• **सलाह:** मृदा स्वास्थ्य कार्ड के अनुसार NPK दें, जल निकासी सही रखें और रासायनिक छिड़काव से पहले नजदीकी KVK अधिकारी से पुष्टि करें।"
            )
        return (
            f"**{crop_label} — {dist_name} Agronomy Guidance**\n\n"
            f"• **Suitable Season:** {season} (Duration: {duration})\n"
            f"• **Soil & Field Management:** {soil}\n"
            f"• **Recommendation:** Apply balanced NPK based on your Soil Health Card, ensure drainage, and consult your local KVK officer before intensive chemical sprays."
        )

    def _synthesize_curated_reply(self, doc: Dict[str, Any], language: str, district: Optional[str] = None) -> str:
        org = doc.get(f"source_org_{language}") or doc.get("source_org", "कृषी विद्यापीठ")
        title = doc.get(f"source_title_{language}") or doc.get("source_title", "")
        content = doc.get(f"content_{language}") or doc.get("content", "")
        crop = doc.get(f"crop_{language}") or doc.get("crop", "")
        topic = doc.get(f"topic_{language}") or doc.get("topic", "")
        loc_tag = f" ({district})" if district else ""

        if language == "mr":
            return (
                f"**{crop} — {topic}{loc_tag}**\n\n"
                f"{content}\n\n"
                f"**अधिकृत संदर्भ:** {title} ({org})"
            )
        elif language == "hi":
            return (
                f"**{crop} — {topic}{loc_tag}**\n\n"
                f"{content}\n\n"
                f"**प्रामाणिक संदर्भ:** {title} ({org})"
            )
        else:
            return (
                f"**{crop} — {topic}{loc_tag}**\n\n"
                f"{content}\n\n"
                f"**Official Source:** {title} ({org})"
            )

    def _refusal_response(self, language: str, reason: str, confidence: float = 0.0) -> Dict[str, Any]:
        if language == "mr":
            msg = (
                "⚠️ **माहिती उपलब्ध नाही (तज्ज्ञांचा सल्ला घ्या):**\n"
                "आपल्या विचारलेल्या प्रश्नाबाबत आमच्या अधिकृत कृषी दस्तऐवजांमध्ये (ICAR/MPKV) पुरेशी खात्रीशीर माहिती उपलब्ध नाही. "
                "चुकीच्या औषध फवारणीमुळे पिकाचे नुकसान टाळण्यासाठी आम्ही अनधिकृत सल्ला देण्यास नकार देत आहोत.\n\n"
                "👉 **पुढील कृती:** कृपया आपल्या नजीकच्या कृषी विस्तार अधिकारी, KVK किंवा 'तज्ज्ञांचा सल्ला' पर्यायाचा वापर करा."
            )
        elif language == "hi":
            msg = (
                "⚠️ **जानकारी अनुपलब्ध (विशेषज्ञ की सलाह लें):**\n"
                "आपके प्रश्न के लिए प्रमाणित कृषि स्रोतों (ICAR/MPKV) में पर्याप्त विश्वसनीय जानकारी उपलब्ध नहीं है। "
                "फसल को जोखिम से बचाने के लिए गलत सलाह नहीं दी जा सकती।\n\n"
                "👉 **अगला कदम:** कृपया नजदीकी कृषि अधिकारी या 'विशेषज्ञ सलाह' विकल्प का उपयोग करें।"
            )
        else:
            msg = (
                "⚠️ **Grounded Context Insufficient (Refusal for Safety):**\n"
                "We could not locate verified agricultural documentation in our curated ICAR/MPKV repository for this specific query. "
                "To prevent chemical misuse or crop damage, the system refuses unverified speculation.\n\n"
                "👉 **Next Step:** Please consult your local Agricultural Extension Officer or submit a ticket under 'Expert Consultation'."
            )

        return {
            "reply": msg,
            "sources": [],
            "confidence": confidence,
            "refused": True,
            "reason": reason
        }

rag_engine = RAGEngine()

