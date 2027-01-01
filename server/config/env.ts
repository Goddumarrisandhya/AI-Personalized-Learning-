import crypto from 'crypto';
import dotenv from 'dotenv';

dotenv.config();

// Ephemeral CSPRNG fallback keeps sessions cryptographically safe when JWT_SECRET is unset
const ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  APP_URL: process.env.APP_URL || 'http://localhost:3000',
  MONGODB_URI: (process.env.MONGODB_URI || '').trim(),
  GEMINI_API_KEY: (process.env.GEMINI_API_KEY || '').trim(),
  JWT_SECRET: (process.env.JWT_SECRET || '').trim() || ephemeralJwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '12h',
  ADMIN_EMAIL: (process.env.ADMIN_EMAIL || '').trim().toLowerCase(),
  ADMIN_PASSWORD: (process.env.ADMIN_PASSWORD || '').trim(),
  RESEND_API_KEY: (process.env.RESEND_API_KEY || '').trim(),
  EMAIL_FROM: (process.env.EMAIL_FROM || '').trim() || 'no-reply@sandhya-learning.edu',
};
