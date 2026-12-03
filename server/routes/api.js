import express from 'express';
import { rateLimit } from 'express-rate-limit';
import { answerSchema, createSessionSchema, idSchema, positionSchema, parse, DIFFICULTIES, IMPORT_CATEGORIES } from '../validation.js';
import { TOPICS } from '../services/questions/bank.js';
import { CRITERIA, MIN_WORDS } from '../services/evaluation.js';
import { AppError } from '../errors.js';

const AUDIO_TYPES = { 'audio/webm': 'audio/webm', 'audio/ogg': 'audio/ogg', 'audio/mp4': 'audio/m4a', 'audio/wav': 'audio/wav', 'audio/mpeg': 'audio/mpeg' };

export function createApiRouter({ interviews, mockAi }) {
  const router = express.Router();
  const limit = (max) => rateLimit({
    windowMs: 60_000, limit: max, standardHeaders: 'draft-8', legacyHeaders: false,
    message: { error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a minute.' } },
  });
  // Protects the AI quota: there is no login, so limit per IP.
  const aiLimit = limit(20);
  router.use(limit(200));
  router.use(express.json({ limit: '50kb' }));

  const sessionId = (req) => parse(idSchema, req.params.id);
  const position = (req) => parse(positionSchema, req.params.position);

  router.get('/health', (req, res) => res.json({ ok: true }));
  router.get('/meta', (req, res) => res.json({
    topics: TOPICS, difficulties: DIFFICULTIES, importCategories: IMPORT_CATEGORIES,
    criteria: CRITERIA, minWords: MIN_WORDS, mockAi,
  }));

  router.post('/sessions', limit(10), async (req, res) => {
    res.status(201).json(await interviews.create(parse(createSessionSchema, req.body)));
  });
  router.get('/sessions/:id', async (req, res) => res.json(await interviews.get(sessionId(req))));
  router.post('/sessions/:id/start', async (req, res) => res.json(await interviews.start(sessionId(req))));

  router.post('/sessions/:id/questions/:position/transcribe', aiLimit,
    express.raw({ type: 'audio/*', limit: '8mb' }),
    async (req, res) => {
      const mimeType = AUDIO_TYPES[(req.get('content-type') || '').split(';')[0].trim()];
      if (!mimeType) throw new AppError(415, 'UNSUPPORTED_AUDIO', 'This audio format is not supported. Please type your answer.');
      if (!Buffer.isBuffer(req.body) || req.body.length < 1000) {
        throw new AppError(400, 'EMPTY_AUDIO', 'The recording is empty. Check your microphone and record again.');
      }
      res.json(await interviews.transcribe(sessionId(req), position(req), req.body, mimeType));
    });

  router.put('/sessions/:id/questions/:position/answer', async (req, res) => {
    res.json(await interviews.saveAnswer(sessionId(req), position(req), parse(answerSchema, req.body)));
  });
  router.post('/sessions/:id/questions/:position/skip', async (req, res) => {
    res.json(await interviews.skip(sessionId(req), position(req)));
  });
  router.post('/sessions/:id/end', async (req, res) => res.json(await interviews.end(sessionId(req))));
  router.post('/sessions/:id/evaluate', aiLimit, async (req, res) => res.json(await interviews.evaluate(sessionId(req))));

  router.use((req, res) => res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Unknown API route.' } }));
  return router;
}
