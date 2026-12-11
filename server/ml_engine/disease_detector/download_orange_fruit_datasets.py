"""
Downloads free Kaggle & public Orange/Citrus Fruit & Leaf Disease Datasets into
C:/Users/ANIKET/Downloads/krishi_datasets for local NVIDIA RTX 3050 GPU training.

Usage (PowerShell):
  $env:KAGGLE_API_TOKEN="<your-token>"
  server\\.venv\\Scripts\\python.exe -m server.ml_engine.disease_detector.download_orange_fruit_datasets
"""

import os
import subprocess
import sys
import urllib.request
import zipfile

DATASET_ROOT = r"C:\Users\ANIKET\Downloads\krishi_datasets"

KAGGLE_DATASETS = [
    ("ashifahmedshuvo/orange-dataset", os.path.join(DATASET_ROOT, "orange", "fruit")),
    ("jonathancristovao/orange-diseases-dataset", os.path.join(DATASET_ROOT, "orange", "fruit_extra")),
]

DIRECT_ZIPS = [
    (
        "https://storage.googleapis.com/download.tensorflow.org/data/citrus_leaves.zip",
        os.path.join(DATASET_ROOT, "orange", "leaf_tfds"),
    ),
]


def _dir_has_files(path: str) -> bool:
    for _, _, files in os.walk(path):
        if files:
            return True
    return False


def download_datasets() -> None:
    os.makedirs(DATASET_ROOT, exist_ok=True)
    ok_count = 0

    for slug, target_dir in KAGGLE_DATASETS:
        os.makedirs(target_dir, exist_ok=True)
        if _dir_has_files(target_dir):
            print(f"[SKIP] {slug} already downloaded at {target_dir}")
            ok_count += 1
            continue
        print(f"Downloading Kaggle {slug} -> {target_dir} ...")
        cmd = [
            sys.executable,
            "-m",
            "kaggle",
            "datasets",
            "download",
            "-d",
            slug,
            "-p",
            target_dir,
            "--unzip",
        ]
        try:
            subprocess.run(cmd, check=True)
            ok_count += 1
        except subprocess.CalledProcessError as exc:
            print(f"[WARN] Skipped {slug} (Kaggle HTTP/access error: {exc}). Continuing...")

    for url, target_dir in DIRECT_ZIPS:
        os.makedirs(target_dir, exist_ok=True)
        if _dir_has_files(target_dir):
            print(f"[SKIP] {url} already extracted at {target_dir}")
            ok_count += 1
            continue
        zip_path = os.path.join(target_dir, "archive.zip")
        try:
            print(f"Downloading public archive {url} -> {target_dir} ...")
            urllib.request.urlretrieve(url, zip_path)
            with zipfile.ZipFile(zip_path, "r") as zf:
                zf.extractall(target_dir)
            os.remove(zip_path)
            ok_count += 1
        except Exception as exc:
            print(f"[WARN] Could not fetch {url}: {exc}")

    print(f"Finished dataset sync ({ok_count} sources ready in {os.path.join(DATASET_ROOT, 'orange')}).")


if __name__ == "__main__":
    download_datasets()
