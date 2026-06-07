import { useState, useRef } from "react";

const API = "http://localhost:8000";

export default function RecognizePanel({ info }) {
  const [file, setFile]         = useState(null);
  const [preview, setPreview]   = useState(null);
  const [loading, setLoading]   = useState(false);
  const [result, setResult]     = useState(null);
  const [error, setError]       = useState(null);
  const [drag, setDrag]         = useState(false);
  const inputRef = useRef();

  const handleFile = (f) => {
    if (!f) return;
    setFile(f); setResult(null); setError(null);
    setPreview(URL.createObjectURL(f));
  };

  const handleRecognize = async () => {
    if (!file) return;
    setLoading(true); setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const r = await fetch(`${API}/recognize`, { method: "POST", body: fd });
      const data = await r.json();
      if (!r.ok) throw new Error(data.detail);
      setResult(data);
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  // Build bar widths for distance visualization
  const maxDist = result ? Math.max(...result.all_distances.map(d => d.distance)) : 1;

  return (
    <div>
      <p className="panel-title">Face Recognition</p>

      {!info.pca_trained && (
        <div className="card" style={{marginBottom:"24px", borderColor:"rgba(232,41,28,0.4)", background:"var(--red-dim)"}}>
          <p className="text-mono text-sm" style={{color:"var(--red)"}}>
            ⚠ PCA model not trained. Go to Dataset tab → add images → Train PCA.
          </p>
        </div>
      )}

      <div className="grid-2">
        {/* ── Query upload ── */}
        <div className="flex-col">
          <div className="card">
            <p className="panel-title" style={{marginBottom:"16px"}}>Query Image</p>
            <div
              className={`upload-zone ${drag ? "drag-over" : ""}`}
              style={{padding:"30px"}}
              onDragOver={e => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={e => { e.preventDefault(); setDrag(false); handleFile(e.dataTransfer.files[0]); }}
            >
              <input ref={inputRef} type="file" accept="image/*" onChange={e => handleFile(e.target.files[0])} />
              {preview ? (
                <img src={preview} alt="query" style={{width:"140px", height:"140px", objectFit:"cover", borderRadius:"8px", margin:"0 auto", display:"block"}} />
              ) : (
                <>
                  <div className="upload-icon">🔍</div>
                  <div className="upload-text">Upload face to recognise</div>
                  <div className="upload-sub">Drag or click</div>
                </>
              )}
            </div>
            <button
              className="btn btn-primary" style={{width:"100%", marginTop:"16px"}}
              onClick={handleRecognize}
              disabled={loading || !file || !info.pca_trained}
            >
              {loading ? "Matching…" : "Run Recognition →"}
            </button>
            {error && <p className="text-mono text-sm" style={{color:"#f87171", marginTop:"12px"}}>✗ {error}</p>}
          </div>

          {/* Reconstruction */}
          {result && (
            <div className="card">
              <p className="panel-title" style={{marginBottom:"16px"}}>PCA Reconstruction</p>
              <div className="flex-row" style={{justifyContent:"space-around"}}>
                <div style={{textAlign:"center"}}>
                  <img src={preview} alt="original" style={{width:"100px", height:"100px", objectFit:"cover", borderRadius:"6px"}} />
                  <div className="tag" style={{marginTop:"6px"}}>Original</div>
                </div>
                <div style={{color:"var(--grey)", fontSize:"24px", alignSelf:"center"}}>→</div>
                <div style={{textAlign:"center"}}>
                  <img
                    src={`data:image/png;base64,${result.reconstruction_b64}`}
                    alt="reconstruction"
                    style={{width:"100px", height:"100px", objectFit:"cover", borderRadius:"6px", imageRendering:"pixelated"}}
                  />
                  <div className="tag" style={{marginTop:"6px"}}>Reconstructed</div>
                </div>
              </div>
              <p className="text-mono text-sm text-grey" style={{marginTop:"12px", textAlign:"center"}}>
                Reconstructed using {result.n_components_used} eigenfaces
              </p>
            </div>
          )}
        </div>

        {/* ── Result ── */}
        <div className="flex-col">
          {result ? (
            <>
              <div className="result-card">
                <p className="text-mono text-sm text-grey" style={{marginBottom:"8px"}}>BEST MATCH</p>
                <p className="result-match">{result.best_match}</p>
                <p className="result-confidence">{result.confidence}% confidence</p>

                <div className="metric-row">
                  <div className="metric">
                    <div className="metric-val">{result.confidence}%</div>
                    <div className="metric-key">Confidence</div>
                  </div>
                  <div className="metric">
                    <div className="metric-val">{result.distance}</div>
                    <div className="metric-key">Euclidean Dist.</div>
                  </div>
                  <div className="metric">
                    <div className="metric-val">{result.n_components_used}</div>
                    <div className="metric-key">Eigenfaces</div>
                  </div>
                </div>
              </div>

              {/* Distance list */}
              <div className="card">
                <p className="panel-title" style={{marginBottom:"12px"}}>All Distances (Top {result.all_distances.length})</p>
                <div className="distance-list">
                  {result.all_distances.map((d, i) => (
                    <div key={i} className="distance-item">
                      <span className="dist-label" style={{width:"100px", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap"}}>
                        {i === 0 && "★ "}{d.label}
                      </span>
                      <div className="dist-bar">
                        <div
                          className="dist-fill"
                          style={{
                            width: `${(1 - d.distance / (maxDist + 1)) * 100}%`,
                            opacity: i === 0 ? 1 : 0.4
                          }}
                        />
                      </div>
                      <span className="dist-val">{d.distance.toFixed(2)}</span>
                    </div>
                  ))}
                </div>
                <p className="text-mono text-sm text-grey" style={{marginTop:"12px"}}>
                  Lower distance = better match (Min. Euclidean Distance classifier)
                </p>
              </div>
            </>
          ) : (
            <div className="card" style={{height:"100%"}}>
              <div className="empty-state" style={{paddingTop:"80px"}}>
                <div className="empty-icon" style={{ display: "flex", justifyContent: "center", marginBottom: "16px", color: "var(--cyan)", opacity: 0.7 }}>
                  <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 8V6a2 2 0 0 1 2-2h2M4 16v2a2 2 0 0 0 2 2h2M16 4h2a2 2 0 0 1 2 2v2M16 20h2a2 2 0 0 0 2-2v-2" />
                    <circle cx="12" cy="10" r="3" />
                    <path d="M7 21v-2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" />
                  </svg>
                </div>
                <p>Upload a face image and click<br/><strong style={{color:"var(--white)"}}>Run Recognition</strong><br/>to see results here.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}