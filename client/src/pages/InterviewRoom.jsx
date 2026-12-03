import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { drafts } from '../storage.js';
import { useSpeech } from '../hooks/useSpeech.js';
import { MAX_SECONDS, useRecorder } from '../hooks/useRecorder.js';
import { ErrorBox } from '../ui.jsx';

export default function InterviewRoom({ session, onChange }) {
  const navigate = useNavigate();
  const question = session.questions.find((q) => !q.answer);
  const done = session.questions.filter((q) => q.answer).length;

  async function finish() {
    onChange(await api.end(session.id));
    navigate(`/session/${session.id}/report`);
  }

  if (!question) return <AllDone onFinish={finish} />;
  // `key` gives every question a fresh component, so no state leaks between questions.
  return (
    <Question key={question.position} sessionId={session.id} question={question}
      number={question.position + 1} total={session.questions.length} done={done}
      onChange={onChange} onFinish={finish} />
  );
}

function AllDone({ onFinish }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run() {
    setBusy(true);
    setError('');
    try { await onFinish(); } catch (e) { setError(e.message); setBusy(false); }
  }
  return (
    <section className="card">
      <h1>All questions done</h1>
      <p>Your answers are saved. Create the report when you are ready.</p>
      {error && <ErrorBox message={error} />}
      <button type="button" className="primary" onClick={run} disabled={busy}>{busy ? 'Finishing…' : 'Get my report'}</button>
    </section>
  );
}

function Question({ sessionId, question, number, total, done, onChange, onFinish }) {
  const { position, text } = question;
  const speech = useSpeech();
  const saved = drafts.get(sessionId, position);
  const [transcript, setTranscript] = useState(saved?.transcript ?? '');
  const [source, setSource] = useState(saved?.source ?? 'voice');
  const [showEditor, setShowEditor] = useState(Boolean(saved?.transcript));
  const [busy, setBusy] = useState(''); // '' | 'transcribing' | 'saving' | 'skipping' | 'ending'
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [failedAudio, setFailedAudio] = useState(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const lock = useRef(false); // blocks double clicks before React re-renders
  const alive = useRef(true);

  function updateTranscript(value, nextSource) {
    setTranscript(value);
    setSource(nextSource);
    drafts.set(sessionId, position, value ? { transcript: value, source: nextSource } : null);
  }

  async function transcribe(blob, warning = '') {
    setBusy('transcribing');
    setError('');
    setNotice(warning);
    setFailedAudio(null);
    try {
      const result = await api.transcribe(sessionId, position, blob);
      if (!alive.current) return;
      if (!result.transcript) {
        setError('No speech was detected. Check your microphone and record again, or type your answer.');
      } else {
        updateTranscript(result.transcript, 'voice');
        setShowEditor(true);
        if (result.hasUnclearParts) setNotice(`${warning} Some words were unclear (marked [unclear]). Please check the transcript.`.trim());
      }
    } catch (e) {
      if (!alive.current) return;
      setFailedAudio(blob); // keep the recording so the candidate does not have to repeat the answer
      setError(e.message);
    }
    setBusy('');
  }

  const recorder = useRecorder(transcribe);
  const recording = recorder.state === 'recording';

  useEffect(() => {
    alive.current = true;
    speech.speak(text);
    return () => { alive.current = false; };
  }, [speech.speak, text]);

  async function act(name, work) {
    if (lock.current) return;
    lock.current = true;
    setBusy(name);
    setError('');
    speech.stop();
    try {
      await work();
    } catch (e) {
      if (alive.current) setError(`${e.message} Nothing was lost.`);
    }
    lock.current = false;
    if (alive.current) setBusy('');
  }

  const submit = () => act('saving', async () => {
    const updated = await api.saveAnswer(sessionId, position, { transcript: transcript.trim(), source });
    drafts.set(sessionId, position, null);
    onChange(updated);
  });
  const skip = () => act('skipping', async () => {
    recorder.cancel();
    const updated = await api.skip(sessionId, position);
    drafts.set(sessionId, position, null);
    onChange(updated);
  });
  const end = () => act('ending', async () => {
    recorder.cancel();
    await onFinish();
  });

  function record() {
    speech.stop();
    setError('');
    setNotice('');
    setFailedAudio(null);
    recorder.start();
  }

  const status = recording ? 'Listening'
    : busy || recorder.state === 'requesting' ? 'Processing'
    : speech.speaking ? 'Speaking' : 'Ready';
  const locked = Boolean(busy) || recorder.state !== 'idle';

  return (
    <section className="card">
      <div className="row">
        <span className="muted">Question {number} of {total} · {question.topic} · {question.difficulty}</span>
        <span className={`status ${status.toLowerCase()}`} role="status">{status}</span>
      </div>
      <progress value={done} max={total} aria-label="Interview progress" />
      <h1 className="question">{text}</h1>

      <div className="actions">
        <button type="button" onClick={() => speech.speak(text)} disabled={locked}>Repeat question</button>
        {recording
          ? <button type="button" className="danger" onClick={recorder.stop}>Stop ({recorder.seconds}s / {MAX_SECONDS}s)</button>
          : <button type="button" className="primary" onClick={record} disabled={locked}>
              {transcript ? 'Record again' : 'Start answer'}
            </button>}
        {!showEditor && <button type="button" onClick={() => setShowEditor(true)} disabled={locked}>Type instead</button>}
      </div>

      {busy === 'transcribing' && <p role="status">Transcribing your answer…</p>}
      {recorder.state === 'requesting' && <p role="status">Waiting for microphone permission…</p>}
      {speech.error && <p className="notice">{speech.error}</p>}
      {recorder.error && <ErrorBox message={recorder.error} />}
      {error && <ErrorBox message={error} />}
      {failedAudio && !locked && <button type="button" onClick={() => transcribe(failedAudio)}>Retry transcription</button>}
      {notice && <p className="notice" role="status">{notice}</p>}

      {showEditor && (
        <>
          <label>Transcript (you can correct recognition mistakes)
            <textarea rows={7} maxLength={6000} value={transcript} disabled={locked}
              onChange={(e) => updateTranscript(e.target.value, source === 'typed' || !transcript ? 'typed' : 'edited')} />
          </label>
          <button type="button" className="primary" onClick={submit} disabled={locked || !transcript.trim()}>
            {busy === 'saving' ? 'Saving…' : 'Submit answer'}
          </button>
        </>
      )}

      <hr />
      <div className="actions">
        <button type="button" onClick={skip} disabled={Boolean(busy)}>Skip question</button>
        {confirmEnd ? (
          <>
            <span>End now? Unsubmitted text is not scored.</span>
            <button type="button" className="danger" onClick={end} disabled={Boolean(busy)}>Yes, end interview</button>
            <button type="button" onClick={() => setConfirmEnd(false)}>Continue</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirmEnd(true)} disabled={Boolean(busy)}>End interview</button>
        )}
      </div>
    </section>
  );
}
