import crypto from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { ENV } from '../config/env.js';

cloudinary.config({
  cloud_name: ENV.CLOUDINARY_CLOUD_NAME,
  api_key: ENV.CLOUDINARY_API_KEY,
  api_secret: ENV.CLOUDINARY_API_SECRET,
  secure: true,
});

export type StorageKind = 'resources' | 'papers' | 'assignments' | 'submissions';

export interface UploadBufferOptions {
  folder: string;
  baseName: string;
  publicId?: string;
}

export interface UploadedFileResult {
  secureUrl: string;
  publicId: string;
  bytes: number;
}

export function buildStorageFolder(kind: StorageKind, subjectCode: string): string {
  return `jcet-bridge/${kind}/${subjectCode.trim().toUpperCase()}`;
}

/**
 * Streams an in-memory buffer to Cloudinary using resource_type: "raw".
 * Always generates a server-side public_id (or uses a caller-provided deterministic id);
 * never uses the user's filename.
 */
export function uploadBuffer(
  buffer: Buffer,
  options: UploadBufferOptions
): Promise<UploadedFileResult> {
  const safePrefix = options.baseName.replace(/[^a-zA-Z0-9_-]/g, '') || 'file';
  const publicId = options.publicId || `${safePrefix}-${crypto.randomUUID()}`;

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: options.folder,
        public_id: publicId,
        resource_type: 'raw',
        overwrite: false,
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result) {
          reject(new Error('Cloudinary returned an empty upload response.'));
          return;
        }
        resolve({
          secureUrl: result.secure_url,
          publicId: result.public_id,
          bytes: result.bytes,
        });
      }
    );

    stream.end(buffer);
  });
}

/**
 * Deletes a raw asset from Cloudinary by its public_id.
 */
export async function deleteFile(publicId: string): Promise<void> {
  if (!publicId) return;
  await cloudinary.uploader.destroy(publicId, { resource_type: 'raw' });
}
