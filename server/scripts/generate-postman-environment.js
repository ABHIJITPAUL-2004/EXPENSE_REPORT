import dotenv from 'dotenv';
import jwt from 'jsonwebtoken';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { writeFile } from 'node:fs/promises';

const serverRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const projectRoot = path.resolve(serverRoot, '..');
dotenv.config({ path: path.join(serverRoot, '.env'), quiet: true });

if (!process.env.JWT_SECRET || Buffer.byteLength(process.env.JWT_SECRET, 'utf8') < 32) {
  throw new Error('Set a JWT_SECRET of at least 32 random bytes in server/.env first.');
}

const expiredToken = jwt.sign({}, process.env.JWT_SECRET, {
  algorithm: 'HS256',
  subject: randomBytes(12).toString('hex'),
  issuer: 'fintrack-api',
  audience: 'fintrack-client',
  expiresIn: '-1s',
});

const environment = {
  id: '3050dd97-dae1-4dd2-9b09-0aa768e87d13',
  name: 'FinTrack Local',
  values: [
    { key: 'baseUrl', value: 'http://127.0.0.1:5000/api', type: 'default', enabled: true },
    { key: 'expiredToken', value: expiredToken, type: 'secret', enabled: true },
  ],
  _postman_variable_scope: 'environment',
};

const outputPath = path.join(projectRoot, 'postman', 'FinTrack Local.postman_environment.json');
await writeFile(outputPath, `${JSON.stringify(environment, null, 2)}\n`, { encoding: 'utf8' });
console.info('Created the local Postman environment with a signed, expired test token. JWT_SECRET was not written.');
