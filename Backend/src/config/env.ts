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

const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY?.trim();
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

if (!cloudinaryCloudName) {
  throw new Error('FATAL: CLOUDINARY_CLOUD_NAME environment variable is required.');
}
if (!cloudinaryApiKey) {
  throw new Error('FATAL: CLOUDINARY_API_KEY environment variable is required.');
}
if (!cloudinaryApiSecret) {
  throw new Error('FATAL: CLOUDINARY_API_SECRET environment variable is required.');
}

const parsedMaxUploadMb = process.env.MAX_UPLOAD_MB
  ? parseInt(process.env.MAX_UPLOAD_MB, 10)
  : 20;

if (!Number.isFinite(parsedMaxUploadMb) || parsedMaxUploadMb <= 0) {
  throw new Error('FATAL: MAX_UPLOAD_MB must be a positive integer.');
}

const staffSignupCode = process.env.STAFF_SIGNUP_CODE?.trim();
const librarianSignupCode = process.env.LIBRARIAN_SIGNUP_CODE?.trim();
if (!staffSignupCode || staffSignupCode.length < 12) {
  throw new Error(
    'FATAL: STAFF_SIGNUP_CODE environment variable is missing or shorter than 12 characters.'
  );
}
if (!librarianSignupCode || librarianSignupCode.length < 12) {
  throw new Error(
    'FATAL: LIBRARIAN_SIGNUP_CODE environment variable is missing or shorter than 12 characters.'
  );
}
if (staffSignupCode === librarianSignupCode) {
  throw new Error('FATAL: LIBRARIAN_SIGNUP_CODE must differ from STAFF_SIGNUP_CODE.');
}

const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
const geminiChatModel = process.env.GEMINI_CHAT_MODEL?.trim();
const geminiEmbeddingModel = process.env.GEMINI_EMBEDDING_MODEL?.trim();
const parsedGeminiDailyRequestLimit = process.env.GEMINI_DAILY_REQUEST_LIMIT
  ? Number(process.env.GEMINI_DAILY_REQUEST_LIMIT)
  : 100;
const parsedRagSimilarityThreshold = process.env.GEMINI_RAG_SIMILARITY_THRESHOLD
  ? Number(process.env.GEMINI_RAG_SIMILARITY_THRESHOLD)
  : 0.35;

if (!geminiApiKey) {
  throw new Error('FATAL: GEMINI_API_KEY environment variable is required.');
}
if (!geminiChatModel) {
  throw new Error('FATAL: GEMINI_CHAT_MODEL environment variable is required.');
}
if (!geminiEmbeddingModel) {
  throw new Error('FATAL: GEMINI_EMBEDDING_MODEL environment variable is required.');
}
if (!Number.isInteger(parsedGeminiDailyRequestLimit) || parsedGeminiDailyRequestLimit <= 0) {
  throw new Error('FATAL: GEMINI_DAILY_REQUEST_LIMIT must be a positive integer.');
}
if (
  !Number.isFinite(parsedRagSimilarityThreshold) ||
  parsedRagSimilarityThreshold < 0 ||
  parsedRagSimilarityThreshold > 1
) {
  throw new Error('FATAL: GEMINI_RAG_SIMILARITY_THRESHOLD must be between 0 and 1.');
}

const whatsappEnabled = process.env.WHATSAPP_ENABLED?.trim().toLowerCase() === 'true';
const whatsappBookingConfirmationEnabled =
  process.env.WHATSAPP_BOOKING_CONFIRMATION_ENABLED?.trim().toLowerCase() === 'true';
const whatsappAccessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim() || '';
const whatsappPhoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() || '';
const whatsappGraphVersion = process.env.WHATSAPP_GRAPH_VERSION?.trim() || '';
const whatsappTemplateLanguage = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim() || 'en';
const whatsappDefaultCountryCode =
  process.env.WHATSAPP_DEFAULT_COUNTRY_CODE?.trim().replace(/^\+/, '') || '91';
const parsedReminderWorkerIntervalSeconds = process.env.REMINDER_WORKER_INTERVAL_SECONDS
  ? Number(process.env.REMINDER_WORKER_INTERVAL_SECONDS)
  : 60;

if (whatsappEnabled) {
  if (!whatsappAccessToken) {
    throw new Error('FATAL: WHATSAPP_ACCESS_TOKEN environment variable is required when WHATSAPP_ENABLED is true.');
  }
  if (!whatsappPhoneNumberId) {
    throw new Error('FATAL: WHATSAPP_PHONE_NUMBER_ID environment variable is required when WHATSAPP_ENABLED is true.');
  }
  if (!whatsappGraphVersion) {
    throw new Error('FATAL: WHATSAPP_GRAPH_VERSION environment variable is required when WHATSAPP_ENABLED is true.');
  }
}

if (
  !Number.isInteger(parsedReminderWorkerIntervalSeconds) ||
  parsedReminderWorkerIntervalSeconds <= 0
) {
  throw new Error('FATAL: REMINDER_WORKER_INTERVAL_SECONDS must be a positive integer.');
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
  CLOUDINARY_CLOUD_NAME: cloudinaryCloudName,
  CLOUDINARY_API_KEY: cloudinaryApiKey,
  CLOUDINARY_API_SECRET: cloudinaryApiSecret,
  MAX_UPLOAD_MB: parsedMaxUploadMb,
  STAFF_SIGNUP_CODE: staffSignupCode,
  LIBRARIAN_SIGNUP_CODE: librarianSignupCode,
  GEMINI_API_KEY: geminiApiKey,
  GEMINI_CHAT_MODEL: geminiChatModel,
  GEMINI_EMBEDDING_MODEL: geminiEmbeddingModel,
  GEMINI_DAILY_REQUEST_LIMIT: parsedGeminiDailyRequestLimit,
  GEMINI_RAG_SIMILARITY_THRESHOLD: parsedRagSimilarityThreshold,
  // PLACEHOLDER: real faculty/librarian ID formats to be confirmed with administration
  LECTURER_ID_REGEX: process.env.LECTURER_ID_REGEX || '^JCET-FAC-\\d{3}$',
  LIBRARIAN_ID_REGEX: process.env.LIBRARIAN_ID_REGEX || '^JCET-LIB-\\d{3}$',
  WHATSAPP_ENABLED: whatsappEnabled,
  WHATSAPP_BOOKING_CONFIRMATION_ENABLED: whatsappBookingConfirmationEnabled,
  WHATSAPP_ACCESS_TOKEN: whatsappAccessToken,
  WHATSAPP_PHONE_NUMBER_ID: whatsappPhoneNumberId,
  WHATSAPP_GRAPH_VERSION: whatsappGraphVersion,
  WHATSAPP_TEMPLATE_LANGUAGE: whatsappTemplateLanguage,
  WHATSAPP_DEFAULT_COUNTRY_CODE: whatsappDefaultCountryCode,
  REMINDER_WORKER_INTERVAL_SECONDS: parsedReminderWorkerIntervalSeconds,
};
