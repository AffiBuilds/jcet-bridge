import dotenv from 'dotenv';

dotenv.config();

const jwtSecret = process.env.JWT_SECRET;
const adminJwtSecret = process.env.ADMIN_JWT_SECRET;

if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error(
    'FATAL: JWT_SECRET environment variable is missing or shorter than 32 characters. Generate one with: openssl rand -base64 32'
  );
}

if (!adminJwtSecret || adminJwtSecret.length < 32) {
  throw new Error(
    'FATAL: ADMIN_JWT_SECRET environment variable is missing or shorter than 32 characters. Generate one with: openssl rand -base64 32'
  );
}

if (jwtSecret === adminJwtSecret) {
  throw new Error(
    'FATAL: JWT_SECRET and ADMIN_JWT_SECRET must NOT be identical. Generate two distinct secrets.'
  );
}

export const ENV = {
  PORT: process.env.PORT ? parseInt(process.env.PORT, 10) : 5000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  CLIENT_URL: process.env.CLIENT_URL || 'http://localhost:3000',
  DATABASE_URL: process.env.DATABASE_URL || '',
  DIRECT_URL: process.env.DIRECT_URL || '',
  JWT_SECRET: jwtSecret,
  ADMIN_JWT_SECRET: adminJwtSecret,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
  ADMIN_JWT_EXPIRES_IN: '2h',
  OLLAMA_BASE_URL: process.env.OLLAMA_BASE_URL || 'http://localhost:11434',
  OLLAMA_MODEL: process.env.OLLAMA_MODEL || 'llama3.2:latest',
  // PLACEHOLDER: real faculty/librarian ID formats to be confirmed with administration
  LECTURER_ID_REGEX: process.env.LECTURER_ID_REGEX || '^JCET-FAC-\\d{3}$',
  LIBRARIAN_ID_REGEX: process.env.LIBRARIAN_ID_REGEX || '^JCET-LIB-\\d{3}$',
};
