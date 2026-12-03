import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { history } from '../storage.js';
import { ErrorBox, Loading } from '../ui.jsx';

export default function HistoryPage() {
  const [items, setItems] = useState(null);
  const [failed, setFailed] = useState(0);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setItems(null);
    Promise.allSettled(history.list().map((id) => api.session(id))).then((results) => {
      setItems(results.filter((r) => r.status === 'fulfilled').map((r) => r.value));
      setFailed(results.filter((r) => r.status === 'rejected' && r.reason.status !== 404).length);
    });
  }, [attempt]);

  if (!items) return <Loading />;
  return (
    <section className="card">
      <h1>My interviews</h1>
      <p className="muted">Interviews created in this browser. There is no sign-in.</p>
      {failed > 0 && <ErrorBox message={`${failed} interview(s) could not be loaded.`} onRetry={() => setAttempt(attempt + 1)} />}
      {!items.length && !failed && <p>No interviews yet. <Link to="/">Start your first one.</Link></p>}
      <ul className="history">
        {items.map((s) => (
          <li key={s.id}>
            <Link to={s.status === 'evaluated' ? `/session/${s.id}/report` : `/session/${s.id}`}>
              {s.topics.join(', ')} · {s.difficulty}
            </Link>
            <span className="muted">
              {new Date(s.createdAt).toLocaleString()} · {s.status.replaceAll('_', ' ')}
              {s.report?.overallScore != null && ` · ${s.report.overallScore}/100`}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
