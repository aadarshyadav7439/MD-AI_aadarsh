// Small REST client for Gemini with timeout, retry with backoff and a fallback model.
import { AppError } from '../errors.js';

const BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const RETRYABLE = new Set([408, 429, 500, 502, 503, 504]);

export function createGeminiClient({ apiKey, model, fallbackModel }, { fetchImpl = fetch, delayMs = 1000 } = {}) {
  async function callOnce(modelName, body, timeoutMs) {
    const response = await fetchImpl(`${BASE}/${modelName}:generateContent`, {
      method: 'POST',
      // Key goes in a header, never in the URL, so it cannot end up in URL logs.
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!response.ok) {
      const detail = (await response.json().catch(() => null))?.error?.message ?? '';
      const error = new Error(`Gemini ${modelName} returned HTTP ${response.status}: ${detail}`);
      error.status = response.status;
      throw error;
    }
    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.map((p) => (p.thought ? '' : p.text ?? '')).join('');
    if (!text) throw new Error('Gemini returned an empty response');
    return JSON.parse(text);
  }

  return {
    async generateJson({ parts, schema, system, timeoutMs = 45000 }) {
      if (!apiKey) throw new AppError(503, 'AI_NOT_CONFIGURED', 'The AI service is not configured on the server.');
      const body = {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
      };
      // Two tries on the main model, then one on the fallback.
      const attempts = [model, model, fallbackModel].filter(Boolean);
      let lastError;
      for (const [index, modelName] of attempts.entries()) {
        try {
          return await callOnce(modelName, body, timeoutMs);
        } catch (error) {
          lastError = error;
          console.warn(`AI attempt ${index + 1} failed: ${error.message}`);
          // A bad key or bad request will not fix itself. 404 means unknown model, so try the next one.
          if (error.status && !RETRYABLE.has(error.status) && error.status !== 404) break;
          if (index < attempts.length - 1) await new Promise((r) => setTimeout(r, delayMs * (index + 1)));
        }
      }
      if (lastError.status === 429) {
        throw new AppError(429, 'AI_QUOTA', 'The AI service is busy or the quota is used up. Please wait a minute and retry.');
      }
      throw new AppError(502, 'AI_UNAVAILABLE', 'The AI service did not respond properly. Your progress is saved; please retry.');
    },
  };
}
