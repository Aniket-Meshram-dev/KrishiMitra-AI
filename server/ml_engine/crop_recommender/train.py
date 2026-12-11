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
        "Random Forest (n=150)": RandomForestClassifier(n_estimators=150, max_depth=16, random_state=42, n_jobs=-1),
        "Extra Trees (n=150)": ExtraTreesClassifier(n_estimators=150, max_depth=18, random_state=42, n_jobs=-1),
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
    joblib.dump(best_model, model_path)
    print(f"Saved best model ({best_name}) to {model_path}")
    return best_model, full_report


if __name__ == "__main__":
    train_and_benchmark_models()
