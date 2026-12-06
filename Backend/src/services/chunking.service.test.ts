import { describe, expect, test } from 'vitest';
import { chunkPages } from './chunking.service.js';

describe('chunkPages', () => {
  test('chunks each page independently, overlaps chunks, and preserves metadata', () => {
    const firstPageWords = Array.from({ length: 450 }, (_, index) =>
      String.fromCharCode(97 + (index % 26))
    );
    const chunks = chunkPages(
      [
        { pageNumber: 3, text: firstPageWords.join(' ') },
        { pageNumber: 4, text: 'next page' },
      ],
      { moduleNumber: 2, subjectCode: '21CS61', semester: 6 }
    );

    expect(chunks).toHaveLength(3);
    expect(chunks[0].pageNumber).toBe(3);
    expect(chunks[1].pageNumber).toBe(3);
    expect(chunks[2].pageNumber).toBe(4);
    expect(chunks.map((chunk) => chunk.chunkIndex)).toEqual([0, 1, 2]);
    expect(chunks[0].content.split(/\s+/u)).toHaveLength(400);
    expect(chunks[1].content.split(/\s+/u)).toHaveLength(100);
    expect(chunks[0].content.split(/\s+/u).slice(-50)).toEqual(
      chunks[1].content.split(/\s+/u).slice(0, 50)
    );
    expect(chunks[2]).toMatchObject({
      moduleNumber: 2,
      subjectCode: '21CS61',
      semester: 6,
    });
  });
});
