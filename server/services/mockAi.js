// Used only when MOCK_AI=true (tests and UI work without a key). The UI shows a warning banner.
import { CRITERIA } from './evaluation.js';

export function createMockAiClient() {
  return {
    async generateJson({ parts }) {
      if (parts.some((p) => p.inlineData)) {
        return { speechDetected: true, hasUnclearParts: false, transcript: 'This is a mock transcript used for testing the interview flow without a real speech service.' };
      }
      const { answers } = JSON.parse(parts[0].text);
      return {
        answers: answers.map((a) => ({
          position: a.position, canEvaluate: true, ...Object.fromEntries(CRITERIA.map((c) => [c.key, 3])),
          evidenceQuote: a.transcript.split(/\s+/).slice(0, 6).join(' '),
          feedback: 'MOCK feedback: not a real evaluation.', improvement: 'MOCK improvement.',
        })),
        summary: 'MOCK summary: not a real evaluation.', strengths: ['MOCK strength'], improvements: ['MOCK improvement'],
      };
    },
  };
}
