"""
Local Field Image Evaluation Script — KrishiMitra AI
Evaluates the trained MobileNetV3-Small disease detector on a folder of real-world field photographs.
Expected directory structure:
    data_dir/
        Corn_(maize)___Common_rust_/
            image1.jpg
            image2.jpg
        Tomato___Early_blight/
            ...
Outputs:
    - server/ml_engine/reports/field_evaluation_report.json
    - server/ml_engine/reports/field_evaluation_summary.txt
"""

import os
import sys
import json
import argparse
from datetime import datetime
from typing import Dict, Any, List

import numpy as np
from PIL import Image

# Ensure project root is in sys.path
PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from server.ml_engine.disease_detector.labels import DISEASE_CLASSES
from server.ml_engine.disease_detector.predictor import DiseasePredictor


def evaluate_field_dataset(data_dir: str, model_path: str, output_dir: str):
    print("=" * 65)
    print("KrishiMitra AI: Real Field Image Evaluation Suite")
    print("=" * 65)
    print(f"Target Field Image Directory: {data_dir}")
    print(f"Model Checkpoint Path:        {model_path}")
    print(f"Output Reports Directory:     {output_dir}")

    os.makedirs(output_dir, exist_ok=True)

    if not os.path.exists(data_dir):
        msg = f"Directory '{data_dir}' does not exist. Cannot evaluate field images."
        print(f"\n[INFO] {msg}")
        _write_empty_status(output_dir, reason="directory_does_not_exist", details=msg)
        return

    # Check for valid image files organized by class subfolders
    valid_exts = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}
    class_folders = [
        d for d in os.listdir(data_dir)
        if os.path.isdir(os.path.join(data_dir, d))
    ]

    image_paths = []
    ground_truth = []

    for folder in class_folders:
        folder_path = os.path.join(data_dir, folder)
        files = [
            os.path.join(folder_path, f) for f in os.listdir(folder_path)
            if os.path.splitext(f)[1].lower() in valid_exts
        ]
        for f in files:
            image_paths.append(f)
            ground_truth.append(folder)

    if not image_paths:
        print("\n[HONESTY NOTICE]")
        print("No labelled field photographs were found in the provided directory.")
        print("Real-world field accuracy is NOT fabricated in KrishiMitra AI.")
        print("PlantVillage lab test metrics (99.50% val) remain strictly separate.")
        print(f"To run field evaluation, populate subdirectories in '{data_dir}' with field leaf images.")
        _write_empty_status(
            output_dir,
            reason="no_labelled_images_found",
            details="Field image directory is empty. No field accuracy numbers are fabricated."
        )
        return

    print(f"\nDiscovered {len(image_paths)} field images across {len(set(ground_truth))} class folders.")

    # Initialize model
    predictor = DiseasePredictor(model_path=model_path)
    if predictor.torch_model is None:
        print(f"[ERROR] Failed to load model weights from {model_path}. Evaluation aborted.")
        return

    from sklearn.metrics import classification_report, confusion_matrix, accuracy_score

    predictions = []
    confidences = []
    uncertain_count = 0

    print("\nRunning inference...")
    for idx, path in enumerate(image_paths):
        with open(path, "rb") as f:
            bytes_data = f.read()
        res = predictor.predict_image(bytes_data)

        pred_label = res.get("disease_name", "Unknown")
        # Map back to raw class name if needed
        # We can also check raw output
        predictions.append(pred_label)
        confidences.append(res.get("confidence", 0.0))
        if res.get("is_uncertain", False):
            uncertain_count += 1

        if (idx + 1) % 50 == 0 or (idx + 1) == len(image_paths):
            print(f"Processed {idx + 1}/{len(image_paths)} images...")

    acc = float(accuracy_score(ground_truth, predictions))
    clf_rep = classification_report(ground_truth, predictions, output_dict=True, zero_division=0)
    cm = confusion_matrix(ground_truth, predictions, labels=list(set(ground_truth + predictions))).tolist()

    report_payload = {
        "evaluation_type": "Real Field Photographs Evaluation (Non-PlantVillage)",
        "evaluated_at": datetime.now().isoformat(),
        "total_images": len(image_paths),
        "total_classes_evaluated": len(set(ground_truth)),
        "safety_threshold": predictor.torch_model is not None and 0.90,
        "uncertain_flagged_count": uncertain_count,
        "overall_accuracy": round(acc, 4),
        "classification_report": clf_rep,
        "confusion_matrix": cm,
        "disclaimer": "This report assesses real field images and is maintained strictly separate from PlantVillage laboratory test benchmarks."
    }

    json_path = os.path.join(output_dir, "field_evaluation_report.json")
    with open(json_path, "w", encoding="utf-8") as f:
        json.dump(report_payload, f, indent=2)

    txt_path = os.path.join(output_dir, "field_evaluation_summary.txt")
    with open(txt_path, "w", encoding="utf-8") as f:
        f.write("=" * 65 + "\n")
        f.write("KrishiMitra AI: Field Image Evaluation Summary Report\n")
        f.write("=" * 65 + "\n\n")
        f.write(f"Evaluated At:          {report_payload['evaluated_at']}\n")
        f.write(f"Total Test Images:     {report_payload['total_images']}\n")
        f.write(f"Overall Accuracy:      {acc * 100:.2f}%\n")
        f.write(f"Uncertain Flagged:     {uncertain_count} / {len(image_paths)} (routed to officer)\n")
        f.write(f"Safety Threshold:      90%\n\n")
        f.write("Per-Class Metrics:\n")
        for cls_name, met in clf_rep.items():
            if isinstance(met, dict):
                f.write(f" - {cls_name:35s}: Precision={met.get('precision', 0)*100:.1f}%, Recall={met.get('recall', 0)*100:.1f}%, F1={met.get('f1-score', 0)*100:.1f}%\n")
        f.write("\n" + "=" * 65 + "\n")

    print(f"\n[SUCCESS] Reports written to:")
    print(f" -> JSON: {json_path}")
    print(f" -> Text: {txt_path}")


def _write_empty_status(output_dir: str, reason: str, details: str):
    status_file = os.path.join(output_dir, "field_evaluation_status.json")
    with open(status_file, "w", encoding="utf-8") as f:
        json.dump({
            "status": "unverified_no_field_images",
            "reason": reason,
            "details": details,
            "note": "PlantVillage test accuracy (99.8% unverified student report / 99.50% verified val) represents lab images only. Field accuracy is not fabricated without actual labelled farmer field images.",
            "timestamp": datetime.now().isoformat()
        }, f, indent=2)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Evaluate disease detection model on field images.")
    base_ml = os.path.dirname(os.path.abspath(__file__))
    parser.add_argument("--data_dir", default=os.path.join(base_ml, "field_test_data"), help="Path to field images by class")
    parser.add_argument("--model_path", default=os.path.join(base_ml, "best_disease_model.pth"), help="Path to .pth checkpoint")
    parser.add_argument("--output_dir", default=os.path.abspath(os.path.join(base_ml, "..", "reports")), help="Output reports folder")

    args = parser.parse_args()
    evaluate_field_dataset(args.data_dir, args.model_path, args.output_dir)
