import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGeminiClient } from '../server/services/gemini.js';
import { createEvaluator, scoreFromCriteria, CRITERIA } from '../server/services/evaluation.js';
import { createTranscriber } from '../server/services/transcription.js';

const config = { apiKey: 'test-key', model: 'main', fallbackModel: 'backup' };
const ok = (value) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(value) }] } }] }));
const call = (client) => client.generateJson({ system: 's', schema: {}, parts: [] });

test('retries a temporary failure and then uses the fallback model', async () => {
  const models = [];
  const client = createGeminiClient(config, {
    delayMs: 1,
    fetchImpl: async (url) => {
      models.push(url.match(/models\/(\w+):/)[1]);
      return models.length < 3 ? new Response('', { status: 503 }) : ok({ done: true });
    },
  });
  assert.deepEqual(await call(client), { done: true });
  assert.deepEqual(models, ['main', 'main', 'backup']);
});

test('does not retry a bad API key', async () => {
  let calls = 0;
  const client = createGeminiClient(config, { delayMs: 1, fetchImpl: async () => { calls++; return new Response('', { status: 403 }); } });
  await assert.rejects(call(client), { code: 'AI_UNAVAILABLE' });
  assert.equal(calls, 1);
});

test('reports quota errors clearly', async () => {
  const client = createGeminiClient(config, { delayMs: 1, fetchImpl: async () => new Response('', { status: 429 }) });
  await assert.rejects(call(client), { code: 'AI_QUOTA' });
});

test('silence never becomes an invented transcript', async () => {
  const transcribe = createTranscriber({ generateJson: async () => ({ speechDetected: false, transcript: 'Thank you.', hasUnclearParts: false }) });
  assert.equal((await transcribe(Buffer.from('x'), 'audio/webm')).transcript, '');
});

test('weights add up and totals are computed by the server', () => {
  assert.equal(Math.round(CRITERIA.reduce((s, c) => s + c.weight, 0) * 100), 100);
  const all = (n) => Object.fromEntries(CRITERIA.map((c) => [c.key, n]));
  assert.equal(scoreFromCriteria(all(5)), 100);
  assert.equal(scoreFromCriteria(all(0)), 0);
});

test('clamps ratings, drops made-up evidence and respects canEvaluate', async () => {
  const rated = (position, extra) => ({
    position, canEvaluate: true, relevance: 9, accuracy: 5, depth: 5, clarity: 5, communication: 5,
    feedback: 'f', improvement: 'i', evidenceQuote: 'words never spoken', ...extra,
  });
  const evaluate = createEvaluator({ generateJson: async () => ({ answers: [rated(0), rated(1, { canEvaluate: false })], summary: 's', strengths: [], improvements: [] }) });
  const long = 'one two three four five six seven eight nine ten';
  const { evaluations, report } = await evaluate({
    questions: [0, 1, 2].map((position) => ({
      position, text: 'q', topic: 't', keyPoints: [], answer: { status: 'answered', transcript: long },
    })),
  });
  assert.equal(evaluations[0].score, 100);
  assert.equal(evaluations[0].evidence, '');
  assert.equal(evaluations[1].status, 'not_evaluable');
  assert.equal(evaluations[2].status, 'not_evaluable'); // the model returned nothing for it
  assert.equal(report.scoredCount, 1);
});
