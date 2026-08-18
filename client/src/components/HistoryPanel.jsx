import { useEffect, useState } from 'react';
import { api } from '../services/api.js';

export function HistoryPanel() {
  const [rows, setRows] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api.listDetections()
      .then(({ detections }) => setRows(detections))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const clear = async () => {
    await api.clearDetections().catch((err) => setError(err.message));
    load();
  };

  return (
    <section className="card">
      <div className="row spread">
        <h2>Object recognition history</h2>
        <button className="btn ghost small" type="button" onClick={clear} disabled={!rows.length}>Clear</button>
      </div>
      <p className="sub">Labels and confidence only. No frames, no images, nothing to leak.</p>
      {error && <p className="danger">{error}</p>}
      {loading ? <span className="spinner" /> : rows.length === 0 ? (
        <p className="empty">Nothing saved yet. Turn on history in the vision tab.</p>
      ) : (
        <table className="table">
          <thead><tr><th>Object</th><th>Confidence</th><th>When</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.objectName}</td>
                <td>{Math.round(row.confidence * 100)}%</td>
                <td>{new Date(row.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
