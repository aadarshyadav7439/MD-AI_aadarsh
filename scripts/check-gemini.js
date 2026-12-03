// Quick check that your real key and model names work: npm run check:ai
import { loadConfig } from '../server/config.js';
import { createGeminiClient } from '../server/services/gemini.js';
import { createEvaluator } from '../server/services/evaluation.js';

const config = loadConfig();
for (const model of [config.gemini.model, config.gemini.fallbackModel]) {
  const client = createGeminiClient({ ...config.gemini, model, fallbackModel: '' });
  try {
    const { evaluations } = await createEvaluator(client)({
      role: 'Intern', context: '', difficulty: 'Easy',
      questions: [{
        position: 0, text: 'What is middleware in Express?', topic: 'Node.js', keyPoints: [],
        answer: { status: 'answered', transcript: 'Middleware is a function that receives request, response and next, and runs in order before the route handler.' },
      }],
    });
    console.log(`OK   ${model}: ${evaluations[0].status}, score ${evaluations[0].score}`);
  } catch (error) {
    console.log(`FAIL ${model}: ${error.message}`);
    process.exitCode = 1;
  }
}
