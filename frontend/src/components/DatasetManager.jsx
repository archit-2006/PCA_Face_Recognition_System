import { useState, useRef } from "react";

const API = "http://localhost:8000";

function Toast({ msg, type, onClose }) {
  if (!msg) return null;
  return (
    <div className={`toast ${type}`} onClick={onClose}>{msg}</div>
  );
}

export default function DatasetManager({ onUpdate }) {
  const [label, setLabel]         = useState("");
  const [preview, setPreview]     = useState(null);
  const [file, setFile]           = useState(null);
  const [uploading, setUploading] = useState(false);
  const [training, setTraining]   = useState(false);
  const [toast, setToast]         = useState(null);
  const [samples, setSamples]     = useState([]);
  const [drag, setDrag]           = useState(false);
  const inputRef = useRef();

  const showToast = (msg, type = "info") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleFile = (f) => {
    if (!f) return;
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreview(url);
  };

  const handleUpload = async () => {
    if (!label.trim() || !file) return showToast("Provide label and image.", "error");
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`${API}/dataset/add?label=${encodeURIComponent(label.trim())}`, {
        method: "POST", body: fd,
      });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail);
      showToast(`Added "${label}" · ${data.total_samples} total`, "success");
      setSamples(prev => [...prev, { label: label.trim(), preview }]);
      setLabel(""); setFile(null); setPreview(null);
      if (inputRef.current) inputRef.current.value = "";
      onUpdate();
    } catch (e) {
      showToast(e.message, "error");
    }
    setUploading(false);
  };

  const handleTrain = async () => {
    setTraining(true);
    try {
      const r = await fetch(`${API}/dataset/train`, { method: "POST" });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail);
      showToast(`PCA trained · ${data.components} eigenvectors extracted`, "success");
      onUpdate();
    } catch (e) {
      showToast(e.message, "error");
    }
    setTraining(false);
  };

  const handleFolderUpload = async (e) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const filesArray = Array.from(fileList);
      let totalAdded = 0;
      let finalTotalSamples = 0;

      // Update samples preview for the first 5 added
      const newSamples = [];
      for (let i = 0; i < Math.min(5, filesArray.length); i++) {
         if (filesArray[i].name.match(/\.(jpg|jpeg|png|webp|gif)$/i)) {
           newSamples.push({
             label: filesArray[i].name.substring(0, 4),
             preview: URL.createObjectURL(filesArray[i])
           });
         }
      }

      // Chunk into batches of 500 to avoid HTTP limits
      const BATCH_SIZE = 500;
      for (let i = 0; i < filesArray.length; i += BATCH_SIZE) {
        const batch = filesArray.slice(i, i + BATCH_SIZE);
        const fd = new FormData();
        for (let j = 0; j < batch.length; j++) {
          fd.append("files", batch[j]);
        }
        const r = await fetch(`${API}/dataset/bulk-add`, {
          method: "POST", body: fd,
        });
        const data = await r.json();
        if (!r.ok) throw new Error(data.detail || "Folder upload failed");
        
        totalAdded += (data.added || 0);
        finalTotalSamples = data.total_samples || finalTotalSamples;
        
        // Show partial toast
        showToast(`Uploading... ${Math.min(i + BATCH_SIZE, filesArray.length)}/${filesArray.length}`, "info");
      }

      showToast(`Finished! Added ${totalAdded} images. Total: ${finalTotalSamples}`, "success");
      setSamples(prev => [...prev, ...newSamples]);
      onUpdate();
    } catch (err) {
      showToast(err.message, "error");
    }
    setUploading(false);
    e.target.value = "";
  };

  const handleClear = async () => {
    if (!confirm("Clear all dataset & PCA model?")) return;
    await fetch(`${API}/dataset/clear`, { method: "DELETE" });
    setSamples([]);
    showToast("Dataset cleared.", "info");
    onUpdate();
  };

  return (
    <div>
      <p className="panel-title">Dataset Management</p>
      <div className="grid-2">
        {/* ── Left: upload form ── */}
        <div className="card flex-col">
          <div>
            <label>Face Label / Person Name</label>
            <input
              className="input"
              placeholder="e.g. Alice, Person_01 …"
              value={label}
              onChange={e => setLabel(e.target.value)}
              onKeyDown={e => e.key === "Enter" && handleUpload()}
            />
          </div>

          <div
            className={`upload-zone ${drag ? "drag-over" : ""}`}
            onDragOver={e => { e.preventDefault(); setDrag(true); }}
            onDragLeave={() => setDrag(false)}
            onDrop={e => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); }}
          >
            <input
              ref={inputRef}
              type="file" accept="image/*"
              onChange={e => handleFile(e.target.files[0])}
            />
            {preview ? (
              <img src={preview} alt="preview" className="img-preview" style={{margin:"0 auto"}} />
            ) : (
              <>
                <div className="upload-icon">🖼</div>
                <div className="upload-text">Drop image or click to browse</div>
                <div className="upload-sub">PNG · JPG · WEBP</div>
              </>
            )}
          </div>

          <div className="flex-row">
            <button className="btn btn-primary" onClick={handleUpload} disabled={uploading || !file || !label.trim()}>
              {uploading ? "Uploading…" : "Add to Dataset"}
            </button>
            <button className="btn btn-secondary" onClick={handleTrain} disabled={training}>
              {training ? "Training…" : "Train PCA"}
            </button>
          </div>

          <div style={{marginTop:"8px", paddingBottom: "16px", borderBottom: "1px solid var(--border)"}}>
            <button className="btn btn-danger" onClick={handleClear}>Clear All</button>
          </div>

          <div>
            <label>Bulk Training (Folder)</label>
            <p className="text-sm text-grey mb-3">Upload an entire folder. The first 4 characters of each image's filename will be used as the label automatically.</p>
            <div className="upload-zone folder-zone" style={{padding: "24px"}}>
              <input
                type="file"
                webkitdirectory="true"
                directory="true"
                multiple
                onChange={handleFolderUpload}
                disabled={uploading}
              />
              <div className="upload-icon">📁</div>
              <div className="upload-text">Upload Dataset Folder</div>
            </div>
          </div>

          <div className="card" style={{background:"var(--surface2)"}}>
            <p className="text-mono text-sm text-grey" style={{lineHeight:"1.8"}}>
              <strong style={{color:"var(--white)"}}>How it works (Erwin et al. 2019)</strong><br/>
              Add ≥2 labelled face images → Train PCA.<br/>
              <span style={{color:"var(--red)"}}>Eq.1</span> Compute mean face Ψ<br/>
              <span style={{color:"var(--red)"}}>Eq.3</span> Subtract mean: Φi = Γi − Ψ<br/>
              <span style={{color:"var(--red)"}}>Eq.2</span> Covariance C = AᵀA<br/>
              <span style={{color:"var(--red)"}}>Eq.4</span> Eigendecomposition → eigenfaces
            </p>
          </div>
        </div>

        {/* ── Right: sample gallery ── */}
        <div className="card">
          <p className="panel-title" style={{marginBottom:"16px"}}>Added This Session</p>
          {samples.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">👤</div>
              <p>No images added yet.<br/>Add at least 2 labelled faces to train the model.</p>
            </div>
          ) : (
            <div style={{display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(100px, 1fr))", gap:"12px"}}>
              {samples.map((s, i) => (
                <div key={i} style={{textAlign:"center"}}>
                  <img src={s.preview} alt={s.label} style={{
                    width:"100%", aspectRatio:"1", objectFit:"cover",
                    borderRadius:"6px", border:"1px solid var(--border)"
                  }} />
                  <span className="tag" style={{marginTop:"6px", display:"block", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap"}}>
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {toast && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}