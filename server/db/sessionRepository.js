// All database queries live here. Services never talk to Mongoose themselves.
// MongoDB updates to a single document are atomic, so each rule is checked inside the update filter.
import { Session } from './sessionModel.js';

const STALE_MS = 3 * 60 * 1000;

export function createSessionRepository() {
  return {
    async findByClientRequestId(clientRequestId) {
      const doc = await Session.findOne({ clientRequestId }, { _id: 1 }).lean();
      return doc?._id ?? null;
    },

    async create({ id, ...session }, questions) {
      await Session.create({
        _id: id,
        ...session,
        questions: questions.map((question, position) => ({ ...question, position })),
      });
    },

    findById: (id) => Session.findById(id).lean(),

    start: (id) => Session.updateOne(
      { _id: id, status: 'created' }, { status: 'in_progress', startedAt: new Date() }),

    // The status is part of the filter, so a late request cannot write into a finished interview.
    async saveAnswer(id, position, answer) {
      const result = await Session.updateOne(
        { _id: id, status: 'in_progress', 'questions.position': position },
        { $set: { 'questions.$.answer': { ...answer, updatedAt: new Date() } } },
        { runValidators: true },
      );
      return result.matchedCount > 0;
    },

    end: (id) => Session.updateOne(
      { _id: id, status: { $in: ['created', 'in_progress'] } }, { status: 'completed', endedAt: new Date() }),

    // Atomic "claim": only one request can move a session into 'evaluating'.
    // A claim older than 3 minutes is treated as abandoned (for example the server restarted).
    async claimEvaluation(id) {
      const result = await Session.updateOne(
        {
          _id: id,
          $or: [
            { status: { $in: ['completed', 'evaluation_failed'] } },
            { status: 'evaluating', evaluationStartedAt: { $lt: new Date(Date.now() - STALE_MS) } },
          ],
        },
        { status: 'evaluating', evaluationStartedAt: new Date() },
      );
      return result.modifiedCount > 0;
    },

    // Scores and report are written in one update: either all are saved or none.
    async saveReport(id, evaluations, report) {
      const changes = { status: 'evaluated', report, evaluatedAt: new Date() };
      for (const { position, ...evaluation } of evaluations) {
        changes[`questions.${position}.evaluation`] = evaluation;
      }
      await Session.updateOne({ _id: id }, { $set: changes }, { runValidators: true });
    },

    failEvaluation: (id) => Session.updateOne(
      { _id: id, status: 'evaluating' }, { status: 'evaluation_failed' }),
  };
}
