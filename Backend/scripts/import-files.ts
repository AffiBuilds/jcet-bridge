import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import dotenv from 'dotenv';
import { parse } from 'csv-parse/sync';
import {
  ModerationStatus,
  PaperCategory,
  PrismaClient,
  ResourceType,
  Role,
} from '@prisma/client';
import { ENV } from '../src/config/env.js';
import { FileValidationError, validateUploadedFile } from '../src/middleware/upload.middleware.js';
import { buildStorageFolder, deleteFile, uploadBuffer } from '../src/services/storage.service.js';

dotenv.config();

interface RawCsvRow {
  filePath?: string;
  kind?: string;
  subjectCode?: string;
  typeOrCategory?: string;
  moduleNumber?: string;
  academicYear?: string;
  title?: string;
  maxMarks?: string;
  duration?: string;
  hasSolution?: string;
  uploaderId?: string;
}

interface ReportFailure {
  rowNumber: number;
  filePath: string;
  reason: string;
}

interface ImportReport {
  dryRun: boolean;
  totalRows: number;
  imported: number;
  skipped: number;
  failed: ReportFailure[];
}

const prisma = new PrismaClient();
const CONCURRENCY_LIMIT = 3;

function buildDeterministicPublicId(filePath: string): string {
  const normalized = filePath.replace(/\\/g, '/').toLowerCase();
  const digest = crypto.createHash('sha256').update(normalized).digest('hex').slice(0, 24);
  return `import-${digest}`;
}

async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<void>
): Promise<void> {
  let cursor = 0;

  async function next(): Promise<void> {
    while (cursor < items.length) {
      const currentIndex = cursor++;
      await worker(items[currentIndex], currentIndex);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const manifestArg = args.find((a) => !a.startsWith('--'));

  if (!manifestArg) {
    throw new Error('Usage: npm run import:files -- <manifest.csv> [--dry-run]');
  }

  const manifestPath = path.resolve(process.cwd(), manifestArg);
  const csvText = await fs.readFile(manifestPath, 'utf8');
  const rows = parse(csvText, {
    columns: true,
    skip_empty_lines: true,
    trim: true,
  }) as RawCsvRow[];

  const fallbackUploaderId = process.env.IMPORT_UPLOADER_ID?.trim().toUpperCase() || '';
  const subjects = await prisma.subject.findMany({
    select: { code: true, name: true, semester: true },
  });
  const subjectMap = new Map(subjects.map((s) => [s.code.toUpperCase(), s]));

  const uploaderCache = new Map<
    string,
    { id: string; idNumber: string; role: Role } | null
  >();

  async function resolveUploader(
    idNumber: string
  ): Promise<{ id: string; idNumber: string; role: Role } | null> {
    if (uploaderCache.has(idNumber)) {
      return uploaderCache.get(idNumber) ?? null;
    }
    const found = await prisma.user.findUnique({
      where: { idNumber },
      select: { id: true, idNumber: true, role: true },
    });
    uploaderCache.set(idNumber, found);
    return found;
  }

  const maxBytes = ENV.MAX_UPLOAD_MB * 1024 * 1024;
  const report: ImportReport = {
    dryRun,
    totalRows: rows.length,
    imported: 0,
    skipped: 0,
    failed: [],
  };

  await runWithConcurrency(rows, CONCURRENCY_LIMIT, async (row, idx) => {
    const rowNumber = idx + 2; // 1-based header + 1
    const rawFilePath = row.filePath?.trim() || '';

    const fail = (reason: string) => {
      report.failed.push({ rowNumber, filePath: rawFilePath, reason });
    };

    try {
      if (!rawFilePath) {
        fail('Missing filePath.');
        return;
      }

      const kind = (row.kind || '').trim().toUpperCase();
      if (kind !== 'RESOURCE' && kind !== 'PAPER') {
        fail(`Invalid kind "${row.kind || ''}". Expected RESOURCE or PAPER.`);
        return;
      }

      const subjectCode = (row.subjectCode || '').trim().toUpperCase();
      const subject = subjectMap.get(subjectCode);
      if (!subject) {
        fail(`Subject "${subjectCode}" does not exist in Subject table.`);
        return;
      }

      const typeOrCategory = (row.typeOrCategory || '').trim().toUpperCase();
      if (kind === 'RESOURCE') {
        if (!Object.values(ResourceType).includes(typeOrCategory as ResourceType)) {
          fail(`Invalid ResourceType "${typeOrCategory}".`);
          return;
        }
        if (!(row.title || '').trim()) {
          fail('Title is required for RESOURCE rows.');
          return;
        }
      } else {
        if (!Object.values(PaperCategory).includes(typeOrCategory as PaperCategory)) {
          fail(`Invalid PaperCategory "${typeOrCategory}".`);
          return;
        }
        if (!(row.academicYear || '').trim()) {
          fail('academicYear is required for PAPER rows.');
          return;
        }
      }

      const uploaderIdNumber = (row.uploaderId || '').trim().toUpperCase() || fallbackUploaderId;
      if (!uploaderIdNumber) {
        fail('Missing uploaderId in row and IMPORT_UPLOADER_ID is not set.');
        return;
      }

      const uploader = await resolveUploader(uploaderIdNumber);
      if (!uploader) {
        fail(`Uploader "${uploaderIdNumber}" does not exist.`);
        return;
      }
      if (uploader.role !== Role.LECTURER && uploader.role !== Role.ADMIN) {
        fail(`Uploader "${uploaderIdNumber}" has role ${uploader.role}; must be LECTURER or ADMIN.`);
        return;
      }

      const resolvedFilePath = path.isAbsolute(rawFilePath)
        ? rawFilePath
        : path.resolve(process.cwd(), rawFilePath);

      const stat = await fs.stat(resolvedFilePath).catch(() => null);
      if (!stat || !stat.isFile()) {
        fail(`File not found on disk: ${rawFilePath}`);
        return;
      }

      const buffer = await fs.readFile(resolvedFilePath);
      const validated = await validateUploadedFile(
        {
          originalname: path.basename(resolvedFilePath),
          buffer,
          size: stat.size,
        },
        maxBytes
      );

      const folder = buildStorageFolder(
        kind === 'PAPER' ? 'papers' : 'resources',
        subject.code
      );
      const deterministicId = buildDeterministicPublicId(rawFilePath);
      const fullPublicId = `${folder}/${deterministicId}`;

      if (dryRun) {
        console.log(
          `[DRY-RUN] Row ${rowNumber}: ${kind} ${subject.code} (${validated.ext}) -> ${fullPublicId} as ${uploader.idNumber}`
        );
        report.imported += 1;
        return;
      }

      const alreadyExists =
        kind === 'RESOURCE'
          ? await prisma.resource.findFirst({
              where: { filePublicId: fullPublicId },
              select: { id: true },
            })
          : await prisma.paper.findFirst({
              where: { filePublicId: fullPublicId },
              select: { id: true },
            });

      if (alreadyExists) {
        report.skipped += 1;
        return;
      }

      const uploaded = await uploadBuffer(buffer, {
        folder,
        baseName: 'import',
        publicId: deterministicId,
      });

      try {
        if (kind === 'RESOURCE') {
          const modNum = row.moduleNumber?.trim()
            ? parseInt(row.moduleNumber.trim(), 10)
            : null;
          await prisma.resource.create({
            data: {
              title: row.title!.trim(),
              subjectCode: subject.code,
              subjectName: subject.name,
              semester: subject.semester,
              type: typeOrCategory as ResourceType,
              format: validated.ext.toUpperCase(),
              fileSizeBytes: uploaded.bytes,
              mimeType: validated.mimeType,
              fileUrl: uploaded.secureUrl,
              filePublicId: uploaded.publicId,
              moduleNumber: modNum && modNum >= 1 && modNum <= 5 ? modNum : null,
              academicYear: row.academicYear?.trim() || null,
              status: ModerationStatus.APPROVED,
              uploadedById: uploader.id,
            },
          });
        } else {
          const maxMarks = row.maxMarks?.trim()
            ? parseInt(row.maxMarks.trim(), 10) || 30
            : 30;
          const hasSolution =
            row.hasSolution?.trim().toLowerCase() === 'false' ? false : true;
          await prisma.paper.create({
            data: {
              subjectCode: subject.code,
              subjectName: subject.name,
              semester: subject.semester,
              category: typeOrCategory as PaperCategory,
              academicYear: row.academicYear!.trim(),
              maxMarks,
              duration: row.duration?.trim() || '90 mins',
              fileSizeBytes: uploaded.bytes,
              mimeType: validated.mimeType,
              hasSolution,
              fileUrl: uploaded.secureUrl,
              filePublicId: uploaded.publicId,
              status: ModerationStatus.APPROVED,
              uploadedById: uploader.id,
            },
          });
        }

        report.imported += 1;
      } catch (dbErr) {
        await deleteFile(uploaded.publicId).catch(() => undefined);
        throw dbErr;
      }
    } catch (err) {
      if (err instanceof FileValidationError) {
        fail(err.message);
      } else {
        fail(err instanceof Error ? err.message : String(err));
      }
    }
  });

  const reportPath = path.resolve(process.cwd(), 'import-report.json');
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2), 'utf8');

  console.log(
    `Import complete (dryRun=${dryRun}): imported=${report.imported}, skipped=${report.skipped}, failed=${report.failed.length}`
  );
  if (report.failed.length > 0) {
    console.log('Failed rows:', report.failed);
  }
}

main()
  .catch((err: unknown) => {
    console.error('Import failed:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
