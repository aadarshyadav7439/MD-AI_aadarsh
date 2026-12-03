import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { ErrorBox, Loading } from '../ui.jsx';

const LABELS = { scored: 'Scored', not_evaluable: 'Could not be evaluated', skipped: 'Skipped', unanswered: 'Not answered' };

export default function ReportPage({ meta }) {
  const { id } = useParams();
  const [session, setSession] = useState(null);
  const [error, setError] = useState('');
  const [working, setWorking] = useState(false);
  const running = useRef(false);

  const generate = useCallback(async () => {
    if (running.current) return;
    running.current = true;
    setWorking(true);
    setError('');
    try {
      setSession(await api.evaluate(id));
    } catch (e) {
      if (e.code !== 'EVALUATION_RUNNING') setError(e.message);
      await api.session(id).then(setSession).catch(() => {});
    }
    running.current = false;
    setWorking(false);
  }, [id]);

  useEffect(() => {
    api.session(id).then((data) => {
      setSession(data);
      if (data.status === 'completed') generate();
    }).catch((e) => setError(e.message));
  }, [id, generate]);

  // If another tab or an earlier page load started the evaluation, wait for it.
  const waiting = session?.status === 'evaluating' && !working;
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => api.session(id).then(setSession).catch(() => {}), 4000);
    return () => clearInterval(timer);
  }, [waiting, id]);

  if (!session) return error ? <ErrorBox message={error} onRetry={() => window.location.reload()} /> : <Loading />;
  if (['created', 'in_progress'].includes(session.status)) return <Navigate to={`/session/${id}`} replace />;

  if (session.status !== 'evaluated') {
    return (
      <section className="card">
        <h1>Your report</h1>
        {working || session.status === 'evaluating'
          ? <Loading>Evaluating your answers. This can take a minute…</Loading>
          : <ErrorBox message={error || 'The report was not created. Your answers are saved.'} onRetry={generate} retryLabel="Retry evaluation" />}
        {waiting && <button type="button" onClick={generate}>Taking too long? Check again</button>}
      </section>
    );
  }

  const { report } = session;
  return (
    <>
      <section className="card">
        <h1>Interview report</h1>
        <p className="muted">{session.topics.join(', ')} · {session.difficulty}{session.role && ` · ${session.role}`} · {new Date(session.createdAt).toLocaleString()}</p>
        <p className="score">{report.overallScore ?? '—'}<span>{report.overallScore === null ? 'No reliable score' : '/ 100'}</span></p>
        <p>Based on {report.scoredCount} of {report.totalQuestions} questions. Skipped, unanswered and unclear answers are not included in the score.</p>
        <p>{report.summary}</p>
        {report.strengths.length > 0 && <><h2>Strengths</h2><ul>{report.strengths.map((s) => <li key={s}>{s}</li>)}</ul></>}
        {report.improvements.length > 0 && <><h2>Improvement areas</h2><ul>{report.improvements.map((s) => <li key={s}>{s}</li>)}</ul></>}
        <details>
          <summary>How answers are scored</summary>
          <ul>{meta.criteria.map((c) => <li key={c.key}><strong>{c.label}</strong> ({Math.round(c.weight * 100)}%): {c.description}</li>)}</ul>
          <p>An AI rates each criterion from 0 to 5; the server calculates the totals. Answers under {meta.minWords} words are not scored. AI feedback can be wrong, so treat it as practice guidance.</p>
        </details>
        <div className="actions no-print">
          <button type="button" onClick={() => window.print()}>Print / save PDF</button>
          <Link to="/" className="button primary">New interview</Link>
        </div>
      </section>

      {session.questions.map((q) => (
        <article key={q.position} className="card">
          <div className="row">
            <span className="muted">Question {q.position + 1} · {q.topic} · {LABELS[q.evaluation.status]}</span>
            {q.evaluation.score !== null && <strong>{q.evaluation.score}/100</strong>}
          </div>
          <h2>{q.text}</h2>
          <h3>Your answer</h3>
          <p className="transcript">{q.answer?.transcript || '—'}</p>
          {q.answer && q.answer.source !== 'voice' && <p className="muted">{q.answer.source === 'typed' ? 'Typed answer' : 'Transcript edited before submitting'}</p>}
          {q.evaluation.criteria && (
            <ul className="criteria">
              {meta.criteria.map((c) => <li key={c.key}>{c.label}<strong>{q.evaluation.criteria[c.key]}/5</strong></li>)}
            </ul>
          )}
          <p>{q.evaluation.feedback}</p>
          {q.evaluation.evidence && <p className="muted">From your answer: “{q.evaluation.evidence}”</p>}
          {q.evaluation.improvement && <p><strong>Try next:</strong> {q.evaluation.improvement}</p>}
        </article>
      ))}
    </>
  );
}
