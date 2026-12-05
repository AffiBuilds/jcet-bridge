import { describe, expect, test, vi } from 'vitest';

vi.mock('../config/env.js', () => ({
  ENV: {
    MAX_UPLOAD_MB: 20,
  },
}));

import { FileValidationError, validateUploadedFile } from './upload.middleware.js';

const MAX_BYTES = 20 * 1024 * 1024;

describe('validateUploadedFile', () => {
  test('accepts a valid PDF buffer with .pdf extension', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
    const result = await validateUploadedFile(
      { originalname: 'notes.pdf', buffer: pdfBuffer, size: pdfBuffer.length },
      MAX_BYTES
    );
    expect(result).toEqual({
      ext: 'pdf',
      mimeType: 'application/pdf',
    });
  });

  test('rejects an .exe (MZ header) renamed to .pdf', async () => {
    const exeHeader = Buffer.alloc(64);
    exeHeader.write('MZ', 0, 'ascii');
    exeHeader.writeUInt32LE(64, 60);
    await expect(
      validateUploadedFile(
        { originalname: 'malware.pdf', buffer: exeHeader, size: exeHeader.length },
        MAX_BYTES
      )
    ).rejects.toThrow(FileValidationError);
  });

  test('rejects a disallowed extension such as .txt', async () => {
    const pdfBuffer = Buffer.from('%PDF-1.7\n');
    await expect(
      validateUploadedFile(
        { originalname: 'readme.txt', buffer: pdfBuffer, size: pdfBuffer.length },
        MAX_BYTES
      )
    ).rejects.toThrow(/Unsupported file extension/i);
  });

  test('rejects an empty file', async () => {
    const empty = Buffer.alloc(0);
    await expect(
      validateUploadedFile(
        { originalname: 'empty.pdf', buffer: empty, size: 0 },
        MAX_BYTES
      )
    ).rejects.toThrow(/empty/i);
  });

  test('rejects an oversize file', async () => {
    const smallLimit = 10;
    const oversized = Buffer.from('%PDF-1.7\n1234567890');
    await expect(
      validateUploadedFile(
        { originalname: 'big.pdf', buffer: oversized, size: oversized.length },
        smallLimit
      )
    ).rejects.toThrow(/maximum allowed size/i);
  });
});
