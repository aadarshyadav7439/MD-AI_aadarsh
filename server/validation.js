import { z } from 'zod';
import { TOPICS } from './services/questions/bank.js';
import { AppError } from './errors.js';

export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const IMPORT_CATEGORIES = ['Resume', 'Job Description', 'Company', 'HR', 'Behavioral', 'Projects'];

export const createSessionSchema = z.object({
  clientRequestId: z.uuid(),
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length).default([]),
  difficulty: z.enum(DIFFICULTIES).default('Medium'),
  count: z.number().int().min(1).max(10).default(5),
  role: z.string().trim().max(100).default(''),
  context: z.string().trim().max(1000).default(''),
  importedQuestions: z.array(z.string().trim().min(5).max(500)).max(10).default([]),
  importedCategory: z.enum(IMPORT_CATEGORIES).default('Resume'),
}).refine((v) => v.topics.length > 0 || v.importedQuestions.length > 0, { message: 'Select at least one topic or paste questions.' });

export const answerSchema = z.object({
  transcript: z.string().trim().min(1, 'The answer is empty.').max(6000),
  source: z.enum(['voice', 'typed', 'edited']),
});

export const idSchema = z.uuid();
export const positionSchema = z.coerce.number().int().min(0).max(9);

export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new AppError(400, 'INVALID_INPUT', result.error.issues[0].message);
  return result.data;
}
