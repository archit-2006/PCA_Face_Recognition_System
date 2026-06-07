import requests
import os

DATASET_PATH = r"C:\Users\Archit\Downloads\SOF"  # change this
API = "http://localhost:8000"

for img_file in os.listdir(DATASET_PATH):
    if not img_file.lower().endswith((".jpg", ".png", ".jpeg")):
        continue
    
    label = img_file[:4]  # first 4 characters = person ID
    img_path = os.path.join(DATASET_PATH, img_file)
    
    with open(img_path, "rb") as f:
        r = requests.post(
            f"{API}/dataset/add?label={label}",
            files={"file": f}
        )
    print(f"Added {img_file} → label: {label} | {r.json()}")

# Train after all loaded
r = requests.post(f"{API}/dataset/train")
print("Training done:", r.json())