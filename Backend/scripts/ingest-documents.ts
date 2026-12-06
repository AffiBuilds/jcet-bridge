import { randomUUID } from 'node:crypto';
import {
  ModerationStatus,
  PrismaClient,
} from '@prisma/client';
import { ENV } from '../src/config/env.js';
import { chunkPages } from '../src/services/chunking.service.js';
import { embedTexts } from '../src/services/embedding.service.js';
import { extractPdfPages } from '../src/services/text-extraction.service.js';

const prisma = new PrismaClient();

interface DocumentCandidate {
  id: string;
  kind: 'resource' | 'paper';
  subjectCode: string;
  fileUrl: string | null;
  mimeType: string;
  format: string;
  title: string;
  moduleNumber: number | null;
}

interface IngestionSummary {
  total: number;
  ingested: number;
  chunks: number;
  skipped: number;
  failed: number;
}

interface SubjectMetadata {
  code: string;
  semester: number;
}

function safeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : 'Unknown error';
  return ENV.GEMINI_API_KEY
    ? message.replaceAll(ENV.GEMINI_API_KEY, '[REDACTED]')
    : message;
}

async function findCandidates(force: boolean): Promise<DocumentCandidate[]> {
  const [resources, papers] = await Promise.all([
    prisma.resource.findMany({
      where: force
        ? { status: ModerationStatus.APPROVED }
        : { status: ModerationStatus.APPROVED, chunks: { none: {} } },
      select: {
        id: true,
        subjectCode: true,
        fileUrl: true,
        mimeType: true,
        format: true,
        title: true,
        moduleNumber: true,
      },
    }),
    prisma.paper.findMany({
      where: force
        ? { status: ModerationStatus.APPROVED }
        : { status: ModerationStatus.APPROVED, chunks: { none: {} } },
      select: {
        id: true,
        subjectCode: true,
        fileUrl: true,
        mimeType: true,
        category: true,
        academicYear: true,
        subjectName: true,
      },
    }),
  ]);

  return [
    ...resources.map((resource) => ({
      ...resource,
      kind: 'resource' as const,
    })),
    ...papers.map((paper) => ({
      id: paper.id,
      kind: 'paper' as const,
      subjectCode: paper.subjectCode,
      fileUrl: paper.fileUrl,
      mimeType: paper.mimeType,
      format: '',
      title: `${paper.subjectName} ${paper.category} ${paper.academicYear}`,
      moduleNumber: null,
    })),
  ];
}

function isPdf(document: DocumentCandidate): boolean {
  return (
    document.mimeType.toLowerCase() === 'application/pdf' ||
    document.format.toLowerCase() === 'pdf'
  );
}

async function writeChunks(
  document: DocumentCandidate,
  chunks: ReturnType<typeof chunkPages>,
  embeddings: number[][],
  force: boolean
): Promise<void> {
  await prisma.$transaction(async (transaction) => {
    if (force) {
      await transaction.documentChunk.deleteMany({
        where:
          document.kind === 'resource'
            ? { resourceId: document.id }
            : { paperId: document.id },
      });
    }

    for (let index = 0; index < chunks.length; index += 1) {
      const chunk = chunks[index];
      const vector = `[${embeddings[index].join(',')}]`;
      await transaction.$executeRaw`
        INSERT INTO "document_chunks" (
          "id", "resourceId", "paperId", "subjectCode", "sourceTitle",
          "semester", "moduleNumber", "pageNumber", "chunkIndex", "content",
          "tokenCount", "embedding"
        ) VALUES (
          ${randomUUID()},
          ${document.kind === 'resource' ? document.id : null},
          ${document.kind === 'paper' ? document.id : null},
          ${chunk.subjectCode},
          ${document.title},
          ${chunk.semester},
          ${chunk.moduleNumber},
          ${chunk.pageNumber},
          ${chunk.chunkIndex},
          ${chunk.content},
          ${chunk.tokenCount},
          ${vector}::vector
        )
      `;
    }
  });
}

async function ingestDocument(
  document: DocumentCandidate,
  subject: SubjectMetadata,
  force: boolean
): Promise<number> {
  if (!document.fileUrl) throw new Error('Document has no Cloudinary file URL.');

  const pages = await extractPdfPages(document.fileUrl);
  const chunks = chunkPages(pages, {
    moduleNumber: document.moduleNumber,
    subjectCode: subject.code,
    semester: subject.semester,
  });
  if (chunks.length === 0) throw new Error('No text was extracted from the document.');

  const embeddings = await embedTexts(
    chunks.map((chunk) => chunk.content),
    'RETRIEVAL_DOCUMENT'
  );
  await writeChunks(document, chunks, embeddings, force);
  return chunks.length;
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  if (args.some((argument) => argument !== '--force')) {
    throw new Error('Usage: npm run ingest:documents [-- --force]');
  }
  const force = args.includes('--force');
  const candidates = await findCandidates(force);
  const subjectCodes = [...new Set(candidates.map((document) => document.subjectCode))];
  const subjects = subjectCodes.length
    ? await prisma.subject.findMany({
        where: { code: { in: subjectCodes } },
          select: { code: true, semester: true },
      })
    : [];
  const subjectMap = new Map(subjects.map((subject) => [subject.code, subject]));
  const summary: IngestionSummary = {
    total: candidates.length,
    ingested: 0,
    chunks: 0,
    skipped: 0,
    failed: 0,
  };

  console.log(
    `Starting document ingestion: ${candidates.length} approved document(s)${force ? ' (force rebuild)' : ''}.`
  );

  for (let index = 0; index < candidates.length; index += 1) {
    const document = candidates[index];
    const label = `${document.kind} id=${document.id}`;
    console.log(`[${index + 1}/${candidates.length}] ${label}`);

    if (!isPdf(document)) {
      summary.skipped += 1;
      console.log(`Skipped ${label}: only PDF extraction is currently available.`);
      continue;
    }
    const subject = subjectMap.get(document.subjectCode);
    if (!subject) {
      summary.failed += 1;
      console.error(`Failed ${label}: subject ${document.subjectCode} was not found.`);
      continue;
    }

    try {
      const chunkCount = await ingestDocument(document, subject, force);
      summary.ingested += 1;
      summary.chunks += chunkCount;
      console.log(`Completed ${label}: ${chunkCount} chunk(s).`);
    } catch (error) {
      summary.failed += 1;
      console.error(`Failed ${label}: ${safeErrorMessage(error)}`);
    }
  }

  console.log(
    `Ingestion complete: total=${summary.total}, ingested=${summary.ingested}, chunks=${summary.chunks}, skipped=${summary.skipped}, failed=${summary.failed}.`
  );
  if (summary.failed > 0) process.exitCode = 1;
}

main()
  .catch((error: unknown) => {
    console.error(`Document ingestion aborted: ${safeErrorMessage(error)}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
