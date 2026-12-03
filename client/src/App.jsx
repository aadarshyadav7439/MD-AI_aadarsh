import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes } from 'react-router-dom';
import { api } from './api.js';
import SetupPage from './pages/SetupPage.jsx';
import SessionPage from './pages/SessionPage.jsx';
import ReportPage from './pages/ReportPage.jsx';
import HistoryPage from './pages/HistoryPage.jsx';
import { ErrorBox, Loading } from './ui.jsx';

export default function App() {
  const [meta, setMeta] = useState(null);
  const [error, setError] = useState('');
  const [online, setOnline] = useState(navigator.onLine);

  const loadMeta = () => {
    setError('');
    api.meta().then(setMeta).catch((e) => setError(e.message));
  };
  useEffect(loadMeta, []);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <header>
        <Link to="/" className="brand">Voice Mock Interview</Link>
        <nav aria-label="Main">
          <NavLink to="/" end>New</NavLink>
          <NavLink to="/history">My interviews</NavLink>
        </nav>
      </header>
      {!online && <div className="banner" role="alert">You are offline. Saved answers are safe; reconnect to continue.</div>}
      {meta?.mockAi && <div className="banner" role="note">Test mode: transcripts and scores are fake.</div>}
      <main id="main">
        {error && <ErrorBox message={error} onRetry={loadMeta} />}
        {!meta && !error && <Loading>Loading… (a sleeping free server can take a minute)</Loading>}
        {meta && (
          <Routes>
            <Route path="/" element={<SetupPage meta={meta} />} />
            <Route path="/session/:id" element={<SessionPage />} />
            <Route path="/session/:id/report" element={<ReportPage meta={meta} />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="*" element={<p>Page not found. <Link to="/">Go home</Link></p>} />
          </Routes>
        )}
      </main>
    </>
  );
}
