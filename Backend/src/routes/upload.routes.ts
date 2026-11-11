/**
 * File Upload Route Handlers
 *
 * Streams academic resources, assignment submissions, and documents to Cloudinary.
 */

import { Router, Response } from 'express';
import { documentUpload } from '../middleware/upload.middleware.js';
import { uploadBufferToCloudinary } from '../config/cloudinary.js';
import { requireAuth, AuthenticatedRequest } from '../middleware/auth.middleware.js';

export const uploadRouter = Router();

uploadRouter.post(
  '/',
  requireAuth,
  documentUpload.single('file'),
  async (req: AuthenticatedRequest, res: Response): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Validation Error', message: 'No file was uploaded.' });
        return;
      }

      const folder = (req.body.folder as string) || 'jcet_bridge_docs';

      // Stream directly to Cloudinary
      const cloudinaryResult = await uploadBufferToCloudinary(req.file.buffer, folder);

      res.status(200).json({
        message: 'Document uploaded successfully to Cloudinary.',
        fileUrl: cloudinaryResult.secure_url,
        publicId: cloudinaryResult.public_id,
        format: cloudinaryResult.format,
        sizeBytes: cloudinaryResult.bytes,
        originalName: req.file.originalname,
      });
    } catch (error: any) {
      console.error('File upload error:', error);
      res.status(500).json({
        error: 'Upload Failed',
        message: error.message || 'Failed to upload document to cloud storage.',
      });
    }
  }
);

