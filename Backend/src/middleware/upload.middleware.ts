/**
 * Multer File Upload Middleware
 *
 * Configures memory storage so uploaded files are held in RAM buffers
 * and immediately piped to Cloudinary without touching local server storage.
 */

import multer from 'multer';
import { Request } from 'express';

// Use memory storage for direct Cloudinary streaming
const storage = multer.memoryStorage();

// Allowed file extensions and MIME types for academic coursework
const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document', // docx
  'application/msword', // doc
  'application/zip',
  'application/x-zip-compressed',
  'image/jpeg',
  'image/png',
  'image/webp',
];

const fileFilter = (
  _req: Request,
  file: Express.Multer.File,
  callback: multer.FileFilterCallback
) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    callback(null, true);
  } else {
    callback(
      new Error(
        `Invalid file type (${file.mimetype}). Only PDF, Word Documents, ZIP, and Images are allowed.`
      )
    );
  }
};

export const documentUpload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15MB max file size
  },
  fileFilter,
});

