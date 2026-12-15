import 'dotenv/config';
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/database.js';

const port = Number(process.env.PORT || 5000);
const jwtSecret = process.env.JWT_SECRET || '';
const jwtExpiresIn = process.env.JWT_EXPIRES_IN || '1h';

const knownJwtPlaceholders = new Set([
  'replace-me-with-a-cryptographically-random-64-character-hex-secret',
  'replace-with-at-least-32-random-bytes',
  'your-secret-key',
  'change-me',
  'changeme',
  'secret',
]);

function hasStrongJwtSecret(secret) {
  const normalized = secret.trim().toLowerCase();
  if (knownJwtPlaceholders.has(normalized) || !/^[a-f0-9]{64}$/i.test(secret)) return false;

  const frequencies = new Map();
  for (const character of normalized) {
    frequencies.set(character, (frequencies.get(character) || 0) + 1);
  }

  const entropy = [...frequencies.values()].reduce((sum, count) => {
    const probability = count / normalized.length;
    return sum - probability * Math.log2(probability);
  }, 0);

  return frequencies.size >= 12 && entropy >= 3.5;
}

function isValidJwtExpiration(value) {
  const match = value.match(/^([1-9]\d*)(s|m|h|d)$/i);
  if (!match) return false;

  const amount = Number(match[1]);
  const secondsPerUnit = { s: 1, m: 60, h: 3600, d: 86400 }[match[2].toLowerCase()];
  const durationSeconds = amount * secondsPerUnit;

  return Number.isSafeInteger(amount) && durationSeconds <= 30 * 24 * 60 * 60;
}

if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI is missing. Copy the root .env.example to server/.env.');
  process.exit(1);
}

if (!hasStrongJwtSecret(jwtSecret)) {
  console.error('JWT_SECRET must be 64 hexadecimal characters generated from 32 cryptographically random bytes.');
  process.exit(1);
}

if (!isValidJwtExpiration(jwtExpiresIn)) {
  console.error('JWT_EXPIRES_IN must be a positive integer duration with s, m, h, or d units, no greater than 30d.');
  process.exit(1);
}

const server = app.listen(port, '127.0.0.1', () => {
  console.info(`FinTrack API listening at http://127.0.0.1:${port}`);
});

void connectDatabase().catch((error) => {
  console.error('MongoDB connection could not be initialized:', error.message);
});

async function shutDown(signal) {
  console.info(`${signal} received. Shutting down FinTrack API.`);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutDown('SIGINT'));
process.on('SIGTERM', () => void shutDown('SIGTERM'));
