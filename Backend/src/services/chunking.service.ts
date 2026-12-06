export interface ExtractedPage {
  pageNumber: number;
  text: string;
}

export interface ChunkMetadata {
  moduleNumber: number | null;
  subjectCode: string;
  semester: number;
}

export interface TextChunk extends ChunkMetadata {
  pageNumber: number;
  chunkIndex: number;
  content: string;
  tokenCount: number;
}

const TARGET_TOKENS = 400;
const OVERLAP_TOKENS = 50;

interface TextUnit {
  content: string;
  tokens: number;
}

function splitIntoUnits(text: string): TextUnit[] {
  const words = text.match(/\S+\s*/gu) ?? [];
  return words.map((content) => ({
    content,
    tokens: Math.max(1, Math.ceil(content.trim().length / 4)),
  }));
}

export function chunkPages(
  pages: ExtractedPage[],
  metadata: ChunkMetadata
): TextChunk[] {
  const chunks: TextChunk[] = [];
  let chunkIndex = 0;

  for (const page of pages) {
    const units = splitIntoUnits(page.text);
    let start = 0;

    while (start < units.length) {
      let end = start;
      let tokenCount = 0;

      while (end < units.length && tokenCount < TARGET_TOKENS) {
        tokenCount += units[end].tokens;
        end += 1;
      }

      const content = units
        .slice(start, end)
        .map((unit) => unit.content)
        .join('')
        .trim();

      if (content) {
        chunks.push({
          ...metadata,
          pageNumber: page.pageNumber,
          chunkIndex,
          content,
          tokenCount,
        });
        chunkIndex += 1;
      }

      if (end === units.length) break;

      let overlapStart = end;
      let overlapCount = 0;
      while (overlapStart > start && overlapCount < OVERLAP_TOKENS) {
        overlapStart -= 1;
        overlapCount += units[overlapStart].tokens;
      }
      start = overlapStart > start ? overlapStart : end;
    }
  }

  return chunks;
}
