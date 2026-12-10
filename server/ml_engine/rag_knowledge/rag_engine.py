import os
import json
import re
from typing import List, Dict, Any, Optional
from server.app.core.config import settings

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

    def query(self, query_text: str, language: str = "mr", crop_context: Optional[str] = None) -> Dict[str, Any]:
        """
        Retrieves matching agricultural passages and synthesizes grounded advice.
        Enforces strict refusal policy if retrieval relevance is below threshold.
        """
        if not self.documents:
            return self._refusal_response(language, "No knowledge base documents currently available.")

        # Tokenize query
        cleaned_query = query_text.lower()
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
            # Match keywords and substrings across multilingual text
            for kw in doc.get("keywords", []):
                kw_l = kw.lower()
                if kw_l in cleaned_query:
                    score += 0.45

            STOPWORDS = {"how", "the", "and", "for", "with", "from", "are", "can", "what", "why", "that", "this", "have", "has", "does", "cold"}
            # Check crop context match
            if crop_context and crop_context.lower() in all_crops:
                score += 0.35
            elif any(len(c) >= 4 and c in cleaned_query for c in all_crops.split()):
                score += 0.30

            # Substring in topic or content
            for word in query_words:
                if len(word) >= 4 and word not in STOPWORDS:
                    if word in all_topics:
                        score += 0.25
                    elif word in all_content:
                        score += 0.15

            if score > best_score:
                best_score = score
                best_doc = doc

        # Normalize score into [0, 1] pseudo-confidence
        normalized_conf = min(best_score / 1.0, 1.0)

        # Minimum relevance threshold: 0.65
        MIN_RELEVANCE_THRESHOLD = 0.65
        if best_doc is None or normalized_conf < MIN_RELEVANCE_THRESHOLD:
            return self._refusal_response(
                language=language,
                reason="Query not found in verified Maharashtra extension literature.",
                confidence=round(normalized_conf, 3)
            )

        # Grounded answer synthesis
        doc_title = best_doc.get(f"source_title_{language}") or best_doc.get("source_title", "")
        doc_crop = best_doc.get(f"crop_{language}") or best_doc.get("crop", "")
        doc_topic = best_doc.get(f"topic_{language}") or best_doc.get("topic", "")
        citations = [{
            "title": doc_title,
            "section": f"{doc_crop} - {doc_topic}",
            "url": best_doc.get("source_url", "https://mpkv.ac.in")
        }]

        # Check for Gemini API key
        if settings.GEMINI_API_KEY:
            llm_reply = self._call_gemini_grounded(query_text, best_doc, language)
            if llm_reply:
                return {
                    "reply": llm_reply,
                    "sources": citations,
                    "confidence": round(normalized_conf, 3),
                    "refused": False
                }

        # 100% Free Curated Synthesizer
        curated_reply = self._synthesize_curated_reply(best_doc, language)
        return {
            "reply": curated_reply,
            "sources": citations,
            "confidence": round(normalized_conf, 3),
            "refused": False
        }

    def _call_gemini_grounded(self, query: str, doc: Dict[str, Any], language: str) -> Optional[str]:
        try:
            import httpx
            source_content = doc.get(f"content_{language}") or doc.get("content", "")
            source_title = doc.get(f"source_title_{language}") or doc.get("source_title", "")
            source_org = doc.get(f"source_org_{language}") or doc.get("source_org", "")
            prompt = (
                f"You are KrishiMitra AI, an agronomist advisory system for Maharashtra, India.\n"
                f"Strict instruction: Answer the user query ONLY using the provided verified source text below.\n"
                f"Do not invent facts or recommend chemicals not in the source text.\n"
                f"Language required: {language} (use Marathi if 'mr', Hindi if 'hi', English if 'en').\n\n"
                f"Source Title: {source_title} ({source_org})\n"
                f"Source Content:\n{source_content}\n\n"
                f"Farmer Query: {query}\n"
                f"Grounded Response:"
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"
            resp = httpx.post(url, json={"contents": [{"parts": [{"text": prompt}]}]}, timeout=10.0)
            if resp.status_code == 200:
                data = resp.json()
                return data["candidates"][0]["content"]["parts"][0]["text"]
        except Exception as e:
            print(f"[RAGEngine] Gemini API fallback error: {e}")
        return None

    def _synthesize_curated_reply(self, doc: Dict[str, Any], language: str) -> str:
        org = doc.get(f"source_org_{language}") or doc.get("source_org", "कृषी विद्यापीठ")
        title = doc.get(f"source_title_{language}") or doc.get("source_title", "")
        content = doc.get(f"content_{language}") or doc.get("content", "")
        crop = doc.get(f"crop_{language}") or doc.get("crop", "")
        topic = doc.get(f"topic_{language}") or doc.get("topic", "")

        if language == "mr":
            return (
                f"🌾 **{crop} — {topic}**\n\n"
                f"{content}\n\n"
                f"📌 **अधिकृत संदर्भ:** {title} ({org})"
            )
        elif language == "hi":
            return (
                f"🌾 **{crop} — {topic}**\n\n"
                f"{content}\n\n"
                f"📌 **प्रामाणिक संदर्भ:** {title} ({org})"
            )
        else:
            return (
                f"🌾 **{crop} — {topic}**\n\n"
                f"{content}\n\n"
                f"📌 **Official Source:** {title} ({org})"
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
