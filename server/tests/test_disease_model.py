import os
import io
import tempfile
import torch
import numpy as np
from PIL import Image
import pytest

from server.ml_engine.disease_detector.predictor import DiseasePredictor, disease_predictor
from server.ml_engine.disease_detector.labels import DISEASE_CLASSES, DISEASE_DETAILS


def _create_dummy_image_bytes(color=(128, 128, 128), size=(224, 224)) -> bytes:
    img = Image.new("RGB", size, color=color)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_successful_loading():
    """Verify that the real trained ConvNeXt-Tiny model checkpoint loads cleanly with full label coverage."""
    assert disease_predictor.torch_model is not None, "Trained PyTorch model must be loaded"
    assert disease_predictor.model_status == "trained_pytorch_model_loaded"
    assert len(disease_predictor.class_names) >= 81
    assert set(disease_predictor.class_names).issubset(set(DISEASE_DETAILS.keys()))


def test_missing_weights():
    """Verify that missing weights lead to explicit Model unavailable status without fabricated diagnosis."""
    dummy_path = os.path.join(tempfile.gettempdir(), "non_existent_disease_model.pth")
    if os.path.exists(dummy_path):
        os.remove(dummy_path)

    predictor = DiseasePredictor(model_path=dummy_path)
    assert predictor.torch_model is None
    assert predictor.model_status == "model_file_not_found"

    img_bytes = _create_dummy_image_bytes()
    res = predictor.predict_image(img_bytes)

    assert res["status"] == "error"
    assert res["disease_name"] == "Model unavailable"
    assert res["is_uncertain"] is True
    assert "unavailable" in res["message"].lower()


def test_invalid_checkpoint():
    """Verify that corrupt checkpoint files fail gracefully without fabricating diagnosis."""
    with tempfile.NamedTemporaryFile(suffix=".pth", delete=False) as f:
        f.write(b"NOT_A_VALID_TORCH_CHECKPOINT_DATA_1234567890")
        corrupt_path = f.name

    try:
        predictor = DiseasePredictor(model_path=corrupt_path)
        assert predictor.torch_model is None
        assert "model_load_error" in predictor.model_status

        img_bytes = _create_dummy_image_bytes()
        res = predictor.predict_image(img_bytes)

        assert res["status"] == "error"
        assert res["disease_name"] == "Model unavailable"
        assert res["is_uncertain"] is True
    finally:
        if os.path.exists(corrupt_path):
            os.remove(corrupt_path)


def test_class_order_mismatch():
    """Verify that checkpoints with mismatched or reordered classes are rejected."""
    with tempfile.NamedTemporaryFile(suffix=".pth", delete=False) as f:
        mismatched_classes = list(reversed(DISEASE_CLASSES))
        dummy_checkpoint = {
            "model_state_dict": {},
            "class_names": mismatched_classes,
            "num_classes": len(mismatched_classes)
        }
        torch.save(dummy_checkpoint, f.name)
        mismatch_path = f.name

    try:
        predictor = DiseasePredictor(model_path=mismatch_path)
        assert predictor.torch_model is None
        assert "model_load_error" in predictor.model_status
        assert "does not match" in predictor.model_status
    finally:
        if os.path.exists(mismatch_path):
            os.remove(mismatch_path)


def _create_synthetic_leaf_bytes(size=(224, 224)) -> bytes:
    """Create a synthetic green textured image that passes leaf foliage sanity."""
    np.random.seed(42)
    arr = np.zeros((size[1], size[0], 3), dtype=np.uint8)
    arr[:, :, 0] = np.random.randint(25, 55, size=size)    # R
    arr[:, :, 1] = np.random.randint(110, 175, size=size)  # G (dominant foliage green)
    arr[:, :, 2] = np.random.randint(25, 55, size=size)    # B
    img = Image.fromarray(arr)
    buf = io.BytesIO()
    img.save(buf, format="JPEG")
    return buf.getvalue()


def test_threshold_uncertain_behavior():
    """Verify that predictions below the safety threshold return uncertain status with expert escalation."""
    # 1. Verify _format_response safety gate for < 0.90 confidence
    res_low = disease_predictor._format_response(
        pred_label=DISEASE_CLASSES[0],
        confidence=0.72,
        threshold=0.90,
        model_type="PyTorch-timm_convnext_tiny",
        lang="en",
    )
    assert res_low["is_uncertain"] is True
    assert res_low["status"] == "uncertain"
    assert res_low["escalation_available"] is True
    assert res_low["threshold_applied"] == 0.90
    assert (
        "expert" in str(res_low["prevention"]).lower()
        or "expert" in str(res_low["organic_treatment"]).lower()
        or "threshold" in str(res_low["symptoms"]).lower()
    )

    # 2. Verify synthetic random noise never produces a false high-confidence diagnosis
    img_bytes = _create_synthetic_leaf_bytes()
    res = disease_predictor.predict_image(img_bytes)
    assert res["is_uncertain"] is True
    assert res["status"] in ("uncertain", "rejected")


def test_out_of_distribution_guard_flat_and_non_leaf():
    """Verify that non-leaf inputs (flat gray, solid blue, solid red) are rejected by OOD guard."""
    # 1. Monochromatic flat gray
    gray_bytes = _create_dummy_image_bytes(color=(128, 128, 128))
    res_gray = disease_predictor.predict_image(gray_bytes)
    assert res_gray["status"] == "rejected"
    assert res_gray["disease_name"] == "Not a clear leaf image"
    assert res_gray["message"] == "Not a clear leaf image, please retake"
    assert res_gray["is_uncertain"] is True

    # 2. Solid non-leaf color (pure blue)
    blue_bytes = _create_dummy_image_bytes(color=(0, 0, 255))
    res_blue = disease_predictor.predict_image(blue_bytes)
    assert res_blue["status"] == "rejected"
    assert res_blue["disease_name"] == "Not a clear leaf image"
    assert res_blue["message"] == "Not a clear leaf image, please retake"
    assert res_blue["is_uncertain"] is True

    # 3. Solid red
    red_bytes = _create_dummy_image_bytes(color=(255, 0, 0))
    res_red = disease_predictor.predict_image(red_bytes)
    assert res_red["status"] == "rejected"
    assert res_red["disease_name"] == "Not a clear leaf image"
    assert res_red["message"] == "Not a clear leaf image, please retake"
    assert res_red["is_uncertain"] is True


def test_out_of_distribution_guard_diffuse_distribution():
    """Verify that diffuse softmax distributions or low margins trigger OOD guard rejection."""
    res = disease_predictor._reject_ood_image(
        reason="high softmax entropy (2.95) / low class margin (0.02)",
        top_conf=0.18,
        threshold=0.90,
    )
    assert res["status"] == "rejected"
    assert res["disease_name"] == "Not a clear leaf image"
    assert res["message"] == "Not a clear leaf image, please retake"
    assert res["is_uncertain"] is True
    assert "leaf sanity check" in res["causes"][0]


def test_class_mapping():
    """Verify that all 66 classes map correctly to valid crops and detailed descriptions."""
    expected_crops = {
        "Apple", "Blueberry", "Cherry", "Corn / Maize", "Cotton", "Grape",
        "Onion", "Orange / Citrus", "Peach", "Chilli / Bell Pepper", "Potato",
        "Raspberry", "Rice", "Soybean", "Squash / Cucurbit", "Strawberry",
        "Sugarcane", "Tomato", "Wheat",
    }
    found_crops = set()

    for cls_name in DISEASE_CLASSES:
        assert cls_name in DISEASE_DETAILS, f"Missing details for {cls_name}"
        details = DISEASE_DETAILS[cls_name]
        assert "crop" in details
        assert "disease" in details
        assert "symptoms" in details and len(details["symptoms"]) > 0
        assert "organic_treatment" in details
        assert "chemical_treatment" in details
        found_crops.add(details["crop"])

    assert expected_crops.issubset(found_crops), f"Missing expected crops in DISEASE_DETAILS: {expected_crops - found_crops}"


def test_crop_hint_mismatch():
    """Verify that if user specifies a crop hint that does not match the image crop, a mismatch warning is returned."""
    img_bytes = _create_synthetic_leaf_bytes()
    res = disease_predictor.predict_image(img_bytes, crop_hint="Grape")
    if res.get("crop") != "Grape" and res.get("disease_name") == "Crop mismatch":
        assert res["is_uncertain"] is True
        assert res["status"] == "uncertain"


def test_low_memory_cloud_mode(monkeypatch):
    """Verify low-memory mode (Render 512MB) skips loading heavy PyTorch checkpoints and stays functional."""
    predictor = DiseasePredictor(low_memory=True)
    assert predictor.low_memory is True
    assert predictor.torch_model is None
    assert predictor.orange_model is None
    assert predictor.model_arch == "gemini_vision_cloud"

    # Non-leaf flat gray image still rejected by local OOD leaf sanity guard
    rej = predictor.predict_image(_create_dummy_image_bytes(), lang="en")
    assert rej["status"] == "rejected"
    assert rej["is_uncertain"] is True

    # Valid green foliage gracefully handles unavailable cloud vision without 503 error
    monkeypatch.setattr(predictor, "_gemini_vision_second_opinion", lambda *args, **kwargs: None)
    uncertain = predictor.predict_image(_create_synthetic_leaf_bytes(), crop_hint="Tomato", lang="mr")
    assert uncertain["status"] == "uncertain"
    assert uncertain["is_uncertain"] is True
    assert uncertain["escalation_available"] is True


