import mongoose from 'mongoose';

const { Schema } = mongoose;

const answerSchema = new Schema({
  status: { type: String, enum: ['answered', 'skipped'], required: true },
  transcript: { type: String, default: '' },
  source: { type: String, enum: ['voice', 'typed', 'edited'], default: 'voice' },
  updatedAt: { type: Date, required: true },
}, { _id: false });

const evaluationSchema = new Schema({
  status: { type: String, enum: ['scored', 'not_evaluable', 'skipped', 'unanswered'], required: true },
  score: { type: Number, default: null }, // 0-100, computed by the server
  criteria: { type: Schema.Types.Mixed, default: null },
  feedback: { type: String, default: '' },
  improvement: { type: String, default: '' },
  evidence: { type: String, default: '' },
}, { _id: false });

// A snapshot of the question asked, so old reports do not change if the question bank changes.
const questionSchema = new Schema({
  position: { type: Number, required: true }, // equals the array index
  text: { type: String, required: true },
  topic: { type: String, required: true },
  category: { type: String, required: true },
  difficulty: { type: String, required: true },
  keyPoints: { type: [String], default: [] },
  answer: { type: answerSchema, default: null }, // one answer per question, so no duplicates
  evaluation: { type: evaluationSchema, default: null },
}, { _id: false });

// One interview = one document. It is always read and shown as a whole, and it is small (max 10 questions).
const sessionSchema = new Schema({
  _id: { type: String }, // random UUID: hard to guess, which matters because there is no login
  clientRequestId: { type: String, required: true, unique: true }, // makes "create" safe to retry
  status: {
    type: String,
    enum: ['created', 'in_progress', 'completed', 'evaluating', 'evaluated', 'evaluation_failed'],
    default: 'created',
  },
  role: { type: String, default: '' },
  context: { type: String, default: '' },
  difficulty: { type: String, required: true },
  topics: { type: [String], required: true },
  questionSource: { type: String, required: true },
  questions: { type: [questionSchema], required: true },
  report: { type: Schema.Types.Mixed, default: null },
  startedAt: Date,
  endedAt: Date,
  evaluationStartedAt: Date,
  evaluatedAt: Date,
}, { timestamps: true, versionKey: false });

export const Session = mongoose.model('Session', sessionSchema);
