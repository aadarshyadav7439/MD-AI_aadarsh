import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import { createSessionRepository } from './db/sessionRepository.js';
import { createGeminiClient } from './services/gemini.js';
import { createMockAiClient } from './services/mockAi.js';
import { createTranscriber } from './services/transcription.js';
import { createEvaluator } from './services/evaluation.js';
import { createInterviewService } from './services/interview.js';
import { createApiRouter } from './routes/api.js';
import { AppError } from './errors.js';

const distDir = fileURLToPath(new URL('../dist', import.meta.url));

// Dependencies are passed in, so tests can inject a fake or failing AI client.
export function createApp({ config, ai }) {
  const aiClient = ai ?? (config.mockAi ? createMockAiClient() : createGeminiClient(config.gemini));
  const interviews = createInterviewService({
    repository: createSessionRepository(),
    transcribe: createTranscriber(aiClient),
    evaluate: createEvaluator(aiClient),
  });

  const app = express();
  app.set('trust proxy', 1); // hosting platforms put one proxy in front
  app.use(helmet());
  app.use('/api', createApiRouter({ interviews, mockAi: config.mockAi }));

  if (existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: distDir }));
  }

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    const status = err.status || 500;
    if (status >= 500) console.error(err.message);
    // Only our own AppError messages reach the browser; everything else gets a safe generic text.
    let code = 'ERROR';
    let message = 'Something went wrong on the server. Please retry.';
    if (err instanceof AppError) ({ code, message } = err);
    else if (status === 413) message = 'That upload is too large. Record a shorter answer.';
    else if (status < 500) message = 'The request could not be understood.';
    res.status(status).json({ error: { code, message } });
  });
  return app;
}
