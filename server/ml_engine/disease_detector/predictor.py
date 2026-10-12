import os
import io
import numpy as np
import torch
import torch.nn as nn
import torchvision.models as models

from PIL import Image
from typing import Dict, Any, Optional

from server.app.core.config import settings
from server.ml_engine.disease_detector.labels import (
    DISEASE_CLASSES,
    DISEASE_DETAILS,
)


class DiseasePredictor:
    def __init__(self, model_path: Optional[str] = None):
        base_dir = os.path.dirname(os.path.abspath(__file__))

        if model_path is None:
            model_path = os.path.join(
                base_dir, "best_disease_model.pth"
            )

        self.model_path = model_path
        self.torch_model = None
        self.device = torch.device("cpu")
        self.model_status = "uninitialized"
        self.class_names = DISEASE_CLASSES

        self._init_model()

    def _init_model(self):
        try:
            if not os.path.exists(self.model_path):
                self.model_status = "model_file_not_found"
                print(
                    f"[DiseasePredictor] Model not found: "
                    f"{self.model_path}"
                )
                return

            checkpoint = torch.load(
                self.model_path,
                map_location=self.device,
                weights_only=True,
            )

            # The Colab training script saves a checkpoint dictionary.
            if isinstance(checkpoint, dict) and "model_state_dict" in checkpoint:
                state_dict = checkpoint["model_state_dict"]
                checkpoint_classes = checkpoint.get("class_names")
            else:
                # Also support a plain state_dict if provided.
                state_dict = checkpoint
                checkpoint_classes = None

            if checkpoint_classes is not None:
                if list(checkpoint_classes) != list(DISEASE_CLASSES):
                    raise ValueError(
                        "Model class order does not match DISEASE_CLASSES."
                    )

                self.class_names = list(checkpoint_classes)

            # Recreate the exact MobileNetV3-Small architecture
            # used during training.
            model = models.mobilenet_v3_small(weights=None)

            in_features = model.classifier[3].in_features
            model.classifier[3] = nn.Sequential(
                nn.Dropout(0.3),
                nn.Linear(in_features, len(self.class_names)),
            )

            model.load_state_dict(state_dict)
            model.eval()

            self.torch_model = model
            self.model_status = "trained_pytorch_model_loaded"

            print(
                f"[DiseasePredictor] Model loaded successfully: "
                f"{self.model_path}",
                flush=True,
            )

            if isinstance(checkpoint, dict):
                print(
                    "[DiseasePredictor] Best validation accuracy: "
                    f"{checkpoint.get('best_val_accuracy', 'unknown')}",
                    flush=True,
                )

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

        threshold = float(
            settings.DISEASE_CONFIDENCE_THRESHOLD
        )

        try:
            img = Image.open(
                io.BytesIO(image_bytes)
            ).convert("RGB")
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
                "प्रशिक्षित रोग मॉडेल उपलब्ध नाही. सर्व्हर लॉग तपासा." if lang == "mr"
                else ("प्रशिक्षित रोग मॉडल उपलब्ध नहीं है। सर्वर लॉग देखें।" if lang == "hi"
                else "The trained disease model is unavailable. Check the model path, weights, and server logs.")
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
                "symptoms": [],
                "causes": [],
                "organic_treatment": [],
                "chemical_treatment": [],
                "prevention": [],
                "message": err_msg,
                "escalation_available": True,
                "model_engine": self.model_status,
            }

        # Out-Of-Distribution (OOD) visual sanity check:
        # Reject non-leaf images before running inference
        is_leaf_sane, sanity_reason = self._check_leaf_sanity(img)
        if not is_leaf_sane:
            return self._reject_ood_image(
                reason=sanity_reason,
                top_conf=0.0,
                threshold=threshold,
                lang=lang,
            )

        return self._predict_torch(img, threshold, crop_hint, lang=lang)

    def _check_leaf_sanity(self, img: Image.Image) -> tuple[bool, str]:
        """
        Out-Of-Distribution visual sanity check.
        Ensures the image contains sufficient contrast/texture and foliage coloration.
        """
        arr = np.array(img, dtype=np.float32)

        # 1. Variance / contrast check (rejects solid or flat canvas)
        if float(np.std(arr)) < 12.0:
            return False, "monochromatic or flat canvas"

        # 2. Foliage color sanity check in HSV color space
        hsv = np.array(img.convert("HSV"))
        # Foliage hue range: ~12 to 125 (approx 17° to 176° covering yellow, orange-rust, green, olive)
        # Saturation >= 25 (filters out grays/whites), Value >= 25 (filters out pitch black)
        foliage_mask = (
            (hsv[:, :, 0] >= 12)
            & (hsv[:, :, 0] <= 125)
            & (hsv[:, :, 1] >= 25)
            & (hsv[:, :, 2] >= 25)
        )
        foliage_ratio = float(np.mean(foliage_mask))

        if foliage_ratio < 0.08:
            return False, f"insufficient foliage coloration ({foliage_ratio * 100:.1f}% plant pixels)"

        return True, "ok"

    def _reject_ood_image(
        self,
        reason: str,
        top_conf: float = 0.0,
        threshold: float = 0.90,
        lang: str = "en",
    ) -> Dict[str, Any]:
        """Return standardized OOD rejection response."""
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
            "symptoms": sym,
            "causes": [
                f"Image failed leaf sanity check ({reason}). It may be off-target, monochromatic, blurred, or outside the plant foliage distribution."
            ],
            "organic_treatment": [],
            "chemical_treatment": [],
            "prevention": prev,
            "message": msg,
            "escalation_available": True,
            "model_engine": "PyTorch-MobileNetV3 (OOD Guard)",
        }

    def _predict_torch(
        self,
        img: Image.Image,
        threshold: float,
        crop_hint: Optional[str],
        lang: str = "en",
    ) -> Dict[str, Any]:

        from torchvision import transforms

        transform = transforms.Compose([
            transforms.Resize((224, 224)),
            transforms.ToTensor(),
            transforms.Normalize(
                mean=[0.485, 0.456, 0.406],
                std=[0.229, 0.224, 0.225],
            ),
        ])

        tensor = transform(img).unsqueeze(0).to(self.device)

        with torch.inference_mode():
            outputs = self.torch_model(tensor)
            probs = torch.softmax(outputs, dim=1)[0].cpu().numpy()

        top_idx = int(np.argmax(probs))
        sorted_probs = np.sort(probs)[::-1]
        top_conf = float(sorted_probs[0])
        second_conf = float(sorted_probs[1]) if len(sorted_probs) > 1 else 0.0
        margin = top_conf - second_conf
        entropy = float(-np.sum(probs * np.log(probs + 1e-12)))

        # Out-Of-Distribution distribution checks:
        # Rejects diffuse softmax uncertainty across all 21 classes or negligible margin
        if entropy > 2.80 or (margin < 0.05 and top_conf < 0.35):
            return self._reject_ood_image(
                reason=f"high softmax entropy ({entropy:.2f}) / low class margin ({margin:.3f})",
                top_conf=top_conf,
                threshold=threshold,
                lang=lang,
            )

        pred_label = self.class_names[top_idx]

        # If the caller specified a crop, do not silently return
        # a prediction belonging to a different crop.
        if crop_hint:
            hint = crop_hint.strip().lower()

            crop_aliases = {
                "corn": ("corn", "maize", "मका", "मक्का"),
                "maize": ("corn", "maize", "मका", "मक्का"),
                "grape": ("grape", "द्राक्ष", "अंगूर"),
                "potato": ("potato", "बटाटा", "आलू"),
                "tomato": ("tomato", "टोमॅटो", "टमाटर"),
            }

            requested_crop = None
            for crop, aliases in crop_aliases.items():
                if hint in aliases:
                    requested_crop = crop
                    break

            predicted_crop = DISEASE_DETAILS.get(
                pred_label, {}
            ).get("crop", "").lower()

            if requested_crop:
                expected_names = {
                    "corn": "corn / maize",
                    "maize": "corn / maize",
                    "grape": "grape",
                    "potato": "potato",
                    "tomato": "tomato",
                }

                expected = expected_names[requested_crop]

                if predicted_crop != expected:
                    mismatch_msg = (
                        "निवडलेले पीक आणि छायाचित्रातील पीक जुळत नाही. कृपया पीक निवड किंवा फोटो तपासा." if lang == "mr"
                        else ("चयनित फसल और चित्र की फसल मेल नहीं खाती। कृपया जांचें।" if lang == "hi"
                        else "The predicted crop does not match the selected crop. Please verify the image and crop selection.")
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
                        "message": mismatch_msg,
                        "model_engine": "PyTorch-MobileNetV3",
                    }

        return self._format_response(
            pred_label,
            top_conf,
            threshold,
            model_type="PyTorch-MobileNetV3",
            lang=lang,
        )

    def _format_response(
        self,
        pred_label: str,
        confidence: float,
        threshold: float,
        model_type: str,
        lang: str = "en",
    ) -> Dict[str, Any]:

        details = DISEASE_DETAILS.get(pred_label, {})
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
                "disease_name": "Uncertain",
                "marathi_name": "खात्रीशीर निदान नाही",
                "hindi_name": "संदेहास्पद निदान",
                "confidence": round(confidence, 4),
                "is_uncertain": True,
                "threshold_applied": threshold,
                "severity": "uncertain",
                "symptoms": sympt,
                "causes": causes,
                "organic_treatment": org,
                "chemical_treatment": chem,
                "prevention": prev,
                "message": msg,
                "escalation_available": True,
                "model_engine": model_type,
            }

        success_msg = (
            f"निदान खात्री: {confidence * 100:.1f}%. उपचारापूर्वी स्थानिक कृषी तज्ज्ञांशी खात्री करा." if lang == "mr"
            else (f"निदान विश्वसनीयता: {confidence * 100:.1f}%. उपचार से पहले कृषि विशेषज्ञ से पुष्टि करें।" if lang == "hi"
            else f"Prediction confidence: {confidence * 100:.1f}%. Confirm the diagnosis before treatment.")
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
            "symptoms": details.get("symptoms", []),
            "causes": details.get("causes", []),
            "organic_treatment": details.get("organic_treatment", []),
            "chemical_treatment": details.get("chemical_treatment", []),
            "prevention": details.get("prevention", []),
            "message": success_msg,
            "escalation_available": True,
            "model_engine": model_type,
        }


disease_predictor = DiseasePredictor()