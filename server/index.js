import { loadConfig } from './config.js';
import { connectDb } from './db/index.js';
import { createApp } from './app.js';

const config = loadConfig();
const db = await connectDb(config);
if (config.mockAi) console.warn('MOCK_AI is on: transcription and scoring are FAKE.');
else if (!config.gemini.apiKey) console.warn('GEMINI_API_KEY is not set: transcription and evaluation will fail.');

const server = createApp({ config }).listen(config.port, () => {
  console.log(`Server listening on http://localhost:${config.port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.once(signal, () => server.close(async () => { await db.close(); process.exit(0); }));
}
