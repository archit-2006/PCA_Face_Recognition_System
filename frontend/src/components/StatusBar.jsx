import { useEffect } from "react";

export default function StatusBar({ info, onRefresh }) {
  useEffect(() => { onRefresh(); }, []);

  return (
    <div className="status-bar">
      <div className="stat">
        <span className="stat-value">{info.total_samples}</span>
        <span className="stat-label">Samples</span>
      </div>
      <div className="status-divider" />
      <div className="stat">
        <span className="stat-value">{info.components}</span>
        <span className="stat-label">Components</span>
      </div>
      <div className="status-divider" />
      <span className={`badge ${info.pca_trained ? "trained" : "untrained"}`}>
        {info.pca_trained ? "● Model Ready" : "○ Untrained"}
      </span>
      <button className="refresh-btn" onClick={onRefresh}>↻ Refresh</button>
    </div>
  );
}