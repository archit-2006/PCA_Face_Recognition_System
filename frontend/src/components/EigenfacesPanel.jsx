import { useState, useEffect } from "react";

const API = "http://localhost:8000";

export default function EigenfacesPanel() {
  const [eigenfaces, setEigenfaces]   = useState([]);
  const [meanFace, setMeanFace]       = useState(null);
  const [loading, setLoading]         = useState(false);
  const [error, setError]             = useState(null);
  const [topK, setTopK]               = useState(6);

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const [efRes, mfRes] = await Promise.all([
        fetch(`${API}/eigenfaces?top_k=${topK}`),
        fetch(`${API}/mean-face`),
      ]);
      if (!efRes.ok) { const d = await efRes.json(); throw new Error(d.detail); }
      const efData = await efRes.json();
      setEigenfaces(efData.eigenfaces);
      if (mfRes.ok) {
        const mfData = await mfRes.json();
        setMeanFace(mfData.image_b64);
      }
    } catch (e) {
      setError(e.message);
    }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <p className="panel-title">Eigenface Visualisation</p>

      <div style={{display:"flex", alignItems:"center", gap:"16px", marginBottom:"24px", flexWrap:"wrap"}}>
        <div style={{display:"flex", alignItems:"center", gap:"10px"}}>
          <label style={{margin:0}}>Top-K eigenfaces:</label>
          {[4,6,8,12].map(k => (
            <button
              key={k}
              className={`btn ${topK === k ? "btn-primary" : "btn-secondary"}`}
              style={{padding:"6px 14px", fontSize:"12px"}}
              onClick={() => setTopK(k)}
            >
              {k}
            </button>
          ))}
        </div>
        <button className="btn btn-secondary" onClick={load} disabled={loading}>
          {loading ? "Loading…" : "↻ Reload"}
        </button>
      </div>

      {error && (
        <div className="card" style={{borderColor:"rgba(232,41,28,0.4)", background:"var(--red-dim)", marginBottom:"24px"}}>
          <p className="text-mono text-sm" style={{color:"var(--red)"}}>⚠ {error} — train the model first.</p>
        </div>
      )}

      {!error && (
        <>
          {/* Mean face */}
          {meanFace && (
            <div style={{marginBottom:"32px"}}>
              <p className="panel-title" style={{marginBottom:"16px"}}>Mean Face (Ψ · Eq.1)</p>
              <div style={{display:"flex", alignItems:"flex-start", gap:"24px", flexWrap:"wrap"}}>
                <div className="eigenface-card" style={{width:"160px"}}>
                  <div className="eigenface-idx">MEAN FACE</div>
                  <img
                    src={`data:image/png;base64,${meanFace}`}
                    alt="mean face"
                    style={{width:"100%", borderRadius:"4px", imageRendering:"pixelated"}}
                  />
                  <div className="eigenface-val">Ψ = (1/M)ΣΓi</div>
                </div>
                <div className="card" style={{flex:"1", minWidth:"220px", background:"var(--surface2)"}}>
                  <p className="text-mono text-sm" style={{lineHeight:"2"}}>
                    <span style={{color:"var(--red)"}}>Eq.1</span> The mean face Ψ is the average of all training images.<br/>
                    <span style={{color:"var(--red)"}}>Eq.3</span> Each image is mean-subtracted: Φi = Γi − Ψ<br/>
                    <span style={{color:"var(--red)"}}>Eq.2</span> Covariance matrix C = AᵀA is computed.<br/>
                    <span style={{color:"var(--red)"}}>Eq.4</span> Eigendecomposition: AᵀAXi = λiXi<br/>
                    <br/>
                    <span className="text-grey">Eigenfaces below represent the principal directions of variation in the face dataset.</span>
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Eigenfaces grid */}
          <p className="panel-title" style={{marginBottom:"16px"}}>Top-{topK} Eigenfaces (Principal Components)</p>
          {eigenfaces.length === 0 && !loading ? (
            <div className="empty-state">
              <div className="empty-icon">🔢</div>
              <p>No eigenfaces yet.<br/>Add images and train the PCA model first.</p>
            </div>
          ) : (
            <div className="eigenfaces-grid">
              {eigenfaces.map((ef) => (
                <div key={ef.index} className="eigenface-card">
                  <div className="eigenface-idx">PC — {ef.index.toString().padStart(2,"0")}</div>
                  <img
                    src={`data:image/png;base64,${ef.image_b64}`}
                    alt={`Eigenface ${ef.index}`}
                  />
                  <div className="eigenface-val">λ = {ef.eigenvalue.toLocaleString()}</div>
                </div>
              ))}
            </div>
          )}

          {/* Explained variance hint */}
          {eigenfaces.length > 0 && (
            <div className="card mt-6" style={{background:"var(--surface2)"}}>
              <p className="panel-title" style={{marginBottom:"12px"}}>Eigenvalue Magnitudes</p>
              <div style={{display:"flex", flexDirection:"column", gap:"8px"}}>
                {eigenfaces.map((ef) => {
                  const total = eigenfaces.reduce((s,e) => s + Math.abs(e.eigenvalue), 0);
                  const pct   = total > 0 ? (Math.abs(ef.eigenvalue) / total * 100).toFixed(1) : 0;
                  return (
                    <div key={ef.index} style={{display:"flex", alignItems:"center", gap:"12px"}}>
                      <span className="text-mono text-sm text-grey" style={{width:"40px"}}>PC{ef.index}</span>
                      <div style={{flex:1, height:"6px", background:"var(--border)", borderRadius:"3px", overflow:"hidden"}}>
                        <div style={{height:"100%", width:`${pct}%`, background:"var(--red)", borderRadius:"3px", transition:"width 0.6s ease"}} />
                      </div>
                      <span className="text-mono text-sm text-grey" style={{width:"42px", textAlign:"right"}}>{pct}%</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}