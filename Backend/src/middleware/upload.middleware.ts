import path from 'node:path';
import multer from 'multer';
import { NextFunction, Request, Response } from 'express';
import { fileTypeFromBuffer } from 'file-type';
import { ENV } from '../config/env.js';

export type AllowedExtension = 'pdf' | 'docx' | 'pptx' | 'zip';

const ALLOWED_EXTENSIONS: Record<AllowedExtension, string> = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};

export interface ValidatedFileMeta {
  ext: AllowedExtension;
  mimeType: string;
}

export interface FileCapableRequest extends Request {
  validatedFile?: ValidatedFileMeta;
}

export class FileValidationError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = 'FileValidationError';
    this.status = status;
  }
}

export function getExtensionFromName(filename: string): string {
  return path.extname(filename).replace(/^\./, '').toLowerCase();
}

/**
 * Validates an uploaded file buffer against size, declared extension, and magic bytes.
 */
export async function validateUploadedFile(
  file: Pick<Express.Multer.File, 'originalname' | 'buffer' | 'size'>,
  maxBytes: number
): Promise<ValidatedFileMeta> {
  if (!file.buffer || file.buffer.length === 0 || file.size === 0) {
    throw new FileValidationError('Uploaded file is empty.');
  }

  if (file.buffer.length > maxBytes || file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new FileValidationError(`File exceeds the maximum allowed size of ${maxMb} MB.`);
  }

  const declaredExt = getExtensionFromName(file.originalname);
  if (!(declaredExt in ALLOWED_EXTENSIONS)) {
    throw new FileValidationError(
      'Unsupported file extension. Allowed types: PDF, DOCX, PPTX, ZIP.'
    );
  }

  const expectedExt = declaredExt as AllowedExtension;
  const detected = await fileTypeFromBuffer(file.buffer);

  if (!detected || detected.ext !== expectedExt) {
    throw new FileValidationError(
      `File content does not match declared .${expectedExt} extension.`
    );
  }

  return {
    ext: expectedExt,
    mimeType: ALLOWED_EXTENSIONS[expectedExt],
  };
}

const maxUploadBytes = ENV.MAX_UPLOAD_MB * 1024 * 1024;

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: maxUploadBytes,
  },
});

export function handleSingleFileUpload(fieldName = 'file', required = true) {
  const uploadSingle = memoryUpload.single(fieldName);

  return (req: FileCapableRequest, res: Response, next: NextFunction): void => {
    uploadSingle(req, res, async (err: unknown) => {
      if (err) {
        if (err instanceof multer.MulterError) {
          const message =
            err.code === 'LIMIT_FILE_SIZE'
              ? `File exceeds the maximum allowed size of ${ENV.MAX_UPLOAD_MB} MB.`
              : err.message;
          res.status(400).json({ error: 'Validation Error', message });
          return;
        }
        const message = err instanceof Error ? err.message : 'Invalid file upload.';
        res.status(400).json({ error: 'Validation Error', message });
        return;
      }

      if (!req.file) {
        if (required) {
          res.status(400).json({
            error: 'Validation Error',
            message: 'A file upload is required.',
          });
          return;
        }
        next();
        return;
      }

      try {
        req.validatedFile = await validateUploadedFile(req.file, maxUploadBytes);
        next();
      } catch (validationErr) {
        const message =
          validationErr instanceof FileValidationError
            ? validationErr.message
            : 'Invalid uploaded file.';
        res.status(400).json({ error: 'Validation Error', message });
      }
    });
  };
}
