import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom';
import Chat from './pages/Chat';
import Dashboard from './pages/Dashboard';
import './App.css';

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-shell">
        <header className="topbar">
          <NavLink to="/" className="brand" aria-label="Raga home">
            <span className="brand-mark" aria-hidden="true">r</span>
            <span><strong>raga</strong><small>POLICY INTELLIGENCE</small></span>
          </NavLink>
          <nav className="app-nav" aria-label="Main navigation">
            <NavLink to="/" end>Workspace</NavLink>
            <NavLink to="/metrics">System status</NavLink>
          </nav>
          <div className="privacy-note"><span className="status-dot" /> Local-first workspace</div>
        </header>
        <main className="app-content">
          <Routes>
            <Route path="/" element={<Chat />} />
            <Route path="/metrics" element={<Dashboard />} />
            <Route path="*" element={<Chat />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
