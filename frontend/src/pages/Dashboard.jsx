import { useCallback, useEffect, useState } from 'react';
import apiClient from '../api/axiosConfig';
import './Dashboard.css';

export default function Dashboard() {
  const [health, setHealth] = useState('checking');
  const [checkedAt, setCheckedAt] = useState(null);
  const checkHealth = useCallback(async () => {

    try {
      await apiClient.get('/api/health', { timeout: 5000 });
      setHealth('online');
    } catch {
      setHealth('offline');
    } finally {
      setCheckedAt(new Date());
    }
  }, []);
  const refreshHealth = () => { setHealth('checking'); checkHealth(); };
  useEffect(() => { checkHealth(); }, [checkHealth]);
  return (
    <section className="status-page">
      <div className="status-heading"><div><span className="eyebrow">OPERATIONS</span><h1>System status</h1><p>Check the services that power your document workspace.</p></div>
        <button className="refresh-button" onClick={refreshHealth} disabled={health === 'checking'}>↻ <span>Refresh</span></button>
      </div>
      <div className="status-grid">
        <article className="status-card"><div className="card-icon">API</div><div className="card-title-row"><h2>Raga API</h2><span className={`health-pill ${health}`}><i />{health === 'checking' ? 'Checking' : health === 'online' ? 'Available' : 'Unavailable'}</span></div><p>Request validation and grounded answer orchestration.</p><small>Endpoint <code>/api/health</code></small></article>
        <article className="status-card"><div className="card-icon model-icon">AI</div><div className="card-title-row"><h2>Local models</h2><span className="health-pill neutral"><i />On demand</span></div><p>Embedding, reranking, and generation models load when the first question arrives.</p><small>Configured through environment variables</small></article>
        <article className="status-card"><div className="card-icon data-icon">DB</div><div className="card-title-row"><h2>Document index</h2><span className="health-pill neutral"><i />Persistent</span></div><p>Indexed chunks stay on this machine in the configured ChromaDB directory.</p><small>Run <code>python ingest.py</code> to refresh</small></article>
      </div>
      <footer className="status-footnote">{checkedAt ? `Last checked ${checkedAt.toLocaleTimeString()}` : 'Checking API availability…'} <span>Health check confirms the API is responding; model and index readiness are checked when you ask a question.</span></footer>
    </section>
  );
}
