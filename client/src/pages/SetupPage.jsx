import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { history } from '../storage.js';
import { ErrorBox } from '../ui.jsx';

export default function SetupPage({ meta }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState('bank');
  const [topics, setTopics] = useState([]);
  const [difficulty, setDifficulty] = useState('Medium');
  const [count, setCount] = useState(5);
  const [role, setRole] = useState('');
  const [context, setContext] = useState('');
  const [pasted, setPasted] = useState('');
  const [category, setCategory] = useState(meta.importCategories[0]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // The same id is reused if the same form is retried, so a retry cannot create a second session.
  const lastRequest = useRef({ body: '', id: '' });

  const toggle = (topic) =>
    setTopics((list) => (list.includes(topic) ? list.filter((t) => t !== topic) : [...list, topic]));

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const imported = mode === 'import'
      ? pasted.split('\n').map((line) => line.replace(/^\s*(\d+[.)]|[-*•])\s*/, '').trim()).filter(Boolean)
      : [];
    if (mode === 'bank' && !topics.length) return setError('Select at least one topic.');
    if (mode === 'import' && !imported.length) return setError('Paste at least one question.');
    if (imported.length > 10) return setError('Paste at most 10 questions.');
    if (imported.some((q) => q.length < 5 || q.length > 500)) return setError('Each question must be 5 to 500 characters, one per line.');

    const body = {
      topics: mode === 'bank' ? topics : [], difficulty, role, context,
      count: mode === 'bank' ? count : imported.length,
      importedQuestions: imported, importedCategory: category,
    };
    const serialised = JSON.stringify(body);
    if (lastRequest.current.body !== serialised) lastRequest.current = { body: serialised, id: crypto.randomUUID() };

    setBusy(true);
    setError('');
    try {
      const session = await api.create({ ...body, clientRequestId: lastRequest.current.id });
      history.add(session.id);
      navigate(`/session/${session.id}`);
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card" noValidate>
      <h1>Set up your interview</h1>
      <p className="muted">Answer out loud, check the transcript, and get a scored report. Use sample data only.</p>

      <fieldset>
        <legend>Question source</legend>
        <label className="chip"><input type="radio" name="mode" checked={mode === 'bank'} onChange={() => setMode('bank')} /> Sample question bank</label>
        <label className="chip"><input type="radio" name="mode" checked={mode === 'import'} onChange={() => setMode('import')} /> Paste from MargdarshakAI</label>
      </fieldset>

      {mode === 'bank' ? (
        <>
          <fieldset>
            <legend>Topics (choose one or more)</legend>
            {meta.topics.map((topic) => (
              <label key={topic} className="chip">
                <input type="checkbox" checked={topics.includes(topic)} onChange={() => toggle(topic)} /> {topic}
              </label>
            ))}
          </fieldset>
          <label>Number of questions
            <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[2, 3, 5, 7, 10].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </>
      ) : (
        <>
          <label>Questions, one per line (up to 10)
            <textarea rows={6} value={pasted} onChange={(e) => setPasted(e.target.value)}
              placeholder="Copy from MargdarshakAI → Generate Questions" />
          </label>
          <label>Category
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {meta.importCategories.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </>
      )}

      <label>Difficulty
        <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
          {meta.difficulties.map((d) => <option key={d}>{d}</option>)}
        </select>
      </label>
      <label>Target role (optional)
        <input value={role} maxLength={100} onChange={(e) => setRole(e.target.value)} placeholder="Full Stack Developer Intern" />
      </label>
      <label>Context (optional: company or job description summary)
        <textarea rows={3} maxLength={1000} value={context} onChange={(e) => setContext(e.target.value)} />
      </label>

      {error && <ErrorBox message={error} />}
      <button type="submit" className="primary" disabled={busy}>{busy ? 'Creating…' : 'Review summary'}</button>
    </form>
  );
}
