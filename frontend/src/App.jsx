import { useState } from "react";
import DatasetManager from "./components/DatasetManager";
import RecognizePanel from "./components/RecognizePanel";
import EigenfacesPanel from "./components/EigenfacesPanel";
import StatusBar from "./components/StatusBar";
import "./App.css";

export default function App() {
  const [activeTab, setActiveTab] = useState("dataset");
  const [datasetInfo, setDatasetInfo] = useState({ total_samples: 0, labels: [], pca_trained: false, components: 0 });

  const refreshInfo = async () => {
    try {
      const r = await fetch("http://localhost:8000/dataset/info");
      setDatasetInfo(await r.json());
    } catch {}
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-left">
          <div className="logo-mark">PCA</div>
          <div className="header-titles">
            <h1>Eigenface Recognition</h1>
            <p>Based on Erwin et al., 2019 · Principal Component Analysis</p>
          </div>
        </div>
        <StatusBar info={datasetInfo} onRefresh={refreshInfo} />
      </header>

      <nav className="tab-nav">
        {[
          { id: "dataset", label: "01 — Dataset", desc: "Add training images" },
          { id: "recognize", label: "02 — Recognize", desc: "Match a face" },
          { id: "eigenfaces", label: "03 — Eigenfaces", desc: "Visualize PCA" },
        ].map((t) => (
          <button
            key={t.id}
            className={`tab-btn ${activeTab === t.id ? "active" : ""}`}
            onClick={() => setActiveTab(t.id)}
          >
            <span className="tab-label">{t.label}</span>
            <span className="tab-desc">{t.desc}</span>
          </button>
        ))}
      </nav>

      <main className="app-main">
        {activeTab === "dataset" && <DatasetManager onUpdate={refreshInfo} />}
        {activeTab === "recognize" && <RecognizePanel info={datasetInfo} />}
        {activeTab === "eigenfaces" && <EigenfacesPanel />}
      </main>

      <footer className="app-footer">
        <span>PCA + Eigenface · Eq.1–4 from Erwin et al. 2019 · IOP Conf. Ser. 1196 012010</span>
      </footer>
    </div>
  );
}