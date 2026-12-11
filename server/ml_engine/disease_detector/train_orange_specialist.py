"""
GPU Specialist Trainer for Nagpur Orange / Citrus Fruit & Leaf Diseases.
Trains ConvNeXt-Tiny on C:/Users/ANIKET/Downloads/krishi_datasets/orange and writes
orange_disease_model.pth WITHOUT overwriting the 66-class best_disease_model.pth.

Usage:
  server\\.venv\\Scripts\\python.exe -m server.ml_engine.disease_detector.train_orange_specialist
"""

import json
import os
import random
from collections import Counter, defaultdict
from typing import Dict, List, Tuple

import numpy as np
import timm
import torch
import torch.nn as nn
from PIL import Image
from sklearn.metrics import accuracy_score, classification_report
from sklearn.model_selection import train_test_split
from torch.utils.data import DataLoader, WeightedRandomSampler
from torchvision import transforms

from server.ml_engine.disease_detector.train_gpu_local import (
    CITRUS_ORANGE_MAP,
    PathImageDataset,
    _collect_folder,
    fit_temperature,
)

DATASET_ROOT = r"C:\Users\ANIKET\Downloads\krishi_datasets\orange"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
OUTPUT_PTH = os.path.join(BASE_DIR, "orange_disease_model.pth")
REPORT_PATH = os.path.join(os.path.dirname(BASE_DIR), "reports", "orange_gpu_training_report.json")
SEED = 42
BATCH_SIZE = 16
EPOCHS = 8


def gather_orange_samples() -> Tuple[List[str], List[Tuple[str, int]], List[Tuple[str, int]], List[Tuple[str, int]]]:
    rng = random.Random(SEED)
    seen_hashes = set()
    pool_by_cls = _collect_folder(DATASET_ROOT, CITRUS_ORANGE_MAP, cap=1200, seen_hashes=seen_hashes, rng=rng)
    classes = sorted([c for c, paths in pool_by_cls.items() if len(paths) >= 10])
    if len(classes) < 2:
        raise RuntimeError(f"Not enough Orange classes found under {DATASET_ROOT}: {list(pool_by_cls.keys())}")

    cls_to_idx = {c: i for i, c in enumerate(classes)}
    train_s, val_s, test_s = [], [], []
    for c in classes:
        idx = cls_to_idx[c]
        paths = pool_by_cls[c]
        tr, tmp = train_test_split(paths, test_size=0.25, random_state=SEED)
        va, te = train_test_split(tmp, test_size=0.50, random_state=SEED)
        train_s.extend([(p, idx) for p in tr])
        val_s.extend([(p, idx) for p in va])
        test_s.extend([(p, idx) for p in te])
    return classes, train_s, val_s, test_s


def main():
    torch.manual_seed(SEED)
    np.random.seed(SEED)
    random.seed(SEED)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"=== Orange / Citrus Specialist ConvNeXt-Tiny Training on {device} ===", flush=True)
    if device.type == "cuda":
        print(f"GPU: {torch.cuda.get_device_name(0)}", flush=True)

    classes, train_s, val_s, test_s = gather_orange_samples()
    num_classes = len(classes)
    print(f"Classes ({num_classes}): {classes}", flush=True)
    print(f"Split -> Train: {len(train_s)} | Val: {len(val_s)} | Test: {len(test_s)}", flush=True)

    norm = transforms.Normalize(mean=[0.485, 0.456, 0.406], std=[0.229, 0.224, 0.225])
    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.68, 1.0)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomRotation(25),
        transforms.ColorJitter(brightness=0.22, contrast=0.22, saturation=0.22, hue=0.03),
        transforms.ToTensor(),
        norm,
    ])
    eval_tf = transforms.Compose([transforms.Resize((224, 224)), transforms.ToTensor(), norm])

    counts = Counter(lbl for _, lbl in train_s)
    weights = [1.0 / counts[lbl] for _, lbl in train_s]
    sampler = WeightedRandomSampler(weights, num_samples=len(train_s), replacement=True)

    train_loader = DataLoader(PathImageDataset(train_s, train_tf), batch_size=BATCH_SIZE, sampler=sampler, num_workers=0)
    val_loader = DataLoader(PathImageDataset(val_s, eval_tf), batch_size=BATCH_SIZE, shuffle=False, num_workers=0)
    test_loader = DataLoader(PathImageDataset(test_s, eval_tf), batch_size=BATCH_SIZE, shuffle=False, num_workers=0)

    timm_name = "convnext_tiny.fb_in22k_ft_in1k"
    model = timm.create_model(timm_name, pretrained=True, num_classes=num_classes).to(device)
    criterion = nn.CrossEntropyLoss(label_smoothing=0.05)
    optimizer = torch.optim.AdamW(model.parameters(), lr=1e-4, weight_decay=1e-2)
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=EPOCHS)
    scaler = torch.amp.GradScaler("cuda", enabled=(device.type == "cuda"))

    best_val = 0.0
    best_state = None
    for epoch in range(1, EPOCHS + 1):
        model.train()
        for imgs, labels in train_loader:
            imgs, labels = imgs.to(device), labels.to(device)
            optimizer.zero_grad()
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                logits = model(imgs)
                loss = criterion(logits, labels)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
        scheduler.step()

        model.eval()
        v_preds, v_true = [], []
        with torch.inference_mode():
            for imgs, labels in val_loader:
                logits = model(imgs.to(device))
                v_preds.extend(logits.argmax(dim=1).cpu().tolist())
                v_true.extend(labels.tolist())
        val_acc = accuracy_score(v_true, v_preds)
        print(f"Epoch {epoch}/{EPOCHS} | Val Acc: {val_acc * 100:.2f}%", flush=True)
        if val_acc >= best_val:
            best_val = val_acc
            best_state = {k: v.cpu() for k, v in model.state_dict().items()}

    if best_state is not None:
        model.load_state_dict({k: v.to(device) for k, v in best_state.items()})
    model.eval()

    v_logits, v_labels = [], []
    with torch.inference_mode():
        for imgs, labels in val_loader:
            v_logits.append(model(imgs.to(device)))
            v_labels.append(labels.to(device))
    temp = fit_temperature(torch.cat(v_logits), torch.cat(v_labels))

    t_preds, t_true = [], []
    with torch.inference_mode():
        for imgs, labels in test_loader:
            t_preds.extend(model(imgs.to(device)).argmax(dim=1).cpu().tolist())
            t_true.extend(labels.tolist())
    test_acc = accuracy_score(t_true, t_preds)
    rep = classification_report(t_true, t_preds, target_names=classes, output_dict=True)

    torch.save(
        {
            "arch": "timm_convnext_tiny",
            "timm_model_name": timm_name,
            "model_state_dict": model.state_dict(),
            "class_names": classes,
            "temperature": round(temp, 4),
            "val_accuracy": round(float(best_val), 4),
            "test_accuracy": round(float(test_acc), 4),
        },
        OUTPUT_PTH,
    )
    os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {
                "architecture": f"ConvNeXt-Tiny ({timm_name})",
                "classes": classes,
                "train_samples": len(train_s),
                "val_samples": len(val_s),
                "test_samples": len(test_s),
                "best_val_accuracy": round(float(best_val), 4),
                "test_accuracy": round(float(test_acc), 4),
                "calibrated_temperature": round(temp, 4),
                "per_class_metrics": rep,
            },
            f,
            indent=2,
        )
    print(f"Saved Orange specialist checkpoint to {OUTPUT_PTH} (Test Acc: {test_acc * 100:.2f}%)", flush=True)


if __name__ == "__main__":
    main()
