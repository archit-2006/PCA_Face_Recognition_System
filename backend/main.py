from fastapi import FastAPI, File, UploadFile, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import numpy as np
from PIL import Image
import io
import base64
import os
import json
from typing import List

app = FastAPI(title="PCA Eigenface Recognition API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── In-memory dataset store ───────────────────────────────────────────────────
IMAGE_SIZE = (100, 100)
dataset: List[dict] = []          # [{label, vector}]
pca_state: dict = {}              # holds mean, eigenvectors, projected training set

# ─── PCA helpers (direct from paper equations 1–4) ────────────────────────────

def img_to_vector(pil_img: Image.Image) -> np.ndarray:
    """Resize, greyscale, flatten to 1-D vector."""
    img = pil_img.convert("L").resize(IMAGE_SIZE)
    return np.array(img, dtype=np.float64).flatten()

def compute_pca(vectors: np.ndarray, n_components: int = 20):
    """
    Implements equations from the paper:
      Eq.1  Ψ  = (1/M) Σ Γi            (mean face)
      Eq.3  Φi = Γi − Ψ                (mean-subtracted)
      Eq.2  C  = A^T A                  (covariance, compact trick)
      Eq.4  A^T A Xi = λi Xi            (eigenvectors)
    """
    M = len(vectors)
    # Eq.1 – mean face
    mean_face = np.mean(vectors, axis=0)                   # shape (D,)

    # Eq.3 – subtract mean
    A = (vectors - mean_face).T                            # shape (D, M)

    # Eq.2 – compact covariance (M×M instead of D×D)
    C_small = A.T @ A                                      # shape (M, M)

    # Eq.4 – eigendecomposition
    eigenvalues, eigenvectors_small = np.linalg.eigh(C_small)

    # Sort descending
    idx = np.argsort(eigenvalues)[::-1]
    eigenvalues = eigenvalues[idx]
    eigenvectors_small = eigenvectors_small[:, idx]

    # Map back to full-dimensional eigenvectors
    eigenvectors = A @ eigenvectors_small                  # shape (D, M)

    # Normalise
    norms = np.linalg.norm(eigenvectors, axis=0, keepdims=True)
    norms[norms == 0] = 1
    eigenvectors = eigenvectors / norms                    # shape (D, M)

    # Keep top-k
    k = min(n_components, M - 1)
    eigenvectors = eigenvectors[:, :k]
    eigenvalues  = eigenvalues[:k]

    return mean_face, eigenvectors, eigenvalues

def project(vector: np.ndarray, mean_face: np.ndarray, eigenvectors: np.ndarray) -> np.ndarray:
    """Project a face vector into PCA space."""
    return eigenvectors.T @ (vector - mean_face)

def euclidean_distance(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.linalg.norm(a - b))

def array_to_b64_img(arr: np.ndarray) -> str:
    """Normalise a 1-D face vector to [0,255] and encode as base64 PNG."""
    h, w = IMAGE_SIZE
    face = arr.reshape(h, w)
    face = face - face.min()
    mx = face.max()
    if mx > 0:
        face = face / mx * 255
    pil = Image.fromarray(face.astype(np.uint8), mode="L")
    buf = io.BytesIO()
    pil.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode()

# ─── Routes ───────────────────────────────────────────────────────────────────

@app.get("/")
def root():
    return {"message": "PCA Eigenface API – paper: Erwin et al., 2019"}

@app.post("/dataset/add")
async def add_to_dataset(label: str, file: UploadFile = File(...)):
    """Add a labelled face image to the training dataset."""
    contents = await file.read()
    try:
        img = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(400, "Invalid image file.")
    vec = img_to_vector(img)
    dataset.append({"label": label, "vector": vec.tolist()})
    # Rebuild PCA if we have enough samples
    if len(dataset) >= 2:
        _rebuild_pca()
    return {"message": f"Added '{label}' to dataset.", "total_samples": len(dataset)}

@app.post("/dataset/train")
def train():
    """Explicitly trigger PCA training."""
    if len(dataset) < 2:
        raise HTTPException(400, "Need at least 2 images in dataset.")
    _rebuild_pca()
    return {
        "message": "PCA trained successfully.",
        "samples": len(dataset),
        "components": len(pca_state.get("eigenvalues", [])),
    }

def _rebuild_pca():
    vectors = np.array([d["vector"] for d in dataset])
    mean_face, eigenvectors, eigenvalues = compute_pca(vectors)
    projections = [project(np.array(d["vector"]), mean_face, eigenvectors).tolist()
                   for d in dataset]
    pca_state["mean_face"]    = mean_face
    pca_state["eigenvectors"] = eigenvectors
    pca_state["eigenvalues"]  = eigenvalues
    pca_state["projections"]  = projections

@app.post("/recognize")
async def recognize(file: UploadFile = File(...)):
    """Upload a query face; returns best match + metrics."""
    if not pca_state:
        raise HTTPException(400, "No PCA model yet. Add images and train first.")

    contents = await file.read()
    try:
        img = Image.open(io.BytesIO(contents))
    except Exception:
        raise HTTPException(400, "Invalid image file.")

    query_vec   = img_to_vector(img)
    mean_face   = pca_state["mean_face"]
    eigenvecs   = pca_state["eigenvectors"]
    projections = pca_state["projections"]

    # Project query into eigenface space
    query_proj = project(query_vec, mean_face, eigenvecs)

    # Euclidean distance to all training projections (paper § 4, PCA flowchart)
    distances = [
        {"label": dataset[i]["label"],
         "distance": euclidean_distance(query_proj, np.array(p))}
        for i, p in enumerate(projections)
    ]
    distances.sort(key=lambda x: x["distance"])
    best = distances[0]

    # Reconstruction of query from eigenfaces
    reconstruction = mean_face + eigenvecs @ query_proj
    reconstruction_b64 = array_to_b64_img(reconstruction)

    # Confidence: inverse-distance score (relative)
    total_inv = sum(1 / (d["distance"] + 1e-6) for d in distances)
    confidence = (1 / (best["distance"] + 1e-6)) / total_inv

    return {
        "best_match":        best["label"],
        "distance":          round(best["distance"], 4),
        "confidence":        round(confidence * 100, 2),
        "all_distances":     distances[:5],
        "reconstruction_b64": reconstruction_b64,
        "n_components_used": len(pca_state["eigenvalues"]),
    }

@app.get("/eigenfaces")
def get_eigenfaces(top_k: int = 6):
    """Return top-k eigenfaces as base64 PNG images."""
    if not pca_state:
        raise HTTPException(400, "Train the model first.")
    eigenvecs = pca_state["eigenvectors"]
    k = min(top_k, eigenvecs.shape[1])
    results = []
    for i in range(k):
        ef = eigenvecs[:, i]
        results.append({
            "index":      i + 1,
            "eigenvalue": round(float(pca_state["eigenvalues"][i]), 2),
            "image_b64":  array_to_b64_img(ef),
        })
    return {"eigenfaces": results}

@app.get("/dataset/info")
def dataset_info():
    return {
        "total_samples": len(dataset),
        "labels":        [d["label"] for d in dataset],
        "pca_trained":   bool(pca_state),
        "components":    len(pca_state.get("eigenvalues", [])),
    }

@app.delete("/dataset/clear")
def clear_dataset():
    dataset.clear()
    pca_state.clear()
    return {"message": "Dataset cleared."}

@app.get("/mean-face")
def get_mean_face():
    if not pca_state:
        raise HTTPException(400, "Train the model first.")
    return {"image_b64": array_to_b64_img(pca_state["mean_face"])}

import os

@app.post("/dataset/bulk-add")
async def bulk_add(files: List[UploadFile] = File(...), labels: str = ""):
    label_list = [l.strip() for l in labels.split(",")] if labels else []
    added = 0
    for i, file in enumerate(files):
        contents = await file.read()
        try:
            img = Image.open(io.BytesIO(contents))
            base_name = os.path.basename(file.filename)
            label = label_list[i] if i < len(label_list) else base_name[:4]
            vec = img_to_vector(img)
            dataset.append({"label": label, "vector": vec.tolist()})
            added += 1
        except:
            continue
    if len(dataset) >= 2:
        _rebuild_pca()
    return {"added": added, "total_samples": len(dataset)}