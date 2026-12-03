import mongoose from 'mongoose';
import { Session } from './sessionModel.js';

export async function connectDb({ mongodbUri }) {
  if (!mongodbUri) throw new Error('MONGODB_URI is not set. See .env.example.');
  await mongoose.connect(mongodbUri, { serverSelectionTimeoutMS: 10000 });
  await Session.init(); // make sure the unique index exists before accepting requests
  return { close: () => mongoose.disconnect() };
}
