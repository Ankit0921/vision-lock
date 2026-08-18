import { existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const envFile = new URL('../.env', import.meta.url);
if (existsSync(envFile)) process.loadEnvFile(envFile.pathname);

const isProd = process.env.NODE_ENV === 'production';

function required(name) {
  const value = process.env[name];
  if (value) return value;
  if (isProd) throw new Error(`Missing required env var ${name}`);
  return null;
}

const jwtSecret = required('JWT_SECRET') || randomBytes(48).toString('base64url');
if (!process.env.JWT_SECRET && !isProd) {
  console.warn('[config] JWT_SECRET not set, using an ephemeral dev secret (sessions die on restart)');
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 4100),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/ai_vision',
  jwtSecret,
  jwtTtlMinutes: Number(process.env.JWT_TTL_MINUTES || 30),
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  // cosine similarity in [-1,1]; a live face must reach this to be "Recognized"
  faceMatchThreshold: Number(process.env.FACE_MATCH_THRESHOLD || 0.85),
  faceDescriptorLength: 128,
};
