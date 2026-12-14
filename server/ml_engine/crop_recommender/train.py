import os
import json
import joblib
import numpy as np
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.ensemble import RandomForestClassifier, ExtraTreesClassifier, GradientBoostingClassifier
from sklearn.metrics import classification_report, accuracy_score, precision_recall_fscore_support
from server.ml_engine.crop_recommender.dataset import load_filtered_maharashtra_dataset


def train_and_benchmark_models():
    print("=" * 60)
    print("KrishiMitra AI: Training 39-Crop Maharashtra Recommendation Model")
    print("=" * 60)

    X, y, classes = load_filtered_maharashtra_dataset()
    print(f"Loaded {len(X)} samples across {len(classes)} crops.")

    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    models = {
        "Random Forest (n=40, compact)": RandomForestClassifier(
            n_estimators=40, max_depth=11, min_samples_leaf=2, random_state=42, n_jobs=-1
        ),
        "Extra Trees (n=45, compact)": ExtraTreesClassifier(
            n_estimators=45, max_depth=12, min_samples_leaf=2, random_state=42, n_jobs=-1
        ),
        "Gradient Boosting (GBDT)": GradientBoostingClassifier(n_estimators=80, learning_rate=0.1, random_state=42),
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    benchmark_results = {}

    best_name = None
    best_cv = -1.0
    for name, model in models.items():
        scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="accuracy")
        mean_acc = float(np.mean(scores))
        std_acc = float(np.std(scores))
        benchmark_results[name] = {
            "cv_accuracy_mean": round(mean_acc, 4),
            "cv_accuracy_std": round(std_acc, 4),
            "scores": [round(float(s), 4) for s in scores],
        }
        print(f" -> {name}: Mean CV Accuracy = {mean_acc * 100:.2f}% (+/- {std_acc * 100:.2f}%)")
        if mean_acc > best_cv:
            best_cv = mean_acc
            best_name = name

    best_model = models[best_name]
    best_model.fit(X_train, y_train)

    y_pred = best_model.predict(X_test)
    test_acc = accuracy_score(y_test, y_pred)
    prec, recall, f1, _ = precision_recall_fscore_support(y_test, y_pred, average="weighted")
    clf_rep = classification_report(y_test, y_pred, output_dict=True)

    print(f"\nHeld-Out Test Evaluation ({best_name}):")
    print(f" -> Test Accuracy:  {test_acc * 100:.2f}%")
    print(f" -> Weighted Prec:  {prec * 100:.2f}%")
    print(f" -> Weighted Recall:{recall * 100:.2f}%")
    print(f" -> Weighted F1:    {f1 * 100:.2f}%")

    reports_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "reports")
    os.makedirs(reports_dir, exist_ok=True)
    report_file = os.path.join(reports_dir, "crop_recommendation_report.json")

    full_report = {
        "dataset_scope": f"{len(classes)} Crops & Fruits (22 Kaggle CSV + 17 MPKV/ICAR/NRC-Citrus Maharashtra crops): {', '.join(classes)}",
        "total_samples": int(len(X)),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "benchmark_cv": benchmark_results,
        "selected_best_model": best_name,
        "test_metrics": {
            "accuracy": round(float(test_acc), 4),
            "precision": round(float(prec), 4),
            "recall": round(float(recall), 4),
            "f1_score": round(float(f1), 4),
        },
        "per_class_metrics": {k: v for k, v in clf_rep.items() if k in classes},
    }

    with open(report_file, "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2)

    model_path = os.path.join(os.path.dirname(__file__), "crop_model.joblib")
    joblib.dump(best_model, model_path, compress=3)
    print(f"Saved best model ({best_name}) to {model_path}")

    if hasattr(best_model, "estimators_"):
        export_forest_to_npz(best_model, os.path.join(os.path.dirname(__file__), "crop_model.npz"))

    return best_model, full_report


def export_forest_to_npz(forest_model, npz_path: str) -> None:
    """Export a scikit-learn tree ensemble into a compact pure-NumPy float32 .npz bundle."""
    offsets = [0]
    children_left, children_right, feature, threshold, leaf_probs = [], [], [], [], []
    for est in forest_model.estimators_:
        t = est.tree_
        children_left.append(t.children_left.astype(np.int32))
        children_right.append(t.children_right.astype(np.int32))
        feature.append(t.feature.astype(np.int8))
        threshold.append(t.threshold.astype(np.float32))
        vals = t.value[:, 0, :]
        probs = (vals / np.maximum(vals.sum(axis=1, keepdims=True), 1e-12)).astype(np.float32)
        leaf_probs.append(probs)
        offsets.append(offsets[-1] + t.node_count)

    np.savez_compressed(
        npz_path,
        offsets=np.array(offsets[:-1], dtype=np.int32),
        children_left=np.concatenate(children_left),
        children_right=np.concatenate(children_right),
        feature=np.concatenate(feature),
        threshold=np.concatenate(threshold),
        leaf_probs=np.concatenate(leaf_probs, axis=0),
        classes=np.array(forest_model.classes_),
    )
    size_kb = os.path.getsize(npz_path) / 1024.0
    print(f"Exported pure-NumPy forest bundle to {npz_path} ({size_kb:.1f} KB)")


if __name__ == "__main__":
    train_and_benchmark_models()
