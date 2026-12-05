import fs from 'node:fs/promises';
import path from 'node:path';

export interface ManifestRow {
  filePath: string;
  kind: 'RESOURCE' | 'PAPER' | 'UNKNOWN';
  subjectCode: string;
  typeOrCategory: string;
  moduleNumber: string;
  academicYear: string;
  title: string;
  maxMarks: string;
  duration: string;
  hasSolution: string;
  uploaderId: string;
}

const SUBJECT_CODE_REGEX = /\b(B[A-Z]{2,5}\d{3}[A-Z]?)\b/i;
const YEAR_RANGE_REGEX = /\b(20\d{2}[-_](?:20)?\d{2})\b/;
const YEAR_SINGLE_REGEX = /\b(20\d{2})\b/;
const MODULE_REGEX = /\b(?:MOD(?:ULE)?|M)[-_]?([1-5])\b/i;

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function parseImportFilename(filePath: string): ManifestRow {
  const baseName = path.basename(filePath, path.extname(filePath));
  const upper = baseName.toUpperCase();

  const subjectMatch = baseName.match(SUBJECT_CODE_REGEX);
  const subjectCode = subjectMatch ? subjectMatch[1].toUpperCase() : '';

  const yearRangeMatch = baseName.match(YEAR_RANGE_REGEX);
  const yearSingleMatch = baseName.match(YEAR_SINGLE_REGEX);
  const academicYear = yearRangeMatch
    ? yearRangeMatch[1].replace('_', '-')
    : yearSingleMatch
    ? yearSingleMatch[1]
    : '';

  const moduleMatch = baseName.match(MODULE_REGEX);
  const moduleNumber = moduleMatch ? moduleMatch[1] : '';

  let kind: ManifestRow['kind'] = 'UNKNOWN';
  let typeOrCategory = '';
  let maxMarks = '';
  let duration = '';
  let hasSolution = '';

  if (/\bIA[-_]?1\b/.test(upper)) {
    kind = 'PAPER';
    typeOrCategory = 'IA_1';
    maxMarks = '25';
    duration = '90 mins';
    hasSolution = 'true';
  } else if (/\bIA[-_]?2\b/.test(upper)) {
    kind = 'PAPER';
    typeOrCategory = 'IA_2';
    maxMarks = '25';
    duration = '90 mins';
    hasSolution = 'true';
  } else if (/\b(SEM|SEMESTER|SEE)\b/.test(upper)) {
    kind = 'PAPER';
    typeOrCategory = 'SEMESTER_END';
    maxMarks = '100';
    duration = '3 hours';
    hasSolution = 'true';
  } else if (/\b(NOTES|LECTURE_NOTES|UNIT)\b/.test(upper) || moduleNumber !== '') {
    kind = 'RESOURCE';
    typeOrCategory = 'LECTURE_NOTES';
  } else if (/\b(QB|QUESTION_BANK|QUESTIONS)\b/.test(upper)) {
    kind = 'RESOURCE';
    typeOrCategory = 'QUESTION_BANK';
  } else if (/\b(LAB|LAB_MANUAL|MANUAL)\b/.test(upper)) {
    kind = 'RESOURCE';
    typeOrCategory = 'LAB_MANUAL';
  } else if (/\bSYLLABUS\b/.test(upper)) {
    kind = 'RESOURCE';
    typeOrCategory = 'SYLLABUS';
  } else if (/\b(SOL|SOLUTION|MODEL_SOLUTION)\b/.test(upper)) {
    kind = 'RESOURCE';
    typeOrCategory = 'MODEL_SOLUTION';
  }

  if (!subjectCode) {
    kind = 'UNKNOWN';
  }

  const title = baseName.replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

  return {
    filePath,
    kind,
    subjectCode,
    typeOrCategory,
    moduleNumber,
    academicYear,
    title,
    maxMarks,
    duration,
    hasSolution,
    uploaderId: '',
  };
}

async function walkFiles(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const results: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...(await walkFiles(fullPath)));
    } else if (entry.isFile()) {
      results.push(fullPath);
    }
  }

  return results;
}

async function main(): Promise<void> {
  const targetArg = process.argv[2];
  if (!targetArg) {
    throw new Error('Usage: npm run import:manifest -- <folder>');
  }

  const targetDir = path.resolve(process.cwd(), targetArg);
  const stat = await fs.stat(targetDir).catch(() => null);
  if (!stat || !stat.isDirectory()) {
    throw new Error(`Target folder does not exist or is not a directory: ${targetDir}`);
  }

  const files = (await walkFiles(targetDir)).sort();
  const headers = [
    'filePath',
    'kind',
    'subjectCode',
    'typeOrCategory',
    'moduleNumber',
    'academicYear',
    'title',
    'maxMarks',
    'duration',
    'hasSolution',
    'uploaderId',
  ];

  const rows = files.map((file) => {
    const parsed = parseImportFilename(path.relative(process.cwd(), file));
    return [
      parsed.filePath,
      parsed.kind,
      parsed.subjectCode,
      parsed.typeOrCategory,
      parsed.moduleNumber,
      parsed.academicYear,
      parsed.title,
      parsed.maxMarks,
      parsed.duration,
      parsed.hasSolution,
      parsed.uploaderId,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  const csvOutput = [headers.join(','), ...rows].join('\n') + '\n';
  const outPath = path.resolve(process.cwd(), 'manifest.csv');
  await fs.writeFile(outPath, csvOutput, 'utf8');

  const unknownCount = files.filter(
    (f) => parseImportFilename(f).kind === 'UNKNOWN'
  ).length;
  console.log(
    `Generated manifest.csv with ${files.length} file(s) (${unknownCount} marked UNKNOWN).`
  );
}

const isEntrypoint =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename);
if (isEntrypoint) {
  main().catch((err: unknown) => {
    console.error('Manifest generation failed:', err instanceof Error ? err.message : String(err));
    process.exit(1);
  });
}
