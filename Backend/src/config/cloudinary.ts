/**
 * Cloudinary Cloud Storage Configuration & Upload Helper
 *
 * Provides scalable, CDN-accelerated document & media uploads:
 * - Direct memory streaming: Avoids storing large PDFs on the server disk.
 * - Handles lecture notes, assignment submissions, IA papers, and profile avatars.
 */

import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import dotenv from 'dotenv';

dotenv.config();

// Configure Cloudinary with environment variables
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || '',
  api_key: process.env.CLOUDINARY_API_KEY || '',
  api_secret: process.env.CLOUDINARY_API_SECRET || '',
  secure: true,
});

/**
 * Streams an in-memory buffer directly to Cloudinary.
 *
 * @param fileBuffer The in-memory file buffer from Multer
 * @param folder Cloudinary folder name (e.g. "jcet_assignments", "jcet_notes")
 * @param resourceType "raw" for PDFs/Docs or "image" for avatars
 * @returns Promise resolving to the Cloudinary upload response
 */
export const uploadBufferToCloudinary = (
  fileBuffer: Buffer,
  folder: string = 'jcet_bridge_docs',
  resourceType: 'auto' | 'image' | 'raw' = 'auto'
): Promise<UploadApiResponse> => {
  return new Promise((resolve, reject) => {
    // If Cloudinary credentials are not configured, simulate a successful upload for local dev
    if (!process.env.CLOUDINARY_CLOUD_NAME || process.env.CLOUDINARY_CLOUD_NAME === '') {
      console.warn('⚠️ [Cloudinary] Credentials not provided in .env. Using mock response for development.');
      return resolve({
        public_id: `mock_${Date.now()}`,
        secure_url: 'https://res.cloudinary.com/demo/image/upload/sample.pdf',
        bytes: fileBuffer.length,
        format: 'pdf',
      } as UploadApiResponse);
    }

    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
      },
      (error, result) => {
        if (error) {
          console.error('Cloudinary stream error:', error);
          return reject(error);
        }
        if (!result) {
          return reject(new Error('Cloudinary returned an empty response.'));
        }
        resolve(result);
      }
    );

    uploadStream.end(fileBuffer);
  });
};

export { cloudinary };

