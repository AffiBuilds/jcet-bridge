import { PDFParse } from 'pdf-parse';
import { ENV } from '../config/env.js';
import { gemini, withGeminiRetry } from './gemini.client.js';
import type { ExtractedPage } from './chunking.service.js';

const MAX_FILE_BYTES = ENV.MAX_UPLOAD_MB * 1024 * 1024;
const SPARSE_TEXT_CHARACTER_THRESHOLD = 40;

async function downloadPdf(url: string): Promise<Buffer> {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    throw new Error(`Cloudinary download failed with HTTP ${response.status}.`);
  }

  const contentLength = Number(response.headers.get('content-length'));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_BYTES) {
    throw new Error('PDF exceeds the configured maximum upload size.');
  }
  if (!response.body) throw new Error('Cloudinary returned an empty file response.');

  const reader = response.body.getReader();
  const buffers: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > MAX_FILE_BYTES) {
        await reader.cancel();
        throw new Error('PDF exceeds the configured maximum upload size.');
      }
      buffers.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(buffers.map((buffer) => Buffer.from(buffer)));
}

async function transcribePage(
  parser: PDFParse,
  pageNumber: number
): Promise<string> {
  const screenshot = await parser.getScreenshot({
    partial: [pageNumber],
    scale: 1.5,
    imageBuffer: true,
    imageDataUrl: false,
  });
  const page = screenshot.pages[0];
  if (!page?.data) {
    throw new Error(`Could not render scanned PDF page ${pageNumber}.`);
  }

  const response = await withGeminiRetry(() =>
    gemini.models.generateContent({
      model: ENV.GEMINI_CHAT_MODEL,
      contents: [
        {
          parts: [
            {
              inlineData: {
                mimeType: 'image/png',
                data: Buffer.from(page.data).toString('base64'),
              },
            },
            {
              text: 'Transcribe all readable text on this document page faithfully. Preserve headings, lists, equations, and table structure where possible. Do not summarize or infer missing content.',
            },
          ],
        },
      ],
    })
  );
  const text = response.text?.trim();
  if (!text) throw new Error(`Gemini returned no transcription for page ${pageNumber}.`);
  return text;
}

function isSparseText(text: string): boolean {
  return (text.match(/[\p{L}\p{N}]/gu) ?? []).length < SPARSE_TEXT_CHARACTER_THRESHOLD;
}

export async function extractPdfPages(url: string): Promise<ExtractedPage[]> {
  const data = await downloadPdf(url);
  const parser = new PDFParse({ data });

  try {
    const extracted = await parser.getText();
    if (extracted.pages.length === 0) throw new Error('PDF contains no readable pages.');

    const pages: ExtractedPage[] = [];
    for (const page of extracted.pages) {
      const text = isSparseText(page.text)
        ? await transcribePage(parser, page.num)
        : page.text.trim();
      if (text.trim()) pages.push({ pageNumber: page.num, text });
    }
    return pages;
  } finally {
    await parser.destroy();
  }
}
