import mongoose from 'mongoose';
import { env } from './env.js';

export const connectDatabase = async (uri = env.mongoUri) => {
  if (!uri) {
    throw new Error('MONGO_URI is not configured');
  }
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log('Connected to MongoDB');
  return mongoose.connection;
};

export const disconnectDatabase = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB');
  }
};
