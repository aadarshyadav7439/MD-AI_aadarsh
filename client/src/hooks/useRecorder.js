import { useCallback, useEffect, useRef, useState } from 'react';

export const MAX_SECONDS = 150;
const TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

function describe(error) {
  switch (error?.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Microphone permission was denied. Click the lock icon next to the address bar, allow the microphone, then try again. You can also type your answer.';
    case 'NotFoundError':
      return 'No microphone was found. Connect one and try again, or type your answer.';
    case 'NotReadableError':
      return 'The microphone is being used by another app or is unavailable. Close that app and try again, or type your answer.';
    default:
      return 'Recording could not start. Try again, or type your answer.';
  }
}

// Wraps MediaRecorder. `onRecorded(blob, warning)` is called once when a recording finishes.
export function useRecorder(onRecorded) {
  const [state, setState] = useState('idle'); // idle | requesting | recording
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState('');
  const ref = useRef({ recorder: null, stream: null, timer: null, discard: false, busy: false });
  const callback = useRef(onRecorded);
  callback.current = onRecorded;

  const release = useCallback(() => {
    clearInterval(ref.current.timer);
    ref.current.stream?.getTracks().forEach((track) => track.stop());
    ref.current.stream = null;
    ref.current.busy = false;
  }, []);

  const stop = useCallback(() => {
    if (ref.current.recorder?.state === 'recording') ref.current.recorder.stop();
  }, []);

  const start = useCallback(async () => {
    if (ref.current.busy) return;
    ref.current.busy = true;
    ref.current.discard = false;
    setError('');
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      ref.current.busy = false;
      setError('This browser cannot record audio. Use a recent Chrome, Edge, Firefox or Safari over HTTPS, or type your answer.');
      return;
    }
    setState('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      ref.current.stream = stream;
      if (ref.current.discard) { release(); setState('idle'); return; }

      const mimeType = TYPES.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      let warning = '';
      recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
      recorder.onstop = () => {
        const discarded = ref.current.discard;
        release();
        setState('idle');
        if (!discarded) callback.current(new Blob(chunks, { type: recorder.mimeType || mimeType }), warning);
      };
      // Microphone unplugged mid-answer: keep what was captured and tell the candidate.
      stream.getAudioTracks()[0].onended = () => {
        warning = 'The microphone disconnected during recording. Check that the transcript is complete.';
        stop();
      };
      ref.current.recorder = recorder;
      recorder.start(1000);
      setSeconds(0);
      setState('recording');
      const startedAt = Date.now();
      ref.current.timer = setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setSeconds(elapsed);
        if (elapsed >= MAX_SECONDS) stop();
      }, 500);
    } catch (cause) {
      release();
      setState('idle');
      setError(describe(cause));
    }
  }, [release, stop]);

  // Stop without producing a result (skip, end interview, leaving the page).
  const cancel = useCallback(() => {
    ref.current.discard = true;
    stop();
  }, [stop]);

  useEffect(() => () => { cancel(); release(); }, [cancel, release]);
  return { start, stop, cancel, state, seconds, error };
}
