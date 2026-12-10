import base64
import io
import json
import os
from typing import Dict, Any, Optional, List, Tuple
import numpy as np
import torch
import torch.nn as nn
import torchvision.models as models
from PIL import Image, ImageEnhance

from server.app.core.config import settings
from server.ml_engine.disease_detector.labels import (
    DISEASE_CLASSES,
    DISEASE_DETAILS,
    get_localized_disease_details,
)


class DiseasePredictor:
    def __init__(self, model_path: Optional[str] = None):
        base_dir = os.path.dirname(os.path.abspath(__file__))
        if model_path is None:
            model_path = os.path.join(base_dir, "best_disease_model.pth")

        self.model_path = model_path
        self.torch_model = None
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        self.model_status = "uninitialized"
        self.model_arch = "mobilenet_v3_small"
        self.timm_model_name = "convnext_tiny.fb_in22k_ft_in1k"
        self.temperature = 1.0
        self.class_names: List[str] = list(DISEASE_CLASSES)
        self._init_model()

    def _build_architecture(self, arch: str, num_classes: int) -> nn.Module:
        arch_low = (arch or "mobilenet_v3_small").lower()
        if arch_low == "timm_convnext_tiny":
            import timm
            return timm.create_model(self.timm_model_name, pretrained=False, num_classes=num_classes)
        if arch_low == "convnext_tiny":
            model = models.convnext_tiny(weights=None)
            in_features = model.classifier[2].in_features
            model.classifier[2] = nn.Sequential(
                nn.Dropout(0.3),
                nn.Linear(in_features, num_classes),
            )
            return model
        if arch_low == "efficientnet_v2_s":
            model = models.efficientnet_v2_s(weights=None)
            in_features = model.classifier[1].in_features
            model.classifier[1] = nn.Sequential(
                nn.Dropout(0.3),
                nn.Linear(in_features, num_classes),
            )
            return model
        if arch_low == "efficientnet_v2_m":
            model = models.efficientnet_v2_m(weights=None)
            in_features = model.classifier[1].in_features
            model.classifier[1] = nn.Sequential(
                nn.Dropout(0.3),
                nn.Linear(in_features, num_classes),
            )
            return model
        if arch_low == "efficientnet_b0":
            model = models.efficientnet_b0(weights=None)
            in_features = model.classifier[1].in_features
            model.classifier[1] = nn.Sequential(
                nn.Dropout(0.3),
                nn.Linear(in_features, num_classes),
            )
            return model

        model = models.mobilenet_v3_small(weights=None)
        in_features = model.classifier[3].in_features
        model.classifier[3] = nn.Sequential(
            nn.Dropout(0.3),
            nn.Linear(in_features, num_classes),
        )
        return model

    def _infer_arch_from_state_dict(self, state_dict: Dict[str, Any]) -> str:
        keys = list(state_dict.keys())
        if any("stages." in k or "classifier.2." in k for k in keys):
            return "convnext_tiny"
        if any("features.7.0.block" in k for k in keys) and any("classifier.1." in k for k in keys):
            return "efficientnet_v2_s"
        return "mobilenet_v3_small"

    def _init_model(self):
        try:
            if not os.path.exists(self.model_path):
                self.model_status = "model_file_not_found"
                return

            checkpoint = torch.load(
                self.model_path,
                map_location=self.device,
                weights_only=True,
            )

            if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
                state_dict = checkpoint["model_state_dict"]
                checkpoint_classes = checkpoint.get("class_names")
                arch = checkpoint.get("arch") or self._infer_arch_from_state_dict(state_dict)
                self.timm_model_name = checkpoint.get("timm_model_name", self.timm_model_name)
                self.temperature = float(checkpoint.get("temperature", 1.0))
            else:
                state_dict = checkpoint
                checkpoint_classes = None
                arch = self._infer_arch_from_state_dict(state_dict)
                self.temperature = 1.0

            if checkpoint_classes is not None:
                if (
                    len(checkpoint_classes) == len(DISEASE_CLASSES)
                    and set(checkpoint_classes) == set(DISEASE_CLASSES)
                    and list(checkpoint_classes) != list(DISEASE_CLASSES)
                ):
                    raise ValueError("Model class order does not match DISEASE_CLASSES.")
                self.class_names = list(checkpoint_classes)

            model = self._build_architecture(arch, len(self.class_names))
            model.load_state_dict(state_dict)
            model = model.to(self.device)
            model.eval()

            self.torch_model = model
            self.model_arch = arch
            self.model_status = "trained_pytorch_model_loaded"
            print(f"[DiseasePredictor] Loaded {arch} on {self.device} ({len(self.class_names)} classes)", flush=True)
        except Exception as exc:
            self.torch_model = None
            self.model_status = f"model_load_error: {exc}"
            print(f"[DiseasePredictor] ERROR: {exc}", flush=True)

    def predict_image(
        self,
        image_bytes: bytes,
        crop_hint: Optional[str] = None,
        lang: str = "en",
    ) -> Dict[str, Any]:
        threshold = float(settings.DISEASE_CONFIDENCE_THRESHOLD)

        try:
            img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        except Exception as exc:
            return {
                "status": "error",
                "message": f"Invalid image format: {exc}",
                "confidence": 0.0,
                "is_uncertain": True,
                "threshold_applied": threshold,
            }

        if self.torch_model is None:
            err_msg = (
                "प्रशिक्षित रोग मॉडेल उपलब्ध नाही. सर्व्हर लॉग तपासा."
                if lang == "mr"
                else (
                    "प्रशिक्षित रोग मॉडल उपलब्ध नहीं है। सर्वर लॉग देखें।"
                    if lang == "hi"
                    else "The trained disease model is unavailable. Check the model path, weights, and server logs."
                )
            )
            return {
                "status": "error",
                "crop": "Unknown",
                "disease_name": "Model unavailable",
                "marathi_name": "मॉडेल उपलब्ध नाही",
                "hindi_name": "मॉडल उपलब्ध नहीं है",
                "confidence": 0.0,
                "is_uncertain": True,
                "threshold_applied": threshold,
                "severity": "uncertain",
                "affected_area_pct": None,
                "symptoms": [],
                "causes": [],
                "organic_treatment": [],
                "chemical_treatment": [],
                "prevention": [],
                "message": err_msg,
                "escalation_available": True,
                "model_engine": self.model_status,
                "second_opinion_used": False,
                "dual_ai_verified": False,
                "top_predictions": [],
            }

        is_leaf_sane, sanity_reason = self._check_leaf_sanity(img)
        if not is_leaf_sane:
            return self._reject_ood_image(
                reason=sanity_reason,
                top_conf=0.0,
                threshold=threshold,
                lang=lang,
            )

        roi_img, affected_pct = self._extract_leaf_roi_and_severity(img)
        return self._predict_torch(
            img=img,
            roi_img=roi_img,
            affected_pct=affected_pct,
            image_bytes=image_bytes,
            threshold=threshold,
            crop_hint=crop_hint,
            lang=lang,
        )

    def _check_leaf_sanity(self, img: Image.Image) -> Tuple[bool, str]:
        arr = np.array(img, dtype=np.float32)
        if float(np.std(arr)) < 12.0:
            return False, "monochromatic or flat canvas"

        hsv = np.array(img.convert("HSV"))
        v_mean = float(np.mean(hsv[:, :, 2]))
        if v_mean < 22.0 or v_mean > 248.0:
            return False, f"extreme lighting (brightness {v_mean:.0f}/255)"

        # Check blurriness on a normalized 384px thumbnail so high-res DSLR/phone photos aren't falsely flagged
        try:
            import cv2
            thumb = img.copy()
            thumb.thumbnail((384, 384))
            gray = cv2.cvtColor(np.array(thumb), cv2.COLOR_RGB2GRAY)
            if min(gray.shape[:2]) >= 120:
                lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
                if lap_var < 5.0:
                    return False, f"severely out-of-focus / blurry image (sharpness {lap_var:.1f})"
                # Reject high-frequency uniform random static noise (synthetic RGB noise has enormous pixel-to-pixel Laplacian > 3500)
                if lap_var > 3500.0:
                    return False, f"non-natural synthetic noise pattern (sharpness {lap_var:.0f})"
        except Exception:
            pass

        foliage_mask = (
            (hsv[:, :, 0] >= 10)
            & (hsv[:, :, 0] <= 130)
            & (hsv[:, :, 1] >= 22)
            & (hsv[:, :, 2] >= 22)
        )
        foliage_ratio = float(np.mean(foliage_mask))
        if foliage_ratio < 0.08:
            return False, f"insufficient foliage coloration ({foliage_ratio * 100:.1f}% plant pixels)"
        return True, "ok"

    def _extract_leaf_roi_and_severity(self, img: Image.Image) -> Tuple[Image.Image, float]:
        """
        1. Uses OpenCV HSV foliage segmentation to tighten crop around the primary leaf (removes cluttered soil/hand/sky).
        2. Estimates affected leaf area % (yellowing/browning/rust lesions inside foliage mask).
        """
        try:
            import cv2
            rgb = np.array(img)
            h, w = rgb.shape[:2]
            hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)

            # OpenCV HSV Hue is 0-179 (green foliage ~33-92, yellow/orange chlorosis ~18-32; exclude dark red-brown soil <18)
            leaf_mask = cv2.inRange(hsv, (18, 30, 30), (95, 255, 255))
            kernel = np.ones((5, 5), np.uint8)
            leaf_mask = cv2.morphologyEx(leaf_mask, cv2.MORPH_CLOSE, kernel)
            leaf_mask = cv2.morphologyEx(leaf_mask, cv2.MORPH_OPEN, kernel)

            # Estimate affected lesion % inside segmented leaf pixels
            total_leaf_px = int(np.count_nonzero(leaf_mask))
            if total_leaf_px > 50:
                # Healthy green range in OpenCV HSV: H in [33, 92], S >= 35, V >= 35
                healthy_mask = cv2.inRange(hsv, (33, 35, 35), (92, 255, 255))
                healthy_in_leaf = int(np.count_nonzero(cv2.bitwise_and(healthy_mask, leaf_mask)))
                diseased_ratio = max(0.0, min(95.0, (1.0 - healthy_in_leaf / total_leaf_px) * 100.0))
            else:
                diseased_ratio = 0.0

            # Extract tight bounding box of the largest leaf contour
            contours, _ = cv2.findContours(leaf_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            if contours:
                largest = max(contours, key=cv2.contourArea)
                x, y, bw, bh = cv2.boundingRect(largest)
                area_ratio = (bw * bh) / float(max(1, w * h))
                if 0.10 <= area_ratio <= 0.90:
                    pad_x = int(bw * 0.08)
                    pad_y = int(bh * 0.08)
                    x1 = max(0, x - pad_x)
                    y1 = max(0, y - pad_y)
                    x2 = min(w, x + bw + pad_x)
                    y2 = min(h, y + bh + pad_y)
                    if (x2 - x1) >= 48 and (y2 - y1) >= 48:
                        return img.crop((x1, y1, x2, y2)), round(diseased_ratio, 1)

            return img, round(diseased_ratio, 1)
        except Exception:
            return img, 0.0

    def _reject_ood_image(
        self,
        reason: str,
        top_conf: float = 0.0,
        threshold: float = 0.90,
        lang: str = "en",
    ) -> Dict[str, Any]:
        if lang == "mr":
            msg = "पानाचे स्पष्ट छायाचित्र नाही, कृपया पुन्हा फोटो काढा"
            sym = ["अपलोड केलेल्या छायाचित्रात पिकाचे पान स्पष्टपणे ओळखता येत नाही."]
            prev = ["नैसर्गिक सूर्यप्रकाशात एका पानाचा स्पष्ट आणि केंद्रित फोटो काढा."]
        elif lang == "hi":
            msg = "स्पष्ट पत्ती का चित्र नहीं, कृपया दोबारा फोटो लें"
            sym = ["अपलोड किए गए चित्र में फसल की पत्ती स्पष्ट रूप से दिखाई नहीं दे रही है।"]
            prev = ["प्राकृतिक रोशनी में एक पत्ती का स्पष्ट फोटो लें।"]
        else:
            msg = "Not a clear leaf image, please retake"
            sym = ["The uploaded image does not appear to contain a clear, recognizable crop leaf."]
            prev = ["Take a clear, focused photograph of an individual crop leaf in natural daylight."]

        return {
            "status": "rejected",
            "crop": "Unknown",
            "disease_name": "Not a clear leaf image",
            "marathi_name": "पानाचे स्पष्ट छायाचित्र नाही",
            "hindi_name": "स्पष्ट पत्ती का चित्र नहीं",
            "confidence": round(float(top_conf), 4),
            "is_uncertain": True,
            "threshold_applied": threshold,
            "severity": "uncertain",
            "affected_area_pct": None,
            "symptoms": sym,
            "causes": [
                f"Image failed leaf sanity check ({reason}). It may be off-target, monochromatic, blurred, or outside the plant foliage distribution."
            ],
            "organic_treatment": [],
            "chemical_treatment": [],
            "prevention": prev,
            "message": msg,
            "escalation_available": True,
            "model_engine": f"PyTorch-{self.model_arch} (Quality & OOD Guard)",
            "second_opinion_used": False,
            "dual_ai_verified": False,
            "top_predictions": [],
        }

    def _build_top_predictions(self, probs: np.ndarray, lang: str) -> List[Dict[str, Any]]:
        top_indices = np.argsort(probs)[::-1][:3]
        results = []
        for idx in top_indices:
            lbl = self.class_names[int(idx)]
            det = get_localized_disease_details(lbl, lang=lang)
            d_name = (
                det.get("name_mr") if lang == "mr"
                else (det.get("name_hi") if lang == "hi" else det.get("disease"))
            ) or det.get("disease") or lbl
            results.append({
                "label": lbl,
                "crop": det.get("crop", "Unknown"),
                "disease_name": d_name,
                "confidence": round(float(probs[int(idx)]), 4),
            })
        return results

    def _crop_hint_in_local_model(self, crop_hint: Optional[str]) -> Optional[str]:
        if not crop_hint:
            return None
        hint = crop_hint.strip().lower()
        if hint in ("", "auto", "auto detect", "auto-detect", "all"):
            return None
        crop_aliases = {
            "corn": ("corn", "maize", "मका", "मक्का"),
            "maize": ("corn", "maize", "मका", "मक्का"),
            "grape": ("grape", "grapes", "द्राक्ष", "अंगूर"),
            "potato": ("potato", "बटाटा", "आलू"),
            "tomato": ("tomato", "टोमॅटो", "टमाटर"),
            "apple": ("apple", "सफरचंद", "सेब"),
            "orange": ("orange", "citrus", "संत्रा", "संतरा", "मोसंबी"),
            "pepper": ("pepper", "chilli", "chili", "मिरची", "मिर्च"),
            "soybean": ("soybean", "सोयाबीन"),
            "strawberry": ("strawberry", "स्ट्रॉबेरी"),
            "squash": ("squash", "pumpkin", "भोपळा", "कद्दू"),
            "peach": ("peach", "पीच", "आड़ू"),
            "cherry": ("cherry", "चेरी"),
            "blueberry": ("blueberry", "ब्लूबेरी"),
            "raspberry": ("raspberry", "रास्पबेरी"),
            "cotton": ("cotton", "कापूस", "कपास"),
            "rice": ("rice", "paddy", "भात", "धान", "तांदूळ"),
            "wheat": ("wheat", "गहू", "गेहूं"),
            "sugarcane": ("sugarcane", "ऊस", "गन्ना"),
            "onion": ("onion", "कांदा", "प्याज"),
        }
        for crop, aliases in crop_aliases.items():
            if hint in aliases or any(a in hint for a in aliases):
                for cls in self.class_names:
                    if crop in cls.lower():
                        return crop
                return "external_crop"
        for cls in self.class_names:
            if hint in cls.lower():
                return hint
        return "external_crop"

    def _gemini_vision_second_opinion(
        self,
        image_bytes: bytes,
        crop_hint: Optional[str],
        lang: str,
        threshold: float,
    ) -> Optional[Dict[str, Any]]:
        api_key = settings.GEMINI_API_KEY
        if not api_key:
            return None
        try:
            import httpx

            img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
            img.thumbnail((768, 768))
            buf = io.BytesIO()
            img.save(buf, format="JPEG", quality=84)
            b64 = base64.b64encode(buf.getvalue()).decode("utf-8")

            lang_name = "Marathi" if lang == "mr" else ("Hindi" if lang == "hi" else "English")
            hint_clause = (
                f"Farmer selected crop hint: '{crop_hint}'."
                if crop_hint
                else "No crop hint selected; identify the crop from the leaf."
            )
            prompt = (
                f"You are an expert Indian plant pathologist (ICAR/MPKV agronomy specialist). "
                f"Inspect this leaf image. {hint_clause} "
                f"Respond strictly in JSON (all advice text in {lang_name} language). "
                "If this is NOT a real plant/leaf photograph (e.g. synthetic texture, wall, sky, face, random object), "
                "return {\"is_plant_leaf\": false, \"confidence\": 0.0}. "
                "Otherwise return ONLY JSON: "
                "{\"is_plant_leaf\": true, \"crop\": string, \"disease_name\": string, "
                "\"marathi_name\": string, \"hindi_name\": string, \"confidence\": number (0.0-1.0), "
                "\"severity\": \"none\"|\"low\"|\"medium\"|\"high\"|\"critical\", "
                "\"symptoms\": [string], \"causes\": [string], "
                "\"organic_treatment\": [string], \"chemical_treatment\": [string], \"prevention\": [string]}."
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
                "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
            }
            resp = httpx.post(url, json=payload, timeout=8.0)
            if resp.status_code != 200:
                return None
            raw_text = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            data = json.loads(raw_text)
            if isinstance(data, list) and data:
                data = data[0]
            if not isinstance(data, dict):
                return None
            if not data.get("is_plant_leaf"):
                return {"_not_plant_leaf": True}
            conf = float(data.get("confidence", 0.0))
            if conf < 0.72:
                return None

            msg = (
                f"Gemini Vision तज्ज्ञ पुनर्तपासणी (खात्री: {conf * 100:.1f}%)."
                if lang == "mr"
                else (
                    f"Gemini Vision विशेषज्ञ द्वितीय राय (विश्वसनीयता: {conf * 100:.1f}%)।"
                    if lang == "hi"
                    else f"Gemini Vision second-opinion diagnosis (confidence: {conf * 100:.1f}%)."
                )
            )
            return {
                "status": "success",
                "crop": data.get("crop", crop_hint or "Unknown"),
                "disease_name": data.get("disease_name", "Identified Condition"),
                "marathi_name": data.get("marathi_name", data.get("disease_name", "")),
                "hindi_name": data.get("hindi_name", data.get("disease_name", "")),
                "confidence": round(conf, 4),
                "is_uncertain": False,
                "threshold_applied": threshold,
                "severity": data.get("severity", "medium"),
                "symptoms": data.get("symptoms", []),
                "causes": data.get("causes", []),
                "organic_treatment": data.get("organic_treatment", []),
                "chemical_treatment": data.get("chemical_treatment", []),
                "prevention": data.get("prevention", []),
                "message": msg,
                "escalation_available": True,
                "model_engine": f"PyTorch-{self.model_arch} + Gemini Vision Second-Opinion",
                "second_opinion_used": True,
                "dual_ai_verified": False,
                "top_predictions": [],
            }
        except Exception:
            return None

    def _predict_torch(
        self,
        img: Image.Image,
        roi_img: Image.Image,
        affected_pct: float,
        image_bytes: bytes,
        threshold: float,
        crop_hint: Optional[str],
        lang: str = "en",
    ) -> Dict[str, Any]:
        from torchvision import transforms

        norm = transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
        base_tf = transforms.Compose([transforms.Resize((224, 224)), transforms.ToTensor(), norm])

        # Adaptive 2-view fast pass -> 5-view TTA only when needed (< 0.94)
        batch_fast = torch.stack([base_tf(img), base_tf(roi_img)]).to(self.device)
        with torch.inference_mode():
            out_fast = self.torch_model(batch_fast) / max(self.temperature, 0.05)
            probs_fast = torch.softmax(out_fast, dim=1)

        if float(probs_fast.mean(dim=0).max().item()) >= 0.94:
            probs = probs_fast.mean(dim=0).cpu().numpy()
            tta_tag = "2x Fast TTA + ROI"
        else:
            # Expand to full 5-view TTA (full, ROI, center, ROI-flip, ROI-sharp)
            w, h = img.size
            cx, cy = int(w * 0.09), int(h * 0.09)
            center_img = img.crop((cx, cy, max(cx + 1, w - cx), max(cy + 1, h - cy)))
            roi_flip = roi_img.transpose(Image.FLIP_LEFT_RIGHT)
            roi_sharp = ImageEnhance.Sharpness(roi_img).enhance(1.25)

            batch_extra = torch.stack([
                base_tf(center_img),
                base_tf(roi_flip),
                base_tf(roi_sharp),
            ]).to(self.device)
            with torch.inference_mode():
                out_extra = self.torch_model(batch_extra) / max(self.temperature, 0.05)
                probs_extra = torch.softmax(out_extra, dim=1)
            probs = torch.cat([probs_fast, probs_extra], dim=0).mean(dim=0).cpu().numpy()
            tta_tag = "5x TTA + ROI"

        top_idx = int(np.argmax(probs))
        sorted_probs = np.sort(probs)[::-1]
        top_conf = float(sorted_probs[0])
        second_conf = float(sorted_probs[1]) if len(sorted_probs) > 1 else 0.0
        margin = top_conf - second_conf
        entropy = float(-np.sum(probs * np.log(probs + 1e-12)))

        top_predictions = self._build_top_predictions(probs, lang=lang)
        hint_status = self._crop_hint_in_local_model(crop_hint)

        # Expanded external crop outside trained weights -> Gemini Vision
        if hint_status == "external_crop":
            gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
            if gem_res and gem_res.get("_not_plant_leaf"):
                return self._reject_ood_image(
                    reason="Gemini Vision confirmed image does not contain a plant leaf",
                    top_conf=top_conf,
                    threshold=threshold,
                    lang=lang,
                )
            if gem_res:
                gem_res["top_predictions"] = top_predictions
                gem_res["affected_area_pct"] = affected_pct
                return gem_res

        # For 66 classes (max entropy ~4.19), only hard-reject as OOD if diffuse near-uniform entropy (>3.65)
        if entropy > 3.65 or (margin < 0.02 and top_conf < 0.12):
            return self._reject_ood_image(
                reason=f"high softmax entropy ({entropy:.2f}) / low class margin ({margin:.3f})",
                top_conf=top_conf,
                threshold=threshold,
                lang=lang,
            )

        pred_label = self.class_names[top_idx]

        # Crop-hint consistency & intra-crop probability calibration
        if hint_status and hint_status != "external_crop":
            predicted_crop = DISEASE_DETAILS.get(pred_label, {}).get("crop", "").lower()
            expected_names = {
                "corn": "corn / maize",
                "maize": "corn / maize",
                "grape": "grape",
                "potato": "potato",
                "tomato": "tomato",
                "apple": "apple",
                "orange": "orange / citrus",
                "pepper": "chilli / bell pepper",
                "soybean": "soybean",
                "strawberry": "strawberry",
                "squash": "squash / cucurbit",
                "peach": "peach",
                "cherry": "cherry",
                "blueberry": "blueberry",
                "raspberry": "raspberry",
                "cotton": "cotton",
                "rice": "rice",
                "wheat": "wheat",
                "sugarcane": "sugarcane",
                "onion": "onion",
            }
            expected = expected_names.get(hint_status, hint_status)
            if predicted_crop and expected not in predicted_crop and predicted_crop != expected:
                # Check intra-crop mass before rejecting as mismatch
                crop_indices = [
                    i for i, cname in enumerate(self.class_names)
                    if hint_status in cname.lower() or expected in DISEASE_DETAILS.get(cname, {}).get("crop", "").lower()
                ]
                crop_mass = float(sum(probs[i] for i in crop_indices)) if crop_indices else 0.0
                if crop_mass >= 0.20 and crop_indices:
                    best_in_crop_idx = max(crop_indices, key=lambda i: probs[i])
                    pred_label = self.class_names[best_in_crop_idx]
                    intra_conf = float(probs[best_in_crop_idx] / crop_mass)
                    if intra_conf >= 0.72:
                        top_conf = max(float(probs[best_in_crop_idx]), min(0.89, intra_conf))
                    else:
                        top_conf = float(probs[best_in_crop_idx])
                else:
                    mismatch_msg = (
                        "निवडलेले पीक आणि छायाचित्रातील पीक जुळत नाही. कृपया पीक निवड किंवा फोटो तपासा."
                        if lang == "mr"
                        else (
                            "चयनित फसल और चित्र की फसल मेल नहीं खाती। कृपया जांचें।"
                            if lang == "hi"
                            else "The predicted crop does not match the selected crop. Please verify the image and crop selection."
                        )
                    )
                    return {
                        "status": "uncertain",
                        "crop": expected,
                        "disease_name": "Crop mismatch",
                        "marathi_name": "पीक जुळत नाही",
                        "hindi_name": "फसल मेल नहीं खाती",
                        "confidence": round(top_conf, 4),
                        "is_uncertain": True,
                        "threshold_applied": threshold,
                        "severity": "uncertain",
                        "affected_area_pct": affected_pct,
                        "symptoms": [],
                        "causes": [],
                        "organic_treatment": [],
                        "chemical_treatment": [],
                        "prevention": [],
                        "message": mismatch_msg,
                        "escalation_available": True,
                        "model_engine": f"PyTorch-{self.model_arch} ({tta_tag})",
                        "second_opinion_used": False,
                        "dual_ai_verified": False,
                        "top_predictions": top_predictions,
                    }

        # Dual-AI Cross-Verification for borderline confidence (< threshold) or critical severity
        severity = DISEASE_DETAILS.get(pred_label, {}).get("severity", "medium")
        dual_verified = False
        model_engine_label = f"PyTorch-{self.model_arch} ({tta_tag})"

        if top_conf < threshold:
            gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
            if gem_res and gem_res.get("_not_plant_leaf"):
                return self._reject_ood_image(
                    reason="Gemini Vision confirmed image does not contain a plant leaf",
                    top_conf=top_conf,
                    threshold=threshold,
                    lang=lang,
                )
            if gem_res:
                gem_res["top_predictions"] = top_predictions
                gem_res["affected_area_pct"] = 0.0 if "healthy" in gem_res.get("disease_name", "").lower() else affected_pct
                return gem_res
        elif severity == "critical" and top_conf < 0.96:
            gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
            if gem_res and not gem_res.get("_not_plant_leaf"):
                local_crop = DISEASE_DETAILS.get(pred_label, {}).get("crop", "").lower().split("/")[0].strip()
                gem_crop = (gem_res.get("crop") or "").lower()
                if local_crop and local_crop in gem_crop:
                    dual_verified = True
                    model_engine_label = f"ConvNeXt-Tiny ({tta_tag}) + Gemini Vision (Dual-AI Verified)"

        final_affected = 0.0 if "healthy" in pred_label.lower() else affected_pct
        res = self._format_response(
            pred_label=pred_label,
            confidence=top_conf,
            threshold=threshold,
            model_type=model_engine_label,
            lang=lang,
            top_predictions=top_predictions,
            affected_area_pct=final_affected,
            dual_ai_verified=dual_verified,
        )
        return res

    def _format_response(
        self,
        pred_label: str,
        confidence: float,
        threshold: float,
        model_type: str,
        lang: str = "en",
        top_predictions: Optional[List[Dict[str, Any]]] = None,
        affected_area_pct: Optional[float] = None,
        dual_ai_verified: bool = False,
    ) -> Dict[str, Any]:
        details = get_localized_disease_details(pred_label, lang=lang)
        is_uncertain = confidence < threshold

        if is_uncertain:
            if lang == "mr":
                msg = f"निदान खात्री {confidence * 100:.1f}%, ही किमान मर्यादा {threshold * 100:.0f}% पेक्षा कमी आहे."
                sympt = ["मॉडेलची खात्री मर्यादा निकषांपेक्षा कमी आहे."]
                causes = ["छायाचित्र अस्पष्ट असू शकते किंवा मॉडेलच्या प्रशिक्षण डेटाबाहेरील असू शकते."]
                org = ["उपचारापूर्वी कृषी तज्ज्ञांचा सल्ला घ्या."]
                chem = ["खात्री नसताना कोणतीही रासायनिक फवारणी करू नका."]
                prev = ["दिवसाच्या प्रकाशात पानाचा स्पष्ट फोटो काढून स्थानिक कृषी अधिकाऱ्यांशी संपर्क साधा."]
            elif lang == "hi":
                msg = f"निदान विश्वसनीयता {confidence * 100:.1f}%, यह सीमा {threshold * 100:.0f}% से कम है।"
                sympt = ["मॉडल की भविष्यवाणी निर्धारित सीमा से कम है।"]
                causes = ["चित्र अस्पष्ट हो सकता है या मॉडल के प्रशिक्षण डेटा से बाहर हो सकता है।"]
                org = ["उपचार से पहले विशेषज्ञ की सलाह लें।"]
                chem = ["पुष्टि के बिना रासायनिक छिड़काव न करें।"]
                prev = ["दिन की रोशनी में स्पष्ट फोटो लें और कृषि विशेषज्ञ से सलाह लें।"]
            else:
                msg = f"Prediction confidence is {confidence * 100:.1f}%, below the {threshold * 100:.0f}% threshold."
                sympt = ["The model prediction confidence is below the configured threshold."]
                causes = ["The image may be ambiguous or outside the model's training distribution."]
                org = ["Seek expert confirmation before treatment."]
                chem = ["Avoid unverified chemical spraying."]
                prev = ["Take a clear leaf photo in daylight and consult a local agriculture expert."]

            return {
                "status": "uncertain",
                "crop": details.get("crop_en", "Unknown"),
                "disease_name": "Uncertain",
                "marathi_name": "खात्रीशीर निदान नाही",
                "hindi_name": "संदेहास्पद निदान",
                "confidence": round(confidence, 4),
                "is_uncertain": True,
                "threshold_applied": threshold,
                "severity": "uncertain",
                "affected_area_pct": affected_area_pct,
                "symptoms": sympt,
                "causes": causes,
                "organic_treatment": org,
                "chemical_treatment": chem,
                "prevention": prev,
                "message": msg,
                "escalation_available": True,
                "model_engine": model_type,
                "second_opinion_used": False,
                "dual_ai_verified": False,
                "top_predictions": top_predictions or [],
            }

        success_msg = (
            f"निदान खात्री: {confidence * 100:.1f}%. उपचारापूर्वी स्थानिक कृषी तज्ज्ञांशी खात्री करा."
            if lang == "mr"
            else (
                f"निदान विश्वसनीयता: {confidence * 100:.1f}%. उपचार से पहले कृषि विशेषज्ञ से पुष्टि करें।"
                if lang == "hi"
                else f"Prediction confidence: {confidence * 100:.1f}%. Confirm the diagnosis before treatment."
            )
        )

        return {
            "status": "success",
            "crop": details.get("crop", "Unknown"),
            "disease_name": details.get("disease", pred_label),
            "marathi_name": details.get("name_mr", ""),
            "hindi_name": details.get("name_hi", ""),
            "confidence": round(confidence, 4),
            "is_uncertain": False,
            "threshold_applied": threshold,
            "severity": details.get("severity", "medium"),
            "affected_area_pct": affected_area_pct,
            "symptoms": details.get("symptoms", []),
            "causes": details.get("causes", []),
            "organic_treatment": details.get("organic_treatment", []),
            "chemical_treatment": details.get("chemical_treatment", []),
            "prevention": details.get("prevention", []),
            "message": success_msg,
            "escalation_available": True,
            "model_engine": model_type,
            "second_opinion_used": False,
            "dual_ai_verified": dual_ai_verified,
            "top_predictions": top_predictions or [],
        }


disease_predictor = DiseasePredictor()
