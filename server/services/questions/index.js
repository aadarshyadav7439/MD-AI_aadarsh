// Integration boundary for questions. The rest of the app only knows this one function:
//   getQuestions(request) -> { source, questions: [{ text, topic, category, difficulty, keyPoints }] }
// A real MargdarshakAI API would be added here as another provider, with no other changes.
import { QUESTION_BANK } from './bank.js';
import { AppError } from '../../errors.js';

function shuffle(list, random) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// Takes one question per topic in turn. Other difficulty levels only fill places left over.
export function fromMockBank({ topics, difficulty, count }, random = Math.random) {
  const picked = [];
  for (const wanted of [(d) => d === difficulty, (d) => d !== difficulty]) {
    const queues = topics.map((topic) =>
      shuffle(QUESTION_BANK.filter((q) => q.topic === topic && wanted(q.difficulty)), random));
    while (picked.length < count && queues.some((q) => q.length)) {
      for (const queue of queues) {
        if (picked.length < count && queue.length) picked.push(queue.shift());
      }
    }
  }
  return picked;
}

// Questions the candidate copied from MargdarshakAI's "Generate Questions" screen.
export function fromImport({ importedQuestions, importedCategory, difficulty, count }) {
  return importedQuestions.slice(0, count).map((text) => ({
    text, topic: importedCategory, category: importedCategory, difficulty, keyPoints: [],
  }));
}

export function getQuestions(request) {
  const imported = request.importedQuestions.length > 0;
  const questions = imported ? fromImport(request) : fromMockBank(request);
  if (!questions.length) throw new AppError(422, 'NO_QUESTIONS', 'No questions match this selection.');
  return { source: imported ? 'imported' : 'mock-bank', questions };
}