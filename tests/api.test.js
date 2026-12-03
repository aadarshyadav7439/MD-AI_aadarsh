import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDb } from '../server/db/index.js';
import { createApp } from '../server/app.js';
import { createMockAiClient } from '../server/services/mockAi.js';
import { AppError } from '../server/errors.js';

// Uses a temporary in-memory MongoDB, unless TEST_MONGODB_URI points to an existing one.
let db;
let memoryServer;
before(async () => {
  let mongodbUri = process.env.TEST_MONGODB_URI;
  if (!mongodbUri) {
    memoryServer = await MongoMemoryServer.create();
    mongodbUri = memoryServer.getUri('mock-interview-test');
  }
  db = await connectDb({ mongodbUri });
});
after(async () => {
  await db?.close();
  await memoryServer?.stop();
});

// A fresh app per test (fresh rate limits). `failures.count` makes the fake AI fail that many times.
function setup({ failures = { count: 0 } } = {}) {
  const mock = createMockAiClient();
  const ai = {
    async generateJson(input) {
      if (failures.count > 0) {
        failures.count -= 1;
        throw new AppError(502, 'AI_UNAVAILABLE', 'The AI service did not respond properly.');
      }
      return mock.generateJson(input);
    },
  };
  return request(createApp({ config: { mockAi: true }, ai }));
}

const body = (extra = {}) => ({ clientRequestId: randomUUID(), topics: ['React', 'SQL'], difficulty: 'Easy', count: 3, ...extra });
const answer = { transcript: 'Props are read only values passed by a parent while state is owned by the component.', source: 'voice' };

async function startedSession(api, extra) {
  const created = await api.post('/api/sessions').send(body(extra)).expect(201);
  await api.post(`/api/sessions/${created.body.id}/start`).expect(200);
  return created.body.id;
}

test('creates a session covering the chosen topics and hides key points', async () => {
  const res = await setup().post('/api/sessions').send(body()).expect(201);
  assert.equal(res.body.status, 'created');
  assert.equal(res.body.questions.length, 3);
  assert.deepEqual(new Set(res.body.questions.map((q) => q.topic)), new Set(['React', 'SQL']));
  assert.ok(!JSON.stringify(res.body).includes('keyPoints'));
});

test('repeating a create request does not create a second session', async () => {
  const api = setup();
  const payload = body();
  const [a, b] = await Promise.all([api.post('/api/sessions').send(payload), api.post('/api/sessions').send(payload)]);
  const c = await api.post('/api/sessions').send(payload);
  assert.equal(new Set([a.body.id, b.body.id, c.body.id]).size, 1);
});

test('accepts questions pasted from the existing product', async () => {
  const res = await setup().post('/api/sessions')
    .send(body({ topics: [], importedQuestions: ['Explain your final year project.'], importedCategory: 'Projects' })).expect(201);
  assert.equal(res.body.questionSource, 'imported');
  assert.equal(res.body.questions[0].text, 'Explain your final year project.');
});

test('rejects invalid input', async () => {
  const api = setup();
  await api.post('/api/sessions').send(body({ topics: [] })).expect(400);
  await api.post('/api/sessions').send(body({ topics: ['Cobol'] })).expect(400);
  await api.post('/api/sessions').send(body({ count: 500 })).expect(400);
  await api.get('/api/sessions/not-a-uuid').expect(400);
  await api.get(`/api/sessions/${randomUUID()}`).expect(404);
  const bad = await api.post('/api/sessions').set('Content-Type', 'application/json').send('{broken').expect(400);
  assert.ok(!bad.body.error.message.includes('JSON'));
});

test('full flow: answer, skip, end early, evaluate, persist', async () => {
  const api = setup();
  const id = await startedSession(api);
  const base = `/api/sessions/${id}/questions`;
  await api.put(`${base}/0/answer`).send(answer).expect(200);
  await api.put(`${base}/0/answer`).send(answer).expect(200); // retry is harmless
  await api.post(`${base}/1/skip`).expect(200);
  await api.post(`/api/sessions/${id}/evaluate`).expect(409); // not ended yet
  await api.post(`/api/sessions/${id}/end`).expect(200);
  await api.put(`${base}/2/answer`).send(answer).expect(409); // finished interviews are read only

  const done = await api.post(`/api/sessions/${id}/evaluate`).expect(200);
  assert.equal(done.body.status, 'evaluated');
  assert.deepEqual(done.body.questions.map((q) => q.evaluation.status), ['scored', 'skipped', 'unanswered']);
  assert.equal(done.body.report.overallScore, 60);
  assert.equal(done.body.report.scoredCount, 1);

  const reloaded = await api.get(`/api/sessions/${id}`).expect(200);
  assert.deepEqual(reloaded.body.report, done.body.report);
});

test('a very short answer is reported as not evaluable, with no invented score', async () => {
  const api = setup();
  const id = await startedSession(api);
  await api.put(`/api/sessions/${id}/questions/0/answer`).send({ transcript: 'I do not know', source: 'voice' }).expect(200);
  await api.post(`/api/sessions/${id}/end`).expect(200);
  const res = await api.post(`/api/sessions/${id}/evaluate`).expect(200);
  assert.equal(res.body.questions[0].evaluation.status, 'not_evaluable');
  assert.equal(res.body.report.overallScore, null);
});

test('failure and recovery: evaluation fails, answers survive, retry succeeds', async () => {
  const failures = { count: 0 };
  const api = setup({ failures });
  const id = await startedSession(api);
  await api.put(`/api/sessions/${id}/questions/0/answer`).send(answer).expect(200);
  await api.post(`/api/sessions/${id}/end`).expect(200);

  failures.count = 1;
  await api.post(`/api/sessions/${id}/evaluate`).expect(502);
  const afterFailure = await api.get(`/api/sessions/${id}`).expect(200);
  assert.equal(afterFailure.body.status, 'evaluation_failed');
  assert.equal(afterFailure.body.questions[0].answer.transcript, answer.transcript);

  const retried = await api.post(`/api/sessions/${id}/evaluate`).expect(200);
  assert.equal(retried.body.status, 'evaluated');
});

test('failure and recovery: transcription fails, then the same audio succeeds', async () => {
  const failures = { count: 0 };
  const api = setup({ failures });
  const id = await startedSession(api);
  const send = () => api.post(`/api/sessions/${id}/questions/0/transcribe`)
    .set('Content-Type', 'audio/webm;codecs=opus').send(Buffer.alloc(2000, 1));
  failures.count = 1;
  await send().expect(502);
  const ok = await send().expect(200);
  assert.ok(ok.body.transcript.length > 0);
});

test('rejects empty, oversized and unsupported audio', async () => {
  const api = setup();
  const id = await startedSession(api);
  const url = `/api/sessions/${id}/questions/0/transcribe`;
  await api.post(url).set('Content-Type', 'audio/webm').send(Buffer.alloc(10)).expect(400);
  await api.post(url).set('Content-Type', 'audio/xyz').send(Buffer.alloc(2000)).expect(415);
  await api.post(url).set('Content-Type', 'audio/webm').send(Buffer.alloc(9 * 1024 * 1024)).expect(413);
});

test('two evaluation requests at once grade the session only once', async () => {
  const api = setup();
  const id = await startedSession(api);
  await api.put(`/api/sessions/${id}/questions/0/answer`).send(answer).expect(200);
  await api.post(`/api/sessions/${id}/end`).expect(200);
  const results = await Promise.all([api.post(`/api/sessions/${id}/evaluate`), api.post(`/api/sessions/${id}/evaluate`)]);
  assert.ok(results.some((r) => r.status === 200));
  assert.ok(results.every((r) => [200, 409].includes(r.status)));
});
