import { useCallback, useEffect, useRef, useState } from 'react';

// Text-to-speech with the browser's built-in SpeechSynthesis (free, no key, works offline in most browsers).
export function useSpeech() {
  const supported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState('');
  const current = useRef({ id: 0, timer: null });

  const stop = useCallback(() => {
    current.current.id += 1; // ignore events from the utterance we are cancelling
    clearTimeout(current.current.timer);
    if (supported) window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  const speak = useCallback((text) => {
    stop();
    if (!supported) {
      setError('This browser cannot read questions aloud. Please read the question on screen.');
      return;
    }
    setError('');
    const id = current.current.id;
    const finish = (message) => {
      if (current.current.id !== id) return;
      clearTimeout(current.current.timer);
      setSpeaking(false);
      if (message) setError(message);
    };
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 0.95;
    utterance.onend = () => finish();
    utterance.onerror = (event) => finish(['canceled', 'interrupted'].includes(event.error)
      ? '' : 'The question could not be played. Press "Repeat question" or read it on screen.');
    setSpeaking(true);
    window.speechSynthesis.speak(utterance);
    // Some browsers never fire onend; do not leave the screen stuck on "Speaking".
    current.current.timer = setTimeout(() => finish(), 4000 + text.length * 100);
  }, [stop, supported]);

  useEffect(() => stop, [stop]);
  return { speak, stop, speaking, error };
}
