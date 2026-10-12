import os
import json
import joblib
import numpy as np
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.ensemble import RandomForestClassifier, GradientBoostingClassifier
from sklearn.tree import DecisionTreeClassifier
from sklearn.metrics import classification_report, accuracy_score, precision_recall_fscore_support
from server.ml_engine.crop_recommender.dataset import load_filtered_maharashtra_dataset, MAHARASHTRA_CROPS

def train_and_benchmark_models():
    print("=" * 60)
    print("KrishiMitra AI: Training Maharashtra Crop Recommendation Models")
    print("=" * 60)

    # 1. Load Filtered In-Scope Data
    X, y, classes = load_filtered_maharashtra_dataset()
    print(f"Loaded {len(X)} samples across {len(classes)} Maharashtra crops.")

    # 2. Split train/test (80% train, 20% test) before training
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, test_size=0.2, random_state=42, stratify=y
    )

    models = {
        "Random Forest (n=100)": RandomForestClassifier(n_estimators=100, max_depth=12, random_state=42),
        "Gradient Boosting (GBDT)": GradientBoostingClassifier(n_estimators=100, learning_rate=0.1, random_state=42),
        "Decision Tree (max_depth=10)": DecisionTreeClassifier(max_depth=10, random_state=42)
    }

    cv = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    benchmark_results = {}

    print("\nRunning 5-Fold Stratified Cross-Validation Benchmark:")
    for name, model in models.items():
        scores = cross_val_score(model, X_train, y_train, cv=cv, scoring="accuracy")
        mean_acc = float(np.mean(scores))
        std_acc = float(np.std(scores))
        benchmark_results[name] = {
            "cv_accuracy_mean": round(mean_acc, 4),
            "cv_accuracy_std": round(std_acc, 4),
            "scores": [round(float(s), 4) for s in scores]
        }
        print(f" -> {name}: Mean CV Accuracy = {mean_acc * 100:.2f}% (+/- {std_acc * 100:.2f}%)")

    # 3. Fit the Best Model (Random Forest)
    best_name = "Random Forest (n=100)"
    best_model = models[best_name]
    best_model.fit(X_train, y_train)

    # 4. Evaluate on Untouched Held-Out Test Set
    y_pred = best_model.predict(X_test)
    test_acc = accuracy_score(y_test, y_pred)
    prec, recall, f1, _ = precision_recall_fscore_support(y_test, y_pred, average="weighted")
    clf_rep = classification_report(y_test, y_pred, output_dict=True)

    print(f"\nHeld-Out Test Evaluation ({best_name}):")
    print(f" -> Test Accuracy:  {test_acc * 100:.2f}%")
    print(f" -> Weighted Prec:  {prec * 100:.2f}%")
    print(f" -> Weighted Recall:{recall * 100:.2f}%")
    print(f" -> Weighted F1:    {f1 * 100:.2f}%")

    # 5. Save Artifacts and Report
    reports_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "reports")
    os.makedirs(reports_dir, exist_ok=True)
    report_file = os.path.join(reports_dir, "crop_recommendation_report.json")

    full_report = {
        "dataset_scope": "Maharashtra 12 Crops (maize, cotton, banana, grapes, pomegranate, mango, orange, chickpea, pigeonpeas, mungbean, blackgram, lentil)",
        "total_samples": int(len(X)),
        "train_samples": int(len(X_train)),
        "test_samples": int(len(X_test)),
        "benchmark_cv": benchmark_results,
        "selected_best_model": best_name,
        "test_metrics": {
            "accuracy": round(float(test_acc), 4),
            "precision": round(float(prec), 4),
            "recall": round(float(recall), 4),
            "f1_score": round(float(f1), 4)
        },
        "per_class_metrics": {k: v for k, v in clf_rep.items() if k in classes}
    }

    with open(report_file, "w", encoding="utf-8") as f:
        json.dump(full_report, f, indent=2)
    print(f"Saved benchmark report to {report_file}")

    # 6. Serialize Trained Model
    model_dir = os.path.dirname(__file__)
    model_path = os.path.join(model_dir, "crop_model.joblib")
    joblib.dump(best_model, model_path)
    print(f"Saved best model to {model_path}")
    print("=" * 60)
    return best_model, full_report

if __name__ == "__main__":
    train_and_benchmark_models()
