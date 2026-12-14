from __future__ import annotations

import base64
import ctypes
import gc
import io
import json
import os
import threading
from typing import Dict, Any, Optional, List, Tuple
import numpy as np
from PIL import Image, ImageEnhance


def _trim_process_memory() -> None:
    """Reclaim Python cyclic garbage and ask Linux glibc to return freed heap arenas to OS."""
    gc.collect()
    try:
        ctypes.CDLL("libc.so.6").malloc_trim(0)
    except Exception:
        pass

_FORCE_ONNX = os.getenv("USE_ONNX_RUNTIME", "").lower() in ("1", "true", "yes")
if not _FORCE_ONNX:
    try:
        import torch
        import torch.nn as nn
        import torchvision.models as models
    except ImportError:  # Lightweight production images (e.g. Render 512MB) serve ONNX without PyTorch
        torch = None  # type: ignore[assignment]
        nn = None  # type: ignore[assignment]
        models = None  # type: ignore[assignment]
else:
    torch = None  # type: ignore[assignment]
    nn = None  # type: ignore[assignment]
    models = None  # type: ignore[assignment]

from server.app.core.config import settings
from server.ml_engine.disease_detector.labels import (
    DISEASE_CLASSES,
    DISEASE_DETAILS,
    get_localized_disease_details,
)

_IMAGENET_MEAN = np.array([0.485, 0.456, 0.406], dtype=np.float32).reshape(1, 1, 3)
_IMAGENET_STD = np.array([0.229, 0.224, 0.225], dtype=np.float32).reshape(1, 1, 3)


class DiseasePredictor:
    def __init__(self, model_path: Optional[str] = None):
        base_dir = os.path.dirname(os.path.abspath(__file__))
        self._explicit_model_path = model_path is not None
        if model_path is None:
            model_path = os.path.join(base_dir, "best_disease_model.pth")

        self.model_path = model_path
        self.torch_model = None
        self.onnx_session = None
        self.device = torch.device("cuda" if torch.cuda.is_available() else "cpu") if torch is not None else "cpu"
        self.model_status = "uninitialized"
        self.model_arch = "mobilenet_v3_small"
        self.timm_model_name = "convnext_tiny.fb_in22k_ft_in1k"
        self.temperature = 1.0
        self.class_names: List[str] = list(DISEASE_CLASSES)
        self.orange_model = None
        self.orange_onnx_session = None
        self._orange_onnx_path: Optional[str] = None
        self._orange_lock = threading.Lock()
        self.orange_classes: List[str] = []
        self.orange_temp = 1.0

        force_onnx = os.getenv("USE_ONNX_RUNTIME", "").lower() in ("1", "true", "yes")
        if torch is None or force_onnx or self.model_path.endswith(".onnx"):
            self._init_onnx_model()
            self._init_onnx_orange_metadata()
        else:
            self._init_model()
            self._init_orange_specialist()

    def _build_architecture(self, arch: str, num_classes: int) -> Any:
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

            self._validate_class_order(checkpoint_classes)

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

    @staticmethod
    def _create_ort_session(onnx_path: str):
        import onnxruntime as ort

        opts = ort.SessionOptions()
        opts.intra_op_num_threads = 1
        opts.inter_op_num_threads = 1
        opts.enable_mem_pattern = True
        opts.enable_cpu_mem_arena = False
        try:
            opts.add_session_config_entry("session.intra_op.allow_spinning", "0")
        except Exception:
            pass
        return ort.InferenceSession(onnx_path, sess_options=opts, providers=["CPUExecutionProvider"])

    def _resolve_onnx_path(self, path: str) -> str:
        if path.endswith(".onnx"):
            return path
        if path.endswith(".pth"):
            return f"{path[:-4]}.onnx"
        return f"{path}.onnx"

    def _validate_class_order(self, checkpoint_classes: Optional[List[str]]) -> None:
        if checkpoint_classes is not None:
            if (
                len(checkpoint_classes) == len(DISEASE_CLASSES)
                and set(checkpoint_classes) == set(DISEASE_CLASSES)
                and list(checkpoint_classes) != list(DISEASE_CLASSES)
            ):
                raise ValueError("Model class order does not match DISEASE_CLASSES.")
            self.class_names = list(checkpoint_classes)

    def _init_onnx_model(self):
        try:
            onnx_path = self._resolve_onnx_path(self.model_path)
            if not os.path.exists(onnx_path):
                # In explicit-path error tests (e.g. non_existent.pth or corrupt file), surface exact error status
                if self._explicit_model_path and os.path.exists(self.model_path):
                    raise ValueError("Invalid ONNX model checkpoint")
                self.model_status = "model_file_not_found"
                return

            meta_path = f"{onnx_path}.json"
            if os.path.exists(meta_path):
                with open(meta_path, "r", encoding="utf-8") as f:
                    meta = json.load(f)
                self._validate_class_order(meta.get("class_names"))
                self.model_arch = meta.get("arch", "timm_convnext_tiny")
                self.timm_model_name = meta.get("timm_model_name", self.timm_model_name)
                self.temperature = float(meta.get("temperature", 1.0))

            self.onnx_session = self._create_ort_session(onnx_path)
            self.model_status = "trained_onnx_model_loaded"
            print(f"[DiseasePredictor] Loaded ONNX {self.model_arch} ({len(self.class_names)} classes)", flush=True)
        except Exception as exc:
            self.onnx_session = None
            self.model_status = f"model_load_error: {exc}"
            print(f"[DiseasePredictor] ONNX ERROR: {exc}", flush=True)

    def _init_onnx_orange_metadata(self):
        orange_onnx = os.path.join(os.path.dirname(self.model_path), "orange_disease_model.onnx")
        meta_path = f"{orange_onnx}.json"
        if not os.path.exists(orange_onnx) or not os.path.exists(meta_path):
            return
        try:
            with open(meta_path, "r", encoding="utf-8") as f:
                meta = json.load(f)
            classes = meta.get("class_names") or []
            if not classes:
                return
            self._orange_onnx_path = orange_onnx
            self.orange_classes = list(classes)
            self.orange_temp = float(meta.get("temperature", 1.0))
            print(f"[DiseasePredictor] Registered Orange Specialist ONNX ({len(self.orange_classes)} classes, lazy)", flush=True)
        except Exception as exc:
            self._orange_onnx_path = None
            print(f"[DiseasePredictor] Orange ONNX metadata skipped: {exc}", flush=True)

    def _init_orange_specialist(self):
        orange_pth = os.path.join(os.path.dirname(self.model_path), "orange_disease_model.pth")
        if not os.path.exists(orange_pth) or torch is None:
            return
        try:
            ckpt = torch.load(orange_pth, map_location=self.device, weights_only=True)
            classes = ckpt.get("class_names") or []
            arch = ckpt.get("arch", "timm_convnext_tiny")
            if not classes:
                return
            model = self._build_architecture(arch, len(classes))
            model.load_state_dict(ckpt["model_state_dict"])
            model = model.to(self.device)
            model.eval()
            self.orange_model = model
            self.orange_classes = list(classes)
            self.orange_temp = float(ckpt.get("temperature", 1.0))
            print(f"[DiseasePredictor] Loaded Orange Specialist ({len(self.orange_classes)} classes)", flush=True)
        except Exception as exc:
            self.orange_model = None
            print(f"[DiseasePredictor] Orange specialist skipped: {exc}", flush=True)

    def predict_image(
        self,
        image_bytes: bytes,
        crop_hint: Optional[str] = None,
        lang: str = "en",
    ) -> Dict[str, Any]:
        threshold = float(settings.DISEASE_CONFIDENCE_THRESHOLD)

        try:
            img = Image.open(io.BytesIO(image_bytes))
            img.draft("RGB", (768, 768))
            img = img.convert("RGB")
            # Cap high-MP camera photos (e.g. 4000x3000) before numpy/OpenCV ops to prevent 200+ MB spikes
            img.thumbnail((768, 768), Image.Resampling.BILINEAR)
        except Exception as exc:
            return {
                "status": "error",
                "message": f"Invalid image format: {exc}",
                "confidence": 0.0,
                "is_uncertain": True,
                "threshold_applied": threshold,
            }

        if self.torch_model is None and self.onnx_session is None:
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

        try:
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
        finally:
            # In 512 MB cloud ONNX mode, release the secondary Orange Specialist session after use
            if _FORCE_ONNX and self.orange_onnx_session is not None:
                with self._orange_lock:
                    self.orange_onnx_session = None
                _trim_process_memory()

    def _check_leaf_sanity(self, img: Image.Image) -> Tuple[bool, str]:
        thumb = img.copy()
        thumb.thumbnail((384, 384), Image.Resampling.BILINEAR)
        arr = np.asarray(thumb, dtype=np.float32)
        if float(np.std(arr)) < 12.0:
            return False, "monochromatic or flat canvas"

        hsv = np.asarray(thumb.convert("HSV"))
        v_mean = float(np.mean(hsv[:, :, 2]))
        if v_mean < 22.0 or v_mean > 248.0:
            return False, f"extreme lighting (brightness {v_mean:.0f}/255)"

        # Check blurriness on the normalized 384px thumbnail so high-res DSLR/phone photos aren't falsely flagged
        try:
            import cv2
            gray = cv2.cvtColor(np.asarray(thumb), cv2.COLOR_RGB2GRAY)
            if min(gray.shape[:2]) >= 120:
                lap_var = float(cv2.Laplacian(gray, cv2.CV_64F).var())
                if lap_var < 5.0:
                    return False, f"severely out-of-focus / blurry image (sharpness {lap_var:.1f})"
                # Reject high-frequency uniform random static noise (synthetic RGB noise has enormous pixel-to-pixel Laplacian > 3500)
                if lap_var > 3500.0:
                    return False, f"non-natural synthetic noise pattern (sharpness {lap_var:.0f})"
        except Exception:
            pass

        # Accept green foliage (hue 12-130) AND ripe fruit peel tones (orange/citrus/pomegranate/mango hue 0-25 & 165-179)
        plant_mask = (
            (
                (hsv[:, :, 0] >= 10)
                & (hsv[:, :, 0] <= 130)
                & (hsv[:, :, 1] >= 22)
                & (hsv[:, :, 2] >= 22)
            )
            | (
                ((hsv[:, :, 0] <= 26) | (hsv[:, :, 0] >= 165))
                & (hsv[:, :, 1] >= 55)
                & (hsv[:, :, 2] >= 40)
            )
        )
        foliage_ratio = float(np.mean(plant_mask))
        if foliage_ratio < 0.08:
            return False, f"insufficient plant/fruit coloration ({foliage_ratio * 100:.1f}% plant pixels)"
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
            causes = [f"पानाची गुणवत्ता किंवा स्पष्टता तपासणी अपयशी ठरली ({reason}). फोटो अंधुक किंवा चुकीचा असू शकतो."]
            prev = ["नैसर्गिक सूर्यप्रकाशात एका पानाचा स्पष्ट आणि केंद्रित फोटो काढा."]
            crop_disp = "अज्ञात"
        elif lang == "hi":
            msg = "स्पष्ट पत्ती का चित्र नहीं, कृपया दोबारा फोटो लें"
            sym = ["अपलोड किए गए चित्र में फसल की पत्ती स्पष्ट रूप से दिखाई नहीं दे रही है।"]
            causes = [f"पत्ती गुणवत्ता जांच असफल रही ({reason})। चित्र धुंधला या फसल के बाहर का हो सकता है।"]
            prev = ["प्राकृतिक रोशनी में एक पत्ती का स्पष्ट फोटो लें।"]
            crop_disp = "अज्ञात"
        else:
            msg = "Not a clear leaf image, please retake"
            sym = ["The uploaded image does not appear to contain a clear, recognizable crop leaf."]
            causes = [f"Image failed leaf sanity check ({reason}). It may be off-target, monochromatic, blurred, or outside the plant foliage distribution."]
            prev = ["Take a clear, focused photograph of an individual crop leaf in natural daylight."]
            crop_disp = "Unknown"

        return {
            "status": "rejected",
            "crop": crop_disp,
            "disease_name": "Not a clear leaf image",
            "marathi_name": "पानाचे स्पष्ट छायाचित्र नाही",
            "hindi_name": "स्पष्ट पत्ती का चित्र नहीं",
            "confidence": round(float(top_conf), 4),
            "is_uncertain": True,
            "threshold_applied": threshold,
            "severity": "uncertain",
            "affected_area_pct": None,
            "symptoms": sym,
            "causes": causes,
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

    SUPPORTED_CROP_WHITELIST = (
        "Tomato, Potato, Grape, Corn / Maize, Orange / Citrus / Mosambi, Lemon, "
        "Soybean, Chilli / Bell Pepper, Strawberry, Apple, Squash, Peach, Cherry, "
        "Blueberry, Raspberry, Cotton, Rice, Wheat, Sugarcane, Onion, Pomegranate, "
        "Banana, Mango, Guava, Papaya, Custard Apple, Chikoo / Sapota, Watermelon, "
        "Muskmelon, Coconut, Turmeric, Ginger, Jowar / Sorghum, Bajra / Pearl Millet, "
        "Groundnut / Peanut, Chickpea / Harbhara, Pigeonpea / Tur / Arhar, "
        "Green Gram / Moong, Black Gram / Urad, Lentil / Masoor, Kidney Bean / Rajma, Moth Bean / Matki, Coffee, Jute"
    )

    def _reject_unsupported_crop(
        self,
        detected_plant: str = "",
        top_conf: float = 0.0,
        threshold: float = 0.90,
        lang: str = "en",
    ) -> Dict[str, Any]:
        plant_tag = f" ({detected_plant})" if detected_plant else ""
        if lang == "mr":
            msg = (
                f"हा फोटो आमच्या यादीतील पिकाचा किंवा फळाचा वाटत नाही{plant_tag}. "
                "कृपया संत्रा, मोसंबी, कापूस, सोयाबीन, कांदा, टोमॅटो, द्राक्ष, डाळिंब, आंबा, केळी किंवा गहू यांसारख्या समर्थित पिकाचा स्पष्ट फोटो अपलोड करा."
            )
            sym = [f"ओळखलेली वनस्पती आमच्या कृषी पीक/फळ यादीबाहेरील आहे{plant_tag}."]
            causes = ["इतर जंगली वनस्पती, शोभेची झाडे किंवा यादीबाहेरील पानांवर चुकीचा औषध सल्ला टाळण्यासाठी ही सुरक्षा तपासणी लावली आहे."]
            prev = ["कृपया वरील यादीतून योग्य पीक निवडून त्या पिकाचे स्पष्ट पान किंवा फळ स्कॅन करा."]
            crop_disp = "यादीबाहेरील वनस्पती"
        elif lang == "hi":
            msg = (
                f"यह फोटो हमारी सूचीबद्ध फसल या फल की पत्ती/फल नहीं लग रहा है{plant_tag}। "
                "कृपया संतरा, मौसंबी, कपास, सोयाबीन, प्याज, टमाटर, अंगूर, अनार, आम, केला या गेहूं जैसी समर्थित फसल का स्पष्ट फोटो अपलोड करें।"
            )
            sym = [f"पहचाना गया पौधा हमारी समर्थित फसल/फल सूची से बाहर है{plant_tag}।"]
            causes = ["गैर-कृषि पौधों, खरपतवार या सजावटी पत्तियों पर गलत दवा की सलाह रोकने के लिए यह सुरक्षा जांच लागू है।"]
            prev = ["कृपया सूची से सही फसल चुनकर उसी फसल की पत्ती या फल की स्पष्ट फोटो लें।"]
            crop_disp = "सूची से बाहर का पौधा"
        else:
            msg = (
                f"This does not appear to be a leaf or fruit from our supported crops & fruits{plant_tag}. "
                "Please upload a clear photo of a supported crop (e.g., Orange, Mosambi, Cotton, Soybean, Onion, Tomato, Grape, Pomegranate, Mango, Banana, Wheat, Rice)."
            )
            sym = [f"Detected foliage/object is outside KrishiMitra's supported agricultural crops & fruits{plant_tag}."]
            causes = ["Unsupported-plant safety gate blocked diagnosis to prevent unsafe pesticide/fungicide suggestions on wild weeds or non-crop plants."]
            prev = ["Upload a clear daylight photo of a leaf or fruit belonging to one of the supported crop chips above."]
            crop_disp = "Unsupported Crop"

        return {
            "status": "rejected",
            "crop": crop_disp,
            "disease_name": "Unsupported plant / non-crop leaf",
            "marathi_name": "सूचीबाहेरील वनस्पती / पीक नाही",
            "hindi_name": "असमर्थित पौधा / फसल नहीं",
            "confidence": round(float(top_conf), 4),
            "is_uncertain": True,
            "threshold_applied": threshold,
            "severity": "uncertain",
            "affected_area_pct": None,
            "symptoms": sym,
            "causes": causes,
            "organic_treatment": [],
            "chemical_treatment": [],
            "prevention": prev,
            "message": msg,
            "escalation_available": False,
            "model_engine": "Gemini Vision + Closed-Scope Crop Safety Gate",
            "second_opinion_used": True,
            "dual_ai_verified": False,
            "top_predictions": [],
        }

    def _resolve_gemini_guard_flag(
        self, gem_res: Optional[Dict[str, Any]], top_conf: float, threshold: float, lang: str
    ) -> Optional[Dict[str, Any]]:
        if not gem_res:
            return None
        if gem_res.get("_not_plant_leaf"):
            return self._reject_ood_image(
                reason="Gemini Vision confirmed image does not contain a plant leaf or fruit",
                top_conf=top_conf,
                threshold=threshold,
                lang=lang,
            )
        if gem_res.get("_unsupported_crop"):
            return self._reject_unsupported_crop(
                detected_plant=gem_res.get("_detected_plant", ""),
                top_conf=top_conf,
                threshold=threshold,
                lang=lang,
            )
        return None

    def _build_top_predictions(
        self, probs: np.ndarray, lang: str, class_list: Optional[List[str]] = None
    ) -> List[Dict[str, Any]]:
        names = class_list if class_list is not None else self.class_names
        top_indices = np.argsort(probs)[::-1][:3]
        results = []
        for idx in top_indices:
            lbl = names[int(idx)]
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
            "orange": ("orange", "citrus", "mosambi", "संत्रा", "संतरा", "मोसंबी", "मौसंबी"),
            "lemon": ("lemon", "lime", "लिंबू", "नींबू"),
            "pomegranate": ("pomegranate", "डाळिंब", "अनार"),
            "banana": ("banana", "केळी", "केला"),
            "mango": ("mango", "आंबा", "आम"),
            "guava": ("guava", "पेरू", "अमरूद"),
            "papaya": ("papaya", "पपई", "पपीता"),
            "custard_apple": ("custard", "sitaphal", "सीताफळ", "शरीफा"),
            "watermelon": ("watermelon", "कलिंगड", "तरबूज"),
            "turmeric": ("turmeric", "हळद", "हल्दी"),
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
            "jowar": ("jowar", "sorghum", "ज्वारी", "ज्वार"),
            "bajra": ("bajra", "pearl millet", "बाजरी", "बाजरा"),
            "groundnut": ("groundnut", "peanut", "भुईमूग", "मूंगफली"),
            "chickpea": ("chickpea", "gram", "harbhara", "chana", "हरभरा", "चना"),
            "pigeonpea": ("pigeonpea", "tur", "arhar", "तूर", "अरहर"),
            "mungbean": ("mungbean", "moong", "green gram", "मूग", "मूंग"),
            "blackgram": ("blackgram", "urad", "black gram", "उडीद", "उड़द"),
            "lentil": ("lentil", "masoor", "मसूर"),
            "mothbean": ("moth", "matki", "मटकी", "मोठ"),
            "kidneybean": ("kidney bean", "rajma", "घेवडा", "राजमा"),
            "chikoo": ("chikoo", "sapota", "चिकू", "चीकू"),
            "muskmelon": ("muskmelon", "खरबूज", "खरबूजा"),
            "ginger": ("ginger", "आले", "अदरक"),
            "coconut": ("coconut", "नारळ", "नारियल"),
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

    def _match_verified_disease_label(self, crop: str, disease_name: str) -> Optional[str]:
        """Match a Gemini-detected crop+disease pair back to our certified ICAR/MPKV DISEASE_DETAILS entry."""
        c_low = (crop or "").lower().strip()
        d_low = (disease_name or "").lower().strip()
        if not c_low or not d_low:
            return None
        d_tokens = {w for w in d_low.replace("(", " ").replace(")", " ").replace("_", " ").split() if len(w) > 3}
        best_label = None
        best_score = 0
        for lbl, info in DISEASE_DETAILS.items():
            entry_crop = (info.get("crop") or "").lower()
            entry_crop_words = {w.strip() for w in entry_crop.replace("/", " ").split() if len(w.strip()) > 2}
            c_words = {w.strip() for w in c_low.replace("/", " ").split() if len(w.strip()) > 2}
            if not (c_words & entry_crop_words) and c_low not in entry_crop and entry_crop not in c_low:
                continue
            cand_text = " ".join([
                lbl.replace("___", " ").replace("_", " ").lower(),
                (info.get("disease") or "").lower(),
            ])
            score = sum(1 for tok in d_tokens if tok in cand_text)
            if "healthy" in d_low and "healthy" in lbl.lower():
                score += 5
            if score > best_score:
                best_score = score
                best_label = lbl
        return best_label if best_score >= 1 else None

    @staticmethod
    def _needs_devanagari_translation(items: List[str]) -> bool:
        if not items:
            return False
        joined = " ".join(str(x) for x in items)
        alpha_chars = [ch for ch in joined if ch.isalpha()]
        if not alpha_chars:
            return False
        deva_chars = sum(1 for ch in alpha_chars if "\u0900" <= ch <= "\u097f")
        return (deva_chars / len(alpha_chars)) < 0.35

    def _translate_advice_fields(
        self,
        api_key: str,
        payload_dict: Dict[str, Any],
        lang: str,
    ) -> Optional[Dict[str, Any]]:
        """Translate English disease advisory lists cleanly into Marathi or Hindi script."""
        if lang not in ("mr", "hi"):
            return None
        target_lang = "Marathi (मराठी Devanagari script)" if lang == "mr" else "Hindi (हिन्दी Devanagari script)"
        try:
            import httpx

            src = {
                "crop": payload_dict.get("crop", ""),
                "disease_name": payload_dict.get("disease_name", ""),
                "symptoms": payload_dict.get("symptoms", []),
                "causes": payload_dict.get("causes", []),
                "organic_treatment": payload_dict.get("organic_treatment", []),
                "chemical_treatment": payload_dict.get("chemical_treatment", []),
                "prevention": payload_dict.get("prevention", []),
            }
            prompt = (
                f"Translate every single field value of the following JSON object accurately into natural farmer-friendly {target_lang}. "
                "Keep chemical dosages (e.g., g/L, ml/L, %, ppm) clear and accurate, preserve array lengths, and output ONLY valid JSON matching the exact keys:\n"
                f"{json.dumps(src, ensure_ascii=False)}"
            )
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{settings.GEMINI_MODEL}:generateContent?key={api_key}"
            body = {
                "contents": [{"parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.1, "responseMimeType": "application/json"},
            }
            resp = httpx.post(url, json=body, timeout=6.0)
            if resp.status_code != 200:
                return None
            out_txt = resp.json()["candidates"][0]["content"]["parts"][0]["text"]
            parsed = json.loads(out_txt)
            return parsed if isinstance(parsed, dict) else None
        except Exception:
            return None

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

            lang_name = "Marathi (मराठी, Devanagari script)" if lang == "mr" else ("Hindi (हिन्दी, Devanagari script)" if lang == "hi" else "English")
            hint_clause = (
                f"Farmer selected crop hint: '{crop_hint}'."
                if crop_hint
                else "No crop hint selected; identify the crop or fruit from the photo."
            )
            prompt = (
                f"You are an expert Indian plant pathologist (ICAR / MPKV Rahuri / NRC Citrus Nagpur agronomy specialist). "
                f"Inspect this image. Supported agricultural crops & fruits ONLY: [{self.SUPPORTED_CROP_WHITELIST}]. {hint_clause} "
                f"CRITICAL LANGUAGE REQUIREMENT: You MUST write ALL human-readable fields ('disease_name', 'symptoms', 'causes', 'organic_treatment', 'chemical_treatment', 'prevention') strictly in {lang_name}. "
                f"{'Do NOT output English sentences for symptoms, causes, organic_treatment, chemical_treatment, or prevention.' if lang in ('mr', 'hi') else ''} "
                "Respond strictly in JSON. "
                "1) If this is NOT a real plant, leaf, or agricultural fruit photograph (e.g. wall, sky, face, random non-plant object, synthetic noise), "
                "return {\"is_plant_leaf\": false, \"is_supported_crop\": false, \"confidence\": 0.0}. "
                "2) If it IS a plant/leaf/fruit, check if it genuinely belongs to one of the supported agricultural crops & fruits above. "
                "If it is an unrelated wild weed, ornamental/garden plant (e.g., Neem, Rose, Money Plant, Grass, Banyan, Cactus), or unsupported tree, "
                "return {\"is_plant_leaf\": true, \"is_supported_crop\": false, \"detected_plant_name\": string, \"confidence\": number}. "
                "3) Otherwise (when it genuinely belongs to a supported crop or fruit) return ONLY JSON: "
                "{\"is_plant_leaf\": true, \"is_supported_crop\": true, \"detected_plant_name\": string, "
                "\"crop\": string, \"disease_name\": string, "
                "\"marathi_name\": string, \"hindi_name\": string, \"confidence\": number (0.0-1.0), "
                "\"severity\": \"none\"|\"low\"|\"medium\"|\"high\"|\"critical\", "
                f"\"symptoms\": [string in {lang_name}], \"causes\": [string in {lang_name}], "
                f"\"organic_treatment\": [string in {lang_name}], \"chemical_treatment\": [string in {lang_name}], \"prevention\": [string in {lang_name}]}}."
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
            if data.get("is_supported_crop") is False:
                return {
                    "_unsupported_crop": True,
                    "_detected_plant": (data.get("detected_plant_name") or data.get("crop") or "").strip(),
                }
            conf = float(data.get("confidence", 0.0))
            if conf < 0.72:
                return None

            crop_val = data.get("crop", crop_hint or "Unknown")
            dis_val = data.get("disease_name", "Identified Condition")
            symptoms_val = data.get("symptoms", []) or []
            causes_val = data.get("causes", []) or []
            organic_val = data.get("organic_treatment", []) or []
            chemical_val = data.get("chemical_treatment", []) or []
            prevention_val = data.get("prevention", []) or []

            matched_lbl = self._match_verified_disease_label(crop_val, dis_val)
            if matched_lbl:
                loc_details = get_localized_disease_details(matched_lbl, lang=lang)
                if loc_details.get("symptoms"):
                    symptoms_val = loc_details["symptoms"]
                if loc_details.get("causes"):
                    causes_val = loc_details["causes"]
                if loc_details.get("organic_treatment"):
                    organic_val = loc_details["organic_treatment"]
                if loc_details.get("chemical_treatment"):
                    chemical_val = loc_details["chemical_treatment"]
                if loc_details.get("prevention"):
                    prevention_val = loc_details["prevention"]

            if lang in ("mr", "hi") and (
                self._needs_devanagari_translation(symptoms_val)
                or self._needs_devanagari_translation(organic_val)
                or self._needs_devanagari_translation(prevention_val)
            ):
                tr_data = self._translate_advice_fields(
                    api_key,
                    {
                        "crop": crop_val,
                        "disease_name": dis_val,
                        "symptoms": symptoms_val,
                        "causes": causes_val,
                        "organic_treatment": organic_val,
                        "chemical_treatment": chemical_val,
                        "prevention": prevention_val,
                    },
                    lang,
                )
                if tr_data:
                    symptoms_val = tr_data.get("symptoms") or symptoms_val
                    causes_val = tr_data.get("causes") or causes_val
                    organic_val = tr_data.get("organic_treatment") or organic_val
                    chemical_val = tr_data.get("chemical_treatment") or chemical_val
                    prevention_val = tr_data.get("prevention") or prevention_val

            msg = (
                f"AI तज्ज्ञ तपासणी पूर्ण (खात्री: {conf * 100:.1f}%)."
                if lang == "mr"
                else (
                    f"AI विशेषज्ञ जांच पूर्ण (विश्वसनीयता: {conf * 100:.1f}%)।"
                    if lang == "hi"
                    else f"AI expert verification complete (confidence: {conf * 100:.1f}%)."
                )
            )
            return {
                "status": "success",
                "crop": crop_val,
                "disease_name": dis_val,
                "marathi_name": data.get("marathi_name", dis_val),
                "hindi_name": data.get("hindi_name", dis_val),
                "confidence": round(conf, 4),
                "is_uncertain": False,
                "threshold_applied": threshold,
                "severity": data.get("severity", "medium"),
                "symptoms": symptoms_val,
                "causes": causes_val,
                "organic_treatment": organic_val,
                "chemical_treatment": chemical_val,
                "prevention": prevention_val,
                "message": msg,
                "escalation_available": True,
                "model_engine": f"PyTorch-{self.model_arch} + Gemini Vision Second-Opinion",
                "second_opinion_used": True,
                "dual_ai_verified": False,
                "top_predictions": [],
            }
        except Exception:
            return None

    @staticmethod
    def _preprocess_pil_batch(imgs: List[Image.Image]) -> np.ndarray:
        """Resize & ImageNet-normalize RGB PIL images into float32 NCHW tensor without torchvision overhead."""
        tensors = []
        for im in imgs:
            resized = im.resize((224, 224), Image.Resampling.BILINEAR)
            arr = np.asarray(resized, dtype=np.float32) / 255.0
            arr = (arr - _IMAGENET_MEAN) / _IMAGENET_STD
            tensors.append(np.transpose(arr, (2, 0, 1)))
        return np.stack(tensors, axis=0).astype(np.float32)

    @staticmethod
    def _softmax_np(logits: np.ndarray, temperature: float) -> np.ndarray:
        scaled = logits / max(float(temperature), 0.05)
        shifted = scaled - np.max(scaled, axis=1, keepdims=True)
        exp_val = np.exp(shifted)
        return exp_val / np.sum(exp_val, axis=1, keepdims=True)

    @staticmethod
    def _run_ort_sequential(session: Any, batch_np: np.ndarray) -> np.ndarray:
        """Run ONNX inference one sample at a time to cap intermediate ConvNeXt activation memory."""
        inp_name = session.get_inputs()[0].name
        if batch_np.shape[0] <= 1:
            return session.run(None, {inp_name: batch_np})[0]
        chunks = [session.run(None, {inp_name: batch_np[i : i + 1]})[0] for i in range(batch_np.shape[0])]
        return np.vstack(chunks)

    def _infer_probs_batch(self, slot: str, batch_np: np.ndarray) -> np.ndarray:
        """Run either ONNX Runtime or PyTorch inference for primary ('main') or Citrus ('orange') models."""
        if slot == "orange":
            if self.orange_model is not None and torch is not None:
                with torch.inference_mode():
                    t_in = torch.from_numpy(batch_np).to(self.device)
                    out = self.orange_model(t_in) / max(self.orange_temp, 0.05)
                    return torch.softmax(out, dim=1).cpu().numpy()
            if self.orange_onnx_session is None and self._orange_onnx_path:
                with self._orange_lock:
                    if self.orange_onnx_session is None and self._orange_onnx_path:
                        self.orange_onnx_session = self._create_ort_session(self._orange_onnx_path)
            if self.orange_onnx_session is not None:
                logits = self._run_ort_sequential(self.orange_onnx_session, batch_np)
                return self._softmax_np(logits, self.orange_temp)
            raise RuntimeError("Orange specialist model is not initialized.")

        if self.torch_model is not None and torch is not None:
            with torch.inference_mode():
                t_in = torch.from_numpy(batch_np).to(self.device)
                out = self.torch_model(t_in) / max(self.temperature, 0.05)
                return torch.softmax(out, dim=1).cpu().numpy()
        if self.onnx_session is not None:
            logits = self._run_ort_sequential(self.onnx_session, batch_np)
            return self._softmax_np(logits, self.temperature)
        raise RuntimeError("Primary disease model is not initialized.")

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
        # Adaptive 2-view fast pass -> 5-view TTA only when needed (< 0.94)
        batch_fast_np = self._preprocess_pil_batch([img, roi_img])
        probs_fast = self._infer_probs_batch("main", batch_fast_np)

        if float(probs_fast.mean(axis=0).max()) >= 0.94:
            probs = probs_fast.mean(axis=0)
            tta_tag = "2x Fast TTA + ROI"
        else:
            # Expand to full 5-view TTA (full, ROI, center, ROI-flip, ROI-sharp)
            w, h = img.size
            cx, cy = int(w * 0.09), int(h * 0.09)
            center_img = img.crop((cx, cy, max(cx + 1, w - cx), max(cy + 1, h - cy)))
            roi_flip = roi_img.transpose(Image.FLIP_LEFT_RIGHT)
            roi_sharp = ImageEnhance.Sharpness(roi_img).enhance(1.25)

            batch_extra_np = self._preprocess_pil_batch([center_img, roi_flip, roi_sharp])
            probs_extra = self._infer_probs_batch("main", batch_extra_np)
            probs = np.concatenate([probs_fast, probs_extra], axis=0).mean(axis=0)
            tta_tag = "5x TTA + ROI"

        top_idx = int(np.argmax(probs))
        sorted_probs = np.sort(probs)[::-1]
        top_conf = float(sorted_probs[0])
        second_conf = float(sorted_probs[1]) if len(sorted_probs) > 1 else 0.0
        margin = top_conf - second_conf
        entropy = float(-np.sum(probs * np.log(probs + 1e-12)))

        top_predictions = self._build_top_predictions(probs, lang=lang)
        hint_status = self._crop_hint_in_local_model(crop_hint)

        has_orange = self.orange_model is not None or self._orange_onnx_path is not None
        # If dedicated Orange specialist model is trained & farmer scanned Orange/Citrus (or Auto detected Orange),
        # run specialist 4-class Citrus model before falling back to Gemini Vision.
        if has_orange and (
            hint_status == "orange" or (hint_status is None and "orange" in self.class_names[top_idx].lower())
        ):
            o_probs = self._infer_probs_batch("orange", batch_fast_np).mean(axis=0)
            o_idx = int(np.argmax(o_probs))
            o_conf = float(o_probs[o_idx])
            o_label = self.orange_classes[o_idx]
            o_top = self._build_top_predictions(o_probs, lang=lang, class_list=self.orange_classes)
            if o_conf >= threshold:
                return self._format_response(
                    pred_label=o_label,
                    confidence=o_conf,
                    threshold=threshold,
                    model_type="ConvNeXt-Tiny Orange Specialist (2x TTA + ROI)",
                    lang=lang,
                    top_predictions=o_top,
                    affected_area_pct=0.0 if "healthy" in o_label.lower() else affected_pct,
                )
            if hint_status == "orange":
                gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
                guard_rej = self._resolve_gemini_guard_flag(gem_res, o_conf, threshold, lang)
                if guard_rej:
                    return guard_rej
                if gem_res:
                    gem_res["top_predictions"] = o_top
                    gem_res["affected_area_pct"] = 0.0 if "healthy" in gem_res.get("disease_name", "").lower() else affected_pct
                    return gem_res
                return self._format_response(
                    pred_label=o_label,
                    confidence=o_conf,
                    threshold=threshold,
                    model_type="ConvNeXt-Tiny Orange Specialist (2x TTA + ROI)",
                    lang=lang,
                    top_predictions=o_top,
                    affected_area_pct=affected_pct,
                )

        # Expanded external crop outside trained weights -> Gemini Vision
        # Also route Orange/Citrus through Gemini Vision when the active checkpoint only covers 1 Orange class (HLB),
        # so Healthy Orange, Citrus Canker, Black Spot, Scab, Melanose, and fruit photos are classified accurately!
        orange_class_count = len(self.orange_classes) if has_orange else sum(
            1 for cname in self.class_names if "orange" in cname.lower() or "citrus" in cname.lower()
        )
        needs_multi_orange_vision = hint_status == "orange" and orange_class_count <= 1
        if hint_status == "external_crop" or needs_multi_orange_vision:
            gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
            guard_rej = self._resolve_gemini_guard_flag(gem_res, top_conf, threshold, lang)
            if guard_rej:
                return guard_rej
            if gem_res:
                gem_res["top_predictions"] = top_predictions
                gem_res["affected_area_pct"] = 0.0 if "healthy" in gem_res.get("disease_name", "").lower() else affected_pct
                return gem_res

        # Dynamically scale uniform-entropy cutoff with ln(N_classes) (~3.65 at 66 -> ~4.25 at 140)
        ood_entropy_cutoff = max(3.65, 0.86 * float(np.log(max(len(self.class_names), 2))))
        if entropy > ood_entropy_cutoff or (margin < 0.02 and top_conf < 0.12):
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
                "mango": "mango",
                "banana": "banana",
                "pomegranate": "pomegranate",
                "guava": "guava",
                "papaya": "papaya",
                "watermelon": "watermelon",
                "coconut": "coconut",
                "turmeric": "turmeric",
                "bajra": "bajra",
                "groundnut": "groundnut",
                "lemon": "lemon",
                "blackgram": "black gram",
                "chickpea": "chickpea",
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
                    gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
                    guard_rej = self._resolve_gemini_guard_flag(gem_res, top_conf, threshold, lang)
                    if guard_rej:
                        return guard_rej
                    crop_disp = DISEASE_DETAILS.get(pred_label, {})
                    expected_loc = expected
                    for d_info in DISEASE_DETAILS.values():
                        if expected in d_info.get("crop", "").lower():
                            expected_loc = (
                                d_info.get("crop_mr") if lang == "mr"
                                else (d_info.get("crop_hi") if lang == "hi" else d_info.get("crop"))
                            ) or expected
                            break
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
                        "crop": expected_loc,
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

        # Dual-AI Cross-Verification for borderline confidence, strict Auto-Detect check (< 0.95), or critical severity
        severity = DISEASE_DETAILS.get(pred_label, {}).get("severity", "medium")
        dual_verified = False
        model_engine_label = f"PyTorch-{self.model_arch} ({tta_tag})"
        needs_auto_verify = hint_status is None and (top_conf < 0.95 or margin < 0.85)

        if top_conf < threshold or needs_auto_verify:
            gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
            guard_rej = self._resolve_gemini_guard_flag(gem_res, top_conf, threshold, lang)
            if guard_rej:
                return guard_rej
            if gem_res and top_conf < threshold:
                gem_res["top_predictions"] = top_predictions
                gem_res["affected_area_pct"] = 0.0 if "healthy" in gem_res.get("disease_name", "").lower() else affected_pct
                return gem_res
            if gem_res:
                local_crop = DISEASE_DETAILS.get(pred_label, {}).get("crop", "").lower().split("/")[0].strip()
                gem_crop = (gem_res.get("crop") or "").lower()
                if local_crop and local_crop in gem_crop:
                    dual_verified = True
                    model_engine_label = f"ConvNeXt-Tiny ({tta_tag}) + Gemini Vision (Dual-AI Verified)"
        elif severity == "critical" and top_conf < 0.96:
            gem_res = self._gemini_vision_second_opinion(image_bytes, crop_hint, lang, threshold)
            guard_rej = self._resolve_gemini_guard_flag(gem_res, top_conf, threshold, lang)
            if guard_rej:
                return guard_rej
            if gem_res:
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
                "crop": details.get("crop", "Unknown"),
                "crop_en": details.get("crop_en", "Unknown"),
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
