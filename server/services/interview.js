// Business rules for an interview session.
import { randomUUID } from 'node:crypto';
import { AppError } from '../errors.js';
import { getQuestions } from './questions/index.js';

// Only the fields listed here reach the browser. keyPoints are left out: they would give away the answers.
function toDto(session) {
  return {
    id: session._id,
    status: session.status,
    role: session.role,
    context: session.context,
    difficulty: session.difficulty,
    topics: session.topics,
    questionSource: session.questionSource,
    createdAt: session.createdAt,
    startedAt: session.startedAt ?? null,
    endedAt: session.endedAt ?? null,
    report: session.report,
    questions: session.questions.map((q) => ({
      position: q.position, text: q.text, topic: q.topic, category: q.category, difficulty: q.difficulty,
      answer: q.answer ? { status: q.answer.status, transcript: q.answer.transcript, source: q.answer.source } : null,
      evaluation: q.evaluation ?? null,
    })),
  };
}

export function createInterviewService({ repository, evaluate, transcribe }) {
  async function load(id) {
    const session = await repository.findById(id);
    if (!session) throw new AppError(404, 'NOT_FOUND', 'Interview session not found.');
    return session;
  }

  const get = async (id) => toDto(await load(id));

  async function requireQuestion(id, position) {
    const session = await load(id);
    if (!session.questions.some((q) => q.position === position)) {
      throw new AppError(404, 'NOT_FOUND', 'Question not found in this interview.');
    }
    return session;
  }

  async function save(id, position, answer) {
    await requireQuestion(id, position);
    if (!(await repository.saveAnswer(id, position, answer))) {
      throw new AppError(409, 'NOT_IN_PROGRESS', 'This interview is not in progress, so the answer was not changed.');
    }
    return get(id);
  }

  return {
    get,

    async create(request) {
      const existing = await repository.findByClientRequestId(request.clientRequestId);
      if (existing) return get(existing);
      const { source, questions } = getQuestions(request);
      const id = randomUUID();
      try {
        await repository.create({
          id, clientRequestId: request.clientRequestId, role: request.role, context: request.context,
          difficulty: request.difficulty,
          topics: source === 'imported' ? [request.importedCategory] : request.topics,
          questionSource: source,
        }, questions);
      } catch (error) {
        // Two identical requests raced: the unique constraint stopped the second one.
        const winner = await repository.findByClientRequestId(request.clientRequestId);
        if (winner) return get(winner);
        throw error;
      }
      return get(id);
    },

    async start(id) {
      await load(id);
      await repository.start(id);
      return get(id);
    },

    saveAnswer: (id, position, { transcript, source }) => save(id, position, { status: 'answered', transcript, source }),
    skip: (id, position) => save(id, position, { status: 'skipped', transcript: '', source: 'voice' }),

    async transcribe(id, position, audio, mimeType) {
      const session = await requireQuestion(id, position);
      if (session.status !== 'in_progress') throw new AppError(409, 'NOT_IN_PROGRESS', 'This interview is not in progress.');
      return transcribe(audio, mimeType);
    },

    async end(id) {
      await load(id);
      await repository.end(id);
      return get(id);
    },

    async evaluate(id) {
      const session = await load(id);
      if (session.status === 'evaluated') return toDto(session);
      if (['created', 'in_progress'].includes(session.status)) {
        throw new AppError(409, 'NOT_ENDED', 'End the interview before requesting the report.');
      }
      if (!(await repository.claimEvaluation(id))) {
        throw new AppError(409, 'EVALUATION_RUNNING', 'The report is already being prepared.');
      }
      try {
        // Re-read after claiming, so we grade the final saved answers.
        const { evaluations, report } = await evaluate(await load(id));
        await repository.saveReport(id, evaluations, report);
      } catch (error) {
        await repository.failEvaluation(id);
        throw error;
      }
      return get(id);
    },
  };
}
