import { useCallback, useEffect, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import InterviewRoom from './InterviewRoom.jsx';
import { ErrorBox, Loading } from '../ui.jsx';

// Chooses the screen from the server's status, so refreshing always returns to the right place.
export default function SessionPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    setError('');
    api.session(id).then(setSession).catch((e) => setError(e.message));
  }, [id]);
  useEffect(load, [load]);

  if (!session) return error ? <ErrorBox message={error} onRetry={load} /> : <Loading />;
  if (session.status === 'in_progress') return <InterviewRoom session={session} onChange={setSession} />;
  if (session.status !== 'created') return <Navigate to={`/session/${id}/report`} replace />;

  async function start() {
    setBusy(true);
    setError('');
    try {
      setSession(await api.start(id));
    } catch (e) {
      setError(e.message);
    }
    setBusy(false);
  }

  return (
    <section className="card">
      <h1>Interview summary</h1>
      <dl>
        <dt>Topics</dt><dd>{session.topics.join(', ')}</dd>
        <dt>Difficulty</dt><dd>{session.difficulty}</dd>
        <dt>Questions</dt><dd>{session.questions.length}</dd>
        <dt>Source</dt><dd>{session.questionSource === 'imported' ? 'Pasted by you' : 'Sample question bank'}</dd>
        {session.role && <><dt>Role</dt><dd>{session.role}</dd></>}
        {session.context && <><dt>Context</dt><dd>{session.context}</dd></>}
      </dl>
      <p className="muted">
        The interviewer reads each question aloud. Press "Start answer", speak, then "Stop". You can correct the
        transcript before submitting. Your audio is sent to Google Gemini for transcription and is not stored by this app.
      </p>
      {error && <ErrorBox message={error} />}
      <div className="actions">
        <button type="button" className="primary" onClick={start} disabled={busy}>{busy ? 'Starting…' : 'Start interview'}</button>
        <button type="button" onClick={() => navigate('/')}>Change setup</button>
      </div>
    </section>
  );
}
