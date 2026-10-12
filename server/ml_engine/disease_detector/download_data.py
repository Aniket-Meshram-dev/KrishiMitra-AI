"""
Dataset Downloader for KrishiMitra AI - Maharashtra In-Scope Crops
Crops: Tomato, Potato, Grape, Corn (Maize) - 21 Classes total

Free Verified Sources:
1. Kaggle: 'emmarex/plantdisease' or 'abdallahalidev/plantvillage-dataset'
2. Hugging Face: 'datasets/PlantVillage'
"""

import os
import sys

IN_SCOPE_DIRS = [
    "Corn_(maize)___Cercospora_leaf_spot Gray_leaf_spot",
    "Corn_(maize)___Common_rust_",
    "Corn_(maize)___Northern_Leaf_Blight",
    "Corn_(maize)___healthy",
    "Grape___Black_rot",
    "Grape___Esca_(Black_Measles)",
    "Grape___Leaf_blight_(Isariopsis_Leaf_Spot)",
    "Grape___healthy",
    "Potato___Early_blight",
    "Potato___Late_blight",
    "Potato___healthy",
    "Tomato___Bacterial_spot",
    "Tomato___Early_blight",
    "Tomato___Late_blight",
    "Tomato___Leaf_Mold",
    "Tomato___Septoria_leaf_spot",
    "Tomato___Spider_mites Two-spotted_spider_mite",
    "Tomato___Target_Spot",
    "Tomato___Tomato_Yellow_Leaf_Curl_Virus",
    "Tomato___Tomato_mosaic_virus",
    "Tomato___healthy"
]

def download_via_kaggle(destination_dir="./data/plantvillage_filtered"):
    """
    Downloads via kaggle CLI.
    Run: `pip install kaggle` and place `kaggle.json` in ~/.kaggle/
    """
    print("=" * 60)
    print("Downloading PlantVillage dataset via Kaggle...")
    print("Target classes (21 in-scope):", len(IN_SCOPE_DIRS))
    os.makedirs(destination_dir, exist_ok=True)
    
    cmd = "kaggle datasets download -d abdallahalidev/plantvillage-dataset --unzip -p ./data/raw_plantvillage"
    print(f"Command: {cmd}")
    os.system(cmd)
    
    # Filter only in-scope directories
    print("Filtering in-scope directories into:", destination_dir)
    raw_dir = "./data/raw_plantvillage/plantvillage dataset/color"
    if os.path.exists(raw_dir):
        import shutil
        for folder in IN_SCOPE_DIRS:
            src = os.path.join(raw_dir, folder)
            dst = os.path.join(destination_dir, folder)
            if os.path.exists(src) and not os.path.exists(dst):
                shutil.copytree(src, dst)
                print(f"Copied {folder}")
        print("Done filtering.")
    else:
        print(f"Please check raw directory path: {raw_dir}")

if __name__ == "__main__":
    download_via_kaggle()
