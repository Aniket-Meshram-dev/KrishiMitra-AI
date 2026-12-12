"""
Production Multi-Crop GPU Training Pipeline for KrishiMitra AI
Runs on local NVIDIA RTX 3050 (4GB VRAM) using Mixed Precision (torch.amp).
Combines:
  - PlantVillage (38 classes, capped at 350 deduplicated images/class)
  - PlantDoc (Real-world field images)
  - Cotton (4 classes), Rice (3 classes), Wheat (3 classes), Sugarcane (5 classes), Onion (13 classes)
Initializes backbone from field-calibrated leafscan-convnext-tiny (ConvNeXt-Tiny)
for maximum real-world accuracy with zero data leakage.
"""

import argparse
import hashlib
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
from torch.utils.data import DataLoader, Dataset, WeightedRandomSampler
from torchvision import transforms

DATASET_ROOT = r"C:\Users\ANIKET\Downloads\krishi_datasets"
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BACKUP_INIT_PTH = os.path.join(BASE_DIR, "best_disease_model.pth")
RESUME_CKPT_PTH = os.path.join(BASE_DIR, "resume_66_ckpt.pth")
OUTPUT_PTH = os.path.join(BASE_DIR, "best_disease_model.pth")
REPORT_PATH = os.path.join(os.path.dirname(BASE_DIR), "reports", "disease_gpu_training_report.json")

IMG_EXTS = (".jpg", ".jpeg", ".png", ".webp")
SEED = 42
BATCH_SIZE = 16
EPOCHS = 10
BACKBONE_LR = 4e-5
HEAD_LR = 3e-4

PLANTDOC_MAP = {
    "Apple Scab Leaf": "Apple___Apple_scab",
    "Apple leaf": "Apple___healthy",
    "Apple rust leaf": "Apple___Cedar_apple_rust",
    "Bell_pepper leaf": "Pepper,_bell___healthy",
    "Bell_pepper leaf spot": "Pepper,_bell___Bacterial_spot",
    "Blueberry leaf": "Blueberry___healthy",
    "Cherry leaf": "Cherry_(including_sour)___healthy",
    "Corn Gray leaf spot": "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn leaf blight": "Corn_(maize)___Northern_Leaf_Blight",
    "Corn rust leaf": "Corn_(maize)___Common_rust_",
    "Peach leaf": "Peach___healthy",
    "Potato leaf early blight": "Potato___Early_blight",
    "Potato leaf late blight": "Potato___Late_blight",
    "Raspberry leaf": "Raspberry___healthy",
    "Soyabean leaf": "Soybean___healthy",
    "Squash Powdery mildew leaf": "Squash___Powdery_mildew",
    "Strawberry leaf": "Strawberry___healthy",
    "Tomato Early blight leaf": "Tomato___Early_blight",
    "Tomato Septoria leaf spot": "Tomato___Septoria_leaf_spot",
    "Tomato leaf": "Tomato___healthy",
    "Tomato leaf bacterial spot": "Tomato___Bacterial_spot",
    "Tomato leaf late blight": "Tomato___Late_blight",
    "Tomato leaf mosaic virus": "Tomato___Tomato_mosaic_virus",
    "Tomato leaf yellow virus": "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato mold leaf": "Tomato___Leaf_Mold",
    "Tomato two spotted spider mites leaf": "Tomato___Spider_mites Two-spotted_spider_mite",
    "grape leaf": "Grape___healthy",
    "grape leaf black rot": "Grape___Black_rot",
}

COTTON_MAP = {
    "bacterial_blight": "Cotton___Bacterial_blight",
    "curl_virus": "Cotton___Curl_virus",
    "fussarium_wilt": "Cotton___Fusarium_wilt",
    "healthy": "Cotton___healthy",
}

RICE_MAP = {
    "Bacterial leaf blight": "Rice___Bacterial_leaf_blight",
    "Brown spot": "Rice___Brown_spot",
    "Leaf smut": "Rice___Leaf_smut",
}

WHEAT_MAP = {
    "Healthy": "Wheat___healthy",
    "septoria": "Wheat___Septoria",
    "stripe_rust": "Wheat___Stripe_rust",
}

SUGARCANE_MAP = {
    "Healthy": "Sugarcane___healthy",
    "Mosaic": "Sugarcane___Mosaic",
    "RedRot": "Sugarcane___Red_rot",
    "Rust": "Sugarcane___Rust",
    "Yellow": "Sugarcane___Yellow_leaf",
}

ONION_MAP = {
    "Alternaria_D": "Onion___Alternaria_leaf_blight",
    "Botrytis Leaf Blight": "Onion___Botrytis_leaf_blight",
    "Bulb_blight-D": "Onion___Bulb_blight",
    "Caterpillar-P": "Onion___Caterpillar_pest",
    "Downy mildew": "Onion___Downy_mildew",
    "Fusarium-D": "Onion___Fusarium_basal_rot",
    "Healthy leaves": "Onion___healthy",
    "Iris yellow virus_augment": "Onion___Iris_yellow_spot_virus",
    "Purple blotch": "Onion___Purple_blotch",
    "Rust": "Onion___Rust",
    "stemphylium Leaf Blight": "Onion___Stemphylium_leaf_blight",
    "Virosis-D": "Onion___Virosis",
    "Xanthomonas Leaf Blight": "Onion___Xanthomonas_leaf_blight",
}

# Kaggle Citrus / Orange (Leaf + Fruit) & Maharashtra Fruit Disease Dataset Maps
CITRUS_ORANGE_MAP = {
    "Black spot": "Orange___Black_spot",
    "Black_spot": "Orange___Black_spot",
    "blackspotted_orange": "Orange___Black_spot",
    "Canker": "Orange___Citrus_canker",
    "Citrus canker": "Orange___Citrus_canker",
    "cankered_orange": "Orange___Citrus_canker",
    "Greening": "Orange___Haunglongbing_(Citrus_greening)",
    "green_orange": "Orange___Haunglongbing_(Citrus_greening)",
    "Healthy": "Orange___healthy",
    "healthy": "Orange___healthy",
    "fresh_orange": "Orange___healthy",
    "Melanose": "Orange___Melanose",
    "Scab": "Orange___Citrus_scab",
}

POMEGRANATE_MAP = {
    "Bacterial_Blight": "Pomegranate___Bacterial_blight",
    "Bacterial blight": "Pomegranate___Bacterial_blight",
    "Alternaria": "Pomegranate___Alternaria",
    "Anthracnose": "Pomegranate___Anthracnose",
    "Cercospora": "Pomegranate___Cercospora",
    "Healthy": "Pomegranate___healthy",
}

BANANA_MAP = {
    "Black Sigatoka": "Banana___Black_sigatoka",
    "sigatoka": "Banana___Black_sigatoka",
    "cordana": "Banana___Cordana_leaf_spot",
    "pestalotiopsis": "Banana___Pestalotiopsis_leaf_blight",
    "Healthy": "Banana___healthy",
    "healthy": "Banana___healthy",
}

MANGO_MAP = {
    "Anthracnose": "Mango___Anthracnose",
    "Bacterial Canker": "Mango___Bacterial_canker",
    "Cutting Weevil": "Mango___Cutting_weevil",
    "Die Back": "Mango___Die_back",
    "Gall Midge": "Mango___Gall_midge",
    "Healthy": "Mango___healthy",
    "Powdery Mildew": "Mango___Powdery_mildew",
    "Sooty Mould": "Mango___Sooty_mould",
}

TURMERIC_MAP = {
    "Dry Leaf": "Turmeric___Dry_leaf",
    "Leaf Blotch": "Turmeric___Leaf_blotch",
    "Rhizome Rot": "Turmeric___Rhizome_rot",
    "Healthy Leaf": "Turmeric___healthy",
}

BAJRA_MAP = {
    "Bajra___Downy_mildew": "Bajra___Downy_mildew",
    "Bajra___Rust": "Bajra___Rust",
    "Bajra___healthy": "Bajra___healthy",
}

GROUNDNUT_MAP = {
    "early_leaf_spot": "Groundnut___Early_leaf_spot",
    "late leaf spot": "Groundnut___Late_leaf_spot",
    "nutrition deficiency": "Groundnut___Nutrition_deficiency",
    "rust": "Groundnut___Rust",
    "healthy leaf": "Groundnut___healthy",
}

GUAVA_MAP = {
    "Anthracnose": "Guava___Anthracnose",
    "fruit_fly": "Guava___Fruit_fly",
    "healthy_guava": "Guava___healthy",
}

COCONUT_MAP = {
    "CCI_Caterpillars": "Coconut___Caterpillars",
    "CCI_Leaflets": "Coconut___CCI_leaflets",
    "WCLWD_DryingofLeaflets": "Coconut___WCLWD_Drying_of_leaflets",
    "WCLWD_Flaccidity": "Coconut___WCLWD_Flaccidity",
    "WCLWD_Yellowing": "Coconut___WCLWD_Yellowing",
    "Healthy_Leaves": "Coconut___healthy",
}

SOYBEAN_DL_MAP = {
    "bacterial_blight": "Soybean___Bacterial_blight",
    "brown_spot": "Soybean___Brown_spot",
    "ferrugen": "Soybean___Rust",
    "Mossaic Virus": "Soybean___Mosaic_virus",
    "powdery_mildew": "Soybean___Powdery_mildew",
    "septoria": "Soybean___Septoria_leaf_spot",
    "Southern blight": "Soybean___Southern_blight",
    "Sudden Death Syndrone": "Soybean___Sudden_death_syndrome",
    "Yellow Mosaic": "Soybean___Yellow_mosaic",
}

WATERMELON_MAP = {
    "watermelon___anthracnose": "Watermelon___Anthracnose",
    "watermelon___downy_mildew": "Watermelon___Downy_mildew",
    "watermelon___mosaic_virus": "Watermelon___Mosaic_virus",
    "watermelon___healthy": "Watermelon___healthy",
}

PAPAYA_MAP = {
    "Bacterial_Blight": "Papaya___Bacterial_blight",
    "Carica_Insect_Hole": "Papaya___Carica_insect_hole",
    "Yellow_Necrotic_Spots_Holes": "Papaya___Yellow_necrotic_spots",
    "papaya_fruit_white_fungus": "Papaya___Fruit_white_fungus",
    "healthy_leaf": "Papaya___healthy",
}

LEMON_MAP = {
    "Lemon___Anthracnose": "Lemon___Anthracnose",
    "Lemon___Bacterial_blight": "Lemon___Bacterial_blight",
    "Lemon___Citrus_canker": "Lemon___Citrus_canker",
    "Lemon___Curl_virus": "Lemon___Curl_virus",
    "Lemon___Dry_leaf": "Lemon___Dry_leaf",
    "Lemon___Nutrient_deficiency": "Lemon___Nutrient_deficiency",
    "Lemon___Sooty_mould": "Lemon___Sooty_mould",
    "Lemon___Spider_mites": "Lemon___Spider_mites",
    "Lemon___healthy": "Lemon___healthy",
}

BLACKGRAM_MAP = {
    "Cercospora leaf spot": "Blackgram___Cercospora_leaf_spot",
    "Insect": "Blackgram___Insect_damage",
    "Leaf Crinkle": "Blackgram___Leaf_crinkle",
    "Yellow Mosaic": "Blackgram___Yellow_mosaic",
    "Healthy": "Blackgram___healthy",
}

CHICKPEA_MAP = {
    "1(HR)": "Chickpea___healthy",
    "3(R)": "Chickpea___Fusarium_wilt_mild",
    "5(MR)": "Chickpea___Fusarium_wilt_mild",
    "7(S)": "Chickpea___Fusarium_wilt_severe",
    "9(HS)": "Chickpea___Fusarium_wilt_severe",
}


class PathImageDataset(Dataset):
    def __init__(self, samples: List[Tuple[str, int]], transform):
        self.samples = samples
        self.transform = transform

    def __len__(self):
        return len(self.samples)

    def __getitem__(self, idx):
        path, label = self.samples[idx]
        try:
            with Image.open(path) as img:
                img = img.convert("RGB")
                return self.transform(img), label
        except Exception:
            # Safe fallback blank-free retry with first valid neighbor
            fallback_path, fallback_label = self.samples[0]
            with Image.open(fallback_path) as img:
                return self.transform(img.convert("RGB")), fallback_label


def _file_md5(path: str) -> str:
    h = hashlib.md5()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _collect_folder(root: str, mapping: Dict[str, str], cap: int, seen_hashes: set, rng: random.Random) -> Dict[str, List[str]]:
    out: Dict[str, List[str]] = defaultdict(list)
    if not os.path.exists(root):
        return out
    low_map = {k.lower().strip(): v for k, v in mapping.items()}
    for dirpath, _, filenames in sorted(os.walk(root)):
        folder_name = os.path.basename(dirpath)
        target_cls = mapping.get(folder_name) or low_map.get(folder_name.lower().strip())
        if not target_cls:
            continue
        files = [
            os.path.join(dirpath, fn)
            for fn in sorted(filenames)
            if fn.lower().endswith(IMG_EXTS)
        ]
        rng.shuffle(files)
        kept = 0
        for fp in files:
            if cap > 0 and kept >= cap:
                break
            try:
                digest = _file_md5(fp)
                if digest not in seen_hashes:
                    seen_hashes.add(digest)
                    out[target_cls].append(fp)
                    kept += 1
            except Exception:
                continue
    return out


def gather_all_datasets():
    rng = random.Random(SEED)
    seen_hashes = set()

    # Keep test PlantDoc split strictly separate in test_only
    train_pool: Dict[str, List[str]] = defaultdict(list)
    test_only: Dict[str, List[str]] = defaultdict(list)

    # 1. PlantDoc (real field images - priority, never capped)
    pd_train = _collect_folder(os.path.join(DATASET_ROOT, "plantdoc", "train"), PLANTDOC_MAP, cap=0, seen_hashes=seen_hashes, rng=rng)
    pd_test = _collect_folder(os.path.join(DATASET_ROOT, "plantdoc", "test"), PLANTDOC_MAP, cap=0, seen_hashes=seen_hashes, rng=rng)
    for k, v in pd_train.items():
        train_pool[k].extend(v)
    for k, v in pd_test.items():
        test_only[k].extend(v)

    # 2. PlantVillage 38 classes (capped at 350 per class for balanced multi-crop training)
    pv_train_dir = os.path.join(DATASET_ROOT, "pv", "train")
    if os.path.exists(pv_train_dir):
        pv_classes = {d: d for d in os.listdir(pv_train_dir) if os.path.isdir(os.path.join(pv_train_dir, d))}
        pv_collected = _collect_folder(pv_train_dir, pv_classes, cap=320, seen_hashes=seen_hashes, rng=rng)
        for k, v in pv_collected.items():
            train_pool[k].extend(v)

    pv_val_dir = os.path.join(DATASET_ROOT, "pv", "valid")
    if os.path.exists(pv_val_dir):
        pv_val_classes = {d: d for d in os.listdir(pv_val_dir) if os.path.isdir(os.path.join(pv_val_dir, d))}
        pv_val_collected = _collect_folder(pv_val_dir, pv_val_classes, cap=80, seen_hashes=seen_hashes, rng=rng)
        for k, v in pv_val_collected.items():
            test_only[k].extend(v)

    # 3. Indian Crop Datasets
    sources = [
        (os.path.join(DATASET_ROOT, "cotton", "cotton"), COTTON_MAP, 0),
        (os.path.join(DATASET_ROOT, "rice", "rice_leaf_diseases"), RICE_MAP, 0),
        (os.path.join(DATASET_ROOT, "wheat", "wheat_leaf"), WHEAT_MAP, 0),
        (os.path.join(DATASET_ROOT, "sugarcane"), SUGARCANE_MAP, 0),
        (os.path.join(DATASET_ROOT, "onion", "onion datasets"), ONION_MAP, 450),
        (os.path.join(DATASET_ROOT, "citrus"), CITRUS_ORANGE_MAP, 0),
        (os.path.join(DATASET_ROOT, "orange"), CITRUS_ORANGE_MAP, 0),
        (os.path.join(DATASET_ROOT, "pomegranate"), POMEGRANATE_MAP, 0),
        (os.path.join(DATASET_ROOT, "pomegranate_dl", "Pomegranate Diseases Dataset"), POMEGRANATE_MAP, 350),
        (os.path.join(DATASET_ROOT, "banana", "BananaLSD", "OriginalSet"), BANANA_MAP, 0),
        (os.path.join(DATASET_ROOT, "mango"), MANGO_MAP, 350),
        (os.path.join(DATASET_ROOT, "turmeric", "Turmeric Plant Disease"), TURMERIC_MAP, 0),
        (os.path.join(DATASET_ROOT, "bajra_clean"), BAJRA_MAP, 350),
        (
            os.path.join(
                DATASET_ROOT,
                "groundnut_clean",
                "Dataset of groundnut plant leaf images for classification and detection",
                "Raw_Data",
            ),
            GROUNDNUT_MAP,
            350,
        ),
        (os.path.join(DATASET_ROOT, "guava", "GuavaDiseaseDataset", "GuavaDiseaseDataset", "train"), GUAVA_MAP, 350),
        (os.path.join(DATASET_ROOT, "guava", "GuavaDiseaseDataset", "GuavaDiseaseDataset", "val"), GUAVA_MAP, 350),
        (os.path.join(DATASET_ROOT, "coconut"), COCONUT_MAP, 350),
        (os.path.join(DATASET_ROOT, "soybean_dl"), SOYBEAN_DL_MAP, 350),
        (os.path.join(DATASET_ROOT, "watermelon"), WATERMELON_MAP, 350),
        (os.path.join(DATASET_ROOT, "papaya", "Dataset", "papaya main dataset"), PAPAYA_MAP, 350),
        (os.path.join(DATASET_ROOT, "papaya_fruit", "dataset"), PAPAYA_MAP, 350),
        (os.path.join(DATASET_ROOT, "lemon_clean"), LEMON_MAP, 350),
        (os.path.join(DATASET_ROOT, "blackgram", "Black Gram Leaf"), BLACKGRAM_MAP, 350),
        (os.path.join(DATASET_ROOT, "chickpea_dl", "FUSARIUM-22", "dataset_raw"), CHICKPEA_MAP, 220),
    ]
    for src_dir, mapping, cap in sources:
        collected = _collect_folder(src_dir, mapping, cap=cap, seen_hashes=seen_hashes, rng=rng)
        for k, v in collected.items():
            train_pool[k].extend(v)

    guava_test = _collect_folder(
        os.path.join(DATASET_ROOT, "guava", "GuavaDiseaseDataset", "GuavaDiseaseDataset", "test"),
        GUAVA_MAP,
        cap=0,
        seen_hashes=seen_hashes,
        rng=rng,
    )
    for k, v in guava_test.items():
        test_only[k].extend(v)

    all_classes = sorted(set(list(train_pool.keys()) + list(test_only.keys())))
    cls_to_idx = {c: i for i, c in enumerate(all_classes)}

    train_samples: List[Tuple[str, int]] = []
    val_samples: List[Tuple[str, int]] = []
    test_samples: List[Tuple[str, int]] = []

    for c in all_classes:
        idx = cls_to_idx[c]
        pool = train_pool.get(c, [])
        ext_test = test_only.get(c, [])

        if ext_test:
            # Split pool into 85% train, 15% val; keep ext_test as held-out test
            if len(pool) >= 8:
                tr, va = train_test_split(pool, test_size=0.15, random_state=SEED)
            else:
                tr, va = pool, []
            train_samples.extend([(p, idx) for p in tr])
            val_samples.extend([(p, idx) for p in va])
            test_samples.extend([(p, idx) for p in ext_test])
        else:
            if len(pool) < 8:
                print(f"[SKIP] Class {c} has only {len(pool)} samples; skipping.", flush=True)
                continue
            # Split pool 75% train, 12.5% val, 12.5% test
            tr, tmp = train_test_split(pool, test_size=0.25, random_state=SEED)
            va, te = train_test_split(tmp, test_size=0.50, random_state=SEED)
            train_samples.extend([(p, idx) for p in tr])
            val_samples.extend([(p, idx) for p in va])
            test_samples.extend([(p, idx) for p in te])

    return all_classes, train_samples, val_samples, test_samples


def fit_temperature(logits: torch.Tensor, labels: torch.Tensor) -> float:
    temp = nn.Parameter(torch.ones(1, device=logits.device))
    optimizer = torch.optim.LBFGS([temp], lr=0.02, max_iter=60)
    criterion = nn.CrossEntropyLoss()

    def _eval():
        optimizer.zero_grad()
        loss = criterion(logits / torch.clamp(temp, 0.2, 5.0), labels)
        loss.backward()
        return loss

    optimizer.step(_eval)
    return float(torch.clamp(temp, 0.2, 5.0).item())


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--total-epochs", type=int, default=EPOCHS)
    parser.add_argument("--max-run-epochs", type=int, default=5)
    parser.add_argument("--fresh", action="store_true")
    args = parser.parse_args()

    total_epochs = args.total_epochs
    max_run_epochs = args.max_run_epochs

    torch.manual_seed(SEED)
    np.random.seed(SEED)
    random.seed(SEED)

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    print(f"=== KrishiMitra AI GPU Training on {device} ===", flush=True)
    if device.type == "cuda":
        print(f"GPU: {torch.cuda.get_device_name(0)}", flush=True)

    classes, train_samples, val_samples, test_samples = gather_all_datasets()
    num_classes = len(classes)
    print(f"Total Classes: {num_classes}", flush=True)
    if num_classes < 40:
        raise RuntimeError(
            f"Found only {num_classes} classes under {DATASET_ROOT}. Refusing to overwrite 66-class best_disease_model.pth. "
            "Use server.ml_engine.disease_detector.train_orange_specialist for Orange/Citrus specialist training."
        )
    print(f"Split -> Train: {len(train_samples)} | Val: {len(val_samples)} | Test: {len(test_samples)}", flush=True)

    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.65, 1.0)),
        transforms.RandomHorizontalFlip(p=0.5),
        transforms.RandomVerticalFlip(p=0.2),
        transforms.RandomRotation(30),
        transforms.ColorJitter(brightness=0.28, contrast=0.28, saturation=0.28, hue=0.04),
        transforms.RandomPerspective(distortion_scale=0.18, p=0.25),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
        transforms.RandomErasing(p=0.12),
    ])
    eval_tf = transforms.Compose([
        transforms.Resize((224, 224)),
        transforms.ToTensor(),
        transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
    ])

    # Sqrt inverse class weighting so smaller Indian datasets (Rice/Wheat) are well-represented
    counts = Counter(lbl for _, lbl in train_samples)
    sample_weights = [1.0 / np.sqrt(counts[lbl]) for _, lbl in train_samples]
    sampler = WeightedRandomSampler(sample_weights, num_samples=len(train_samples), replacement=True)

    train_loader = DataLoader(
        PathImageDataset(train_samples, train_tf),
        batch_size=BATCH_SIZE,
        sampler=sampler,
        num_workers=4,
        pin_memory=(device.type == "cuda"),
    )
    val_loader = DataLoader(
        PathImageDataset(val_samples, eval_tf),
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=4,
        pin_memory=(device.type == "cuda"),
    )
    test_loader = DataLoader(
        PathImageDataset(test_samples, eval_tf),
        batch_size=BATCH_SIZE,
        shuffle=False,
        num_workers=4,
        pin_memory=(device.type == "cuda"),
    )

    # Warm-start ConvNeXt-Tiny from existing field-calibrated 38-class checkpoint
    model = timm.create_model("convnext_tiny.fb_in22k_ft_in1k", pretrained=False, num_classes=num_classes)
    if os.path.exists(BACKUP_INIT_PTH):
        init_ckpt = torch.load(BACKUP_INIT_PTH, map_location="cpu", weights_only=True)
        if isinstance(init_ckpt, dict) and init_ckpt.get("arch") == "timm_convnext_tiny":
            old_sd = init_ckpt["model_state_dict"]
            old_classes = init_ckpt.get("class_names", [])
            # Load backbone weights excluding head
            backbone_sd = {k: v for k, v in old_sd.items() if not k.startswith("head.fc.")}
            model.load_state_dict(backbone_sd, strict=False)
            # Copy matching head rows for the 38 existing classes
            if "head.fc.weight" in old_sd and "head.fc.bias" in old_sd:
                with torch.no_grad():
                    for old_i, cname in enumerate(old_classes):
                        if cname in classes:
                            new_i = classes.index(cname)
                            model.head.fc.weight[new_i].copy_(old_sd["head.fc.weight"][old_i])
                            model.head.fc.bias[new_i].copy_(old_sd["head.fc.bias"][old_i])
            print(f"Warm-started ConvNeXt-Tiny backbone + {len(old_classes)} class heads.", flush=True)
        else:
            model = timm.create_model("convnext_tiny.fb_in22k_ft_in1k", pretrained=True, num_classes=num_classes)
    else:
        model = timm.create_model("convnext_tiny.fb_in22k_ft_in1k", pretrained=True, num_classes=num_classes)

    model = model.to(device)

    backbone_params = [p for n, p in model.named_parameters() if not n.startswith("head.fc.")]
    head_params = [p for n, p in model.named_parameters() if n.startswith("head.fc.")]
    optimizer = torch.optim.AdamW(
        [{"params": backbone_params, "lr": BACKBONE_LR}, {"params": head_params, "lr": HEAD_LR}],
        weight_decay=1e-4,
    )
    scheduler = torch.optim.lr_scheduler.CosineAnnealingLR(optimizer, T_max=total_epochs)
    criterion = nn.CrossEntropyLoss(label_smoothing=0.08)
    scaler = torch.amp.GradScaler("cuda", enabled=(device.type == "cuda"))

    start_epoch = 0
    best_val_acc = 0.0
    best_state = None

    if not args.fresh and os.path.exists(RESUME_CKPT_PTH):
        ckpt_res = torch.load(RESUME_CKPT_PTH, map_location="cpu", weights_only=False)
        if ckpt_res.get("classes") == classes:
            model.load_state_dict(ckpt_res["model_state_dict"])
            optimizer.load_state_dict(ckpt_res["optimizer_state_dict"])
            scheduler.load_state_dict(ckpt_res["scheduler_state_dict"])
            start_epoch = int(ckpt_res.get("epoch", 0))
            best_val_acc = float(ckpt_res.get("best_val_acc", 0.0))
            best_state = ckpt_res.get("best_state")
            print(f"Resumed 66-class checkpoint from Epoch {start_epoch}/{total_epochs} (Best Val Acc: {best_val_acc*100:.2f}%)", flush=True)

    run_until = min(total_epochs, start_epoch + max_run_epochs)
    for epoch in range(start_epoch, run_until):
        model.train()
        running_loss = 0.0
        for step, (x, y) in enumerate(train_loader):
            x = x.to(device, non_blocking=True)
            y = y.to(device, non_blocking=True)
            optimizer.zero_grad(set_to_none=True)
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                logits = model(x)
                loss = criterion(logits, y)
            scaler.scale(loss).backward()
            scaler.step(optimizer)
            scaler.update()
            running_loss += float(loss.item())

        scheduler.step()

        # Validation
        model.eval()
        val_preds, val_targets = [], []
        with torch.inference_mode():
            for x, y in val_loader:
                x = x.to(device, non_blocking=True)
                with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                    logits = model(x)
                val_preds.extend(logits.argmax(dim=1).cpu().tolist())
                val_targets.extend(y.tolist())

        val_acc = accuracy_score(val_targets, val_preds)
        avg_loss = running_loss / max(1, len(train_loader))
        print(f"Epoch {epoch+1:02d}/{total_epochs} | Loss: {avg_loss:.4f} | Val Acc: {val_acc*100:.2f}%", flush=True)

        if val_acc > best_val_acc:
            best_val_acc = val_acc
            best_state = {k: v.cpu().clone() for k, v in model.state_dict().items()}

        torch.save(
            {
                "epoch": epoch + 1,
                "classes": classes,
                "best_val_acc": best_val_acc,
                "best_state": best_state,
                "model_state_dict": {k: v.cpu() for k, v in model.state_dict().items()},
                "optimizer_state_dict": optimizer.state_dict(),
                "scheduler_state_dict": scheduler.state_dict(),
            },
            RESUME_CKPT_PTH,
        )

    if run_until < total_epochs:
        print(f"Batch complete ({run_until}/{total_epochs} epochs saved to {RESUME_CKPT_PTH}). Re-run without --fresh to continue.", flush=True)
        return

    # Restore best weights & calibrate temperature on validation logits
    if best_state is not None:
        model.load_state_dict(best_state)
    model = model.to(device)
    model.eval()

    val_logits_list, val_lbls_list = [], []
    with torch.inference_mode():
        for x, y in val_loader:
            x = x.to(device, non_blocking=True)
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                val_logits_list.append(model(x).float().cpu())
            val_lbls_list.append(y)
    calibrated_temp = fit_temperature(torch.cat(val_logits_list), torch.cat(val_lbls_list))
    print(f"Calibrated Temperature T = {calibrated_temp:.4f}", flush=True)

    # Final Held-Out Test Evaluation
    test_preds, test_targets = [], []
    with torch.inference_mode():
        for x, y in test_loader:
            x = x.to(device, non_blocking=True)
            with torch.amp.autocast("cuda", enabled=(device.type == "cuda")):
                logits = model(x)
            test_preds.extend(logits.argmax(dim=1).cpu().tolist())
            test_targets.extend(y.tolist())

    test_acc = accuracy_score(test_targets, test_preds)
    cls_rep = classification_report(test_targets, test_preds, target_names=classes, output_dict=True, zero_division=0)
    print(f"=== Held-Out Test Accuracy ({num_classes} classes): {test_acc*100:.2f}% ===", flush=True)

    torch.save(
        {
            "arch": "timm_convnext_tiny",
            "timm_model_name": "convnext_tiny.fb_in22k_ft_in1k",
            "class_names": classes,
            "temperature": round(calibrated_temp, 4),
            "best_val_accuracy": round(float(best_val_acc), 4),
            "test_accuracy": round(float(test_acc), 4),
            "model_state_dict": model.cpu().state_dict(),
        },
        OUTPUT_PTH,
    )
    print(f"Saved {num_classes}-class model to {OUTPUT_PTH} ({round(os.path.getsize(OUTPUT_PTH)/1e6, 2)} MB)", flush=True)

    os.makedirs(os.path.dirname(REPORT_PATH), exist_ok=True)
    with open(REPORT_PATH, "w", encoding="utf-8") as f:
        json.dump(
            {
                "architecture": "ConvNeXt-Tiny (timm convnext_tiny.fb_in22k_ft_in1k)",
                "gpu_used": torch.cuda.get_device_name(0) if device.type == "cuda" else "cpu",
                "num_classes": num_classes,
                "classes": classes,
                "train_samples": len(train_samples),
                "val_samples": len(val_samples),
                "test_samples": len(test_samples),
                "best_val_accuracy": round(float(best_val_acc), 4),
                "held_out_test_accuracy": round(float(test_acc), 4),
                "calibrated_temperature": round(calibrated_temp, 4),
                "per_class_metrics": {k: v for k, v in cls_rep.items() if k in classes},
            },
            f,
            indent=2,
        )


if __name__ == "__main__":
    main()
