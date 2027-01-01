import mongoose from 'mongoose';
import { env } from './env.ts';

let mongoConnected = false;

export async function connectDatabase(): Promise<boolean> {
  if (!env.MONGODB_URI) {
    console.log('[DB] MONGODB_URI not configured — running in built-in demo data mode.');
    mongoConnected = false;
    return false;
  }

  try {
    await mongoose.connect(env.MONGODB_URI, {
      serverSelectionTimeoutMS: 5000,
    });
    mongoConnected = true;
    console.log('[DB] Connected to MongoDB successfully.');
    return true;
  } catch (err) {
    console.warn('[DB] MongoDB connection unavailable — falling back to built-in demo data mode.');
    console.warn('[DB] Reason:', err instanceof Error ? err.message : String(err));
    mongoConnected = false;
    return false;
  }
}

export function isMongoConnected(): boolean {
  return mongoConnected && mongoose.connection.readyState === 1;
}
