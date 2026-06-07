# PCA Eigenface Recognition System

**Based on:** Erwin et al., *"A Study about Principle Component Analysis and Eigenface for Facial Extraction"*  
*IOP Conf. Series: Journal of Physics 1196 (2019) 012010*

---

## Overview

A full-stack web application implementing PCA-based face recognition as described in the paper. The backend implements all four core equations from the paper; the frontend provides an interactive UI for dataset management, recognition, and eigenface visualization.

---

## Tech Stack

| Layer    | Technology                    |
|----------|-------------------------------|
| Backend  | Python · FastAPI · NumPy · Pillow |
| Frontend | React 18 · Vite               |
| ML       | PCA (NumPy only, no sklearn)  |

---

## Quick Start

```bash
# Clone or place files in pca-faceapp/
chmod +x start.sh
./start.sh
```

Then open **http://localhost:5173** in your browser.

- **Backend API docs:** http://localhost:8000/docs

### Manual startup (two terminals)

```bash
# Terminal 1 – Backend
cd backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Terminal 2 – Frontend
cd frontend
npm install
npm run dev
```

---

## Paper Equations Implemented

| Eq. | Formula             | Purpose                         |
|-----|---------------------|---------------------------------|
| 1   | Ψ = (1/M) Σ Γi     | Mean face computation           |
| 3   | Φi = Γi − Ψ        | Mean subtraction                |
| 2   | C = AᵀA            | Covariance matrix (compact)     |
| 4   | AᵀA Xi = λi Xi     | Eigenvalue / eigenvector decomp |

Recognition uses **minimum Euclidean distance** in PCA-projected space (as in the paper's Figure 2 flowchart).

---

## API Endpoints

| Method | Endpoint           | Description                       |
|--------|--------------------|-----------------------------------|
| POST   | `/dataset/add`     | Add labelled face to dataset      |
| POST   | `/dataset/train`   | Run PCA training                  |
| POST   | `/recognize`       | Recognise a query face            |
| GET    | `/eigenfaces`      | Get top-k eigenface images        |
| GET    | `/mean-face`       | Get mean face image               |
| GET    | `/dataset/info`    | Dataset + model status            |
| DELETE | `/dataset/clear`   | Clear all data                    |

---

## Workflow

```
1. Dataset Tab
   └─ Add ≥2 labelled face images (different people or same person, multiple angles)
   └─ Click "Train PCA"

2. Recognize Tab
   └─ Upload a query face
   └─ Click "Run Recognition"
   └─ View match, Euclidean distances, and PCA reconstruction

3. Eigenfaces Tab
   └─ Visualize top-k eigenfaces (principal components)
   └─ View mean face and eigenvalue magnitudes
```

---

## Notes

- Images are resized to **100×100 px greyscale** before PCA (reduces dimensionality to 10,000)
- The compact covariance trick (M×M instead of D×D) is used for efficiency
- Number of PCA components = min(20, M-1) where M = training set size
- All data is **in-memory only** — restarting the backend clears the dataset
- For persistent storage, add a SQLite/filesystem layer to `main.py`

---

## Performance (Paper Baseline)

| Metric    | Paper Result |
|-----------|-------------|
| Accuracy  | 0.595       |
| Precision | 0.630       |
| Recall    | 0.598       |

Performance in your deployment will vary with dataset size and image quality.
