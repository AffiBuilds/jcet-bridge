/**
 * Comprehensive seed script (idempotent) for JCET Bridge backend.
 * - Reads SEED_DEFAULT_PASSWORD from the environment; throws if missing.
 * - Creates users, subjects, books & copies, resources, papers, announcements,
 *   assignments, attendance, IA scores, library settings, and internal marks config.
 * - All creations use upsert with a deterministic primary key where needed.
 */

import {
  PrismaClient,
  Role,
  ResourceType,
  PaperCategory,
  ModerationStatus,
  AttendanceStatus,
  Priority,
  SubjectCategory,
} from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting JCET Bridge seeding...');

  const password = process.env.SEED_DEFAULT_PASSWORD;
  if (!password) {
    throw new Error('SEED_DEFAULT_PASSWORD environment variable is required for seeding.');
  }
  const passwordHash = await bcrypt.hash(password, 10);

  // ---------- Users ----------
  // Lecturers (not approved by default)
  const lecturerIds = ['JCET-FAC-001', 'JCET-FAC-002'];
  for (const id of lecturerIds) {
    await prisma.user.upsert({
      where: { idNumber: id },
      update: {
        passwordHash,
        isApproved: false,
        isActive: true,
        role: Role.LECTURER,
      },
      create: {
        idNumber: id,
        email: `${id.toLowerCase()}@jcet.ac.in`,
        passwordHash,
        name: `Lecturer ${id.slice(-3)}`,
        role: Role.LECTURER,
        isApproved: false,
        isActive: true,
      },
    });
  }

  // Librarian (approved)
  await prisma.user.upsert({
    where: { idNumber: 'JCET-LIB-001' },
    update: {
      passwordHash,
      isApproved: true,
      isActive: true,
      role: Role.LIBRARIAN,
    },
    create: {
      idNumber: 'JCET-LIB-001',
      email: 'jcet-lib-001@jcet.ac.in',
      passwordHash,
      name: 'Librarian 001',
      role: Role.LIBRARIAN,
      isApproved: true,
      isActive: true,
    },
  });

  // Students (auto‑approved)
  for (let i = 1; i <= 5; i++) {
    const usn = `2JH24CS${String(i).padStart(3, '0')}`;
    await prisma.user.upsert({
      where: { idNumber: usn },
      update: {
        passwordHash,
        isApproved: true,
        isActive: true,
        role: Role.STUDENT,
      },
      create: {
        idNumber: usn,
        email: `${usn.toLowerCase()}@jcet.ac.in`,
        passwordHash,
        name: `Student ${i}`,
        role: Role.STUDENT,
        isApproved: true,
        isActive: true,
        semester: 1,
        section: 'A',
        admissionYear: 2024,
      },
    });
  }

  // ---------- Subjects (catalog) ----------
  // TODO: these codes are unverified against the official VTU CSE 2022 scheme.
  const subjects = [
    // Semester 1
    { code: 'BMATS101', name: 'Mathematics-I', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BPHYS102', name: 'Applied Physics', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BPOPS103', name: 'Principles of Programming Using C', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BCEDK103', name: 'Computer-Aided Engineering Drawing', semester: 1, category: 'CORE', hasIaCalculator: false },
    { code: 'BESCK104C', name: 'Intro to Electronics & Communication', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BESCK104D', name: 'Intro to Mechanical Engineering', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BENGK106', name: 'Communicative English', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BKSKK107', name: 'Samskritika Kannada', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BKBKK107', name: 'Balake Kannada', semester: 1, category: 'CORE', hasIaCalculator: true },
    { code: 'BIDTK158', name: 'Innovation and Design Thinking', semester: 1, category: 'CORE', hasIaCalculator: true },
    // Semester 2
    { code: 'BMATS201', name: 'Mathematics-II', semester: 2, category: 'CORE', hasIaCalculator: true },
    { code: 'BCHES202', name: 'Applied Chemistry', semester: 2, category: 'CORE', hasIaCalculator: true },
    { code: 'BCEDK203', name: 'Computer-Aided Engineering Drawing', semester: 2, category: 'CORE', hasIaCalculator: false },
    { code: 'BESCK204C', name: 'Intro to Electronics & Communication', semester: 2, category: 'CORE', hasIaCalculator: true },
    { code: 'BESCK204D', name: 'Intro to Mechanical Engineering', semester: 2, category: 'CORE', hasIaCalculator: true },
    { code: 'BPWSK206', name: 'Professional Writing Skills in English', semester: 2, category: 'CORE', hasIaCalculator: true },
    { code: 'BICOK207', name: 'Indian Constitution', semester: 2, category: 'CORE', hasIaCalculator: true },
    // Semester 3 (selected subset)
    { code: 'BCS301', name: 'Mathematics for Computer Science', semester: 3, category: 'CORE', hasIaCalculator: true },
    { code: 'BCS302', name: 'Digital Design & Computer Organization', semester: 3, category: 'CORE', hasIaCalculator: true },
    { code: 'BCS303', name: 'Operating Systems', semester: 3, category: 'CORE', hasIaCalculator: true },
    { code: 'BCS304', name: 'Data Structures and Applications', semester: 3, category: 'CORE', hasIaCalculator: true },
    { code: 'BCSL305', name: 'Data Structures Lab', semester: 3, category: 'LAB', hasIaCalculator: false },
  ];

  for (const sub of subjects) {
    await prisma.subject.upsert({
      where: { code: sub.code },
      update: {},
      create: {
        code: sub.code,
        name: sub.name,
        semester: sub.semester,
        category: sub.category as SubjectCategory,
        isLab: sub.category === 'LAB',
        hasIaCalculator: sub.hasIaCalculator,
      },
    });
  }

  // ---------- Books & Copies ----------
  for (let i = 1; i <= 10; i++) {
    const isbn = `978-0-${i.toString().padStart(3, '0')}-00000-${i}`;
    const book = await prisma.book.upsert({
      where: { isbn },
      update: {},
      create: {
        isbn,
        title: `Book Title ${i}`,
        author: `Author ${i}`,
        category: 'GENERAL',
      },
    });
    const copiesCount = 2 + (i % 2); // 2 or 3 copies
    for (let c = 1; c <= copiesCount; c++) {
      const accession = `${isbn}-${c}`;
      await prisma.bookCopy.upsert({
        where: { accessionNumber: accession },
        update: { bookId: book.id },
        create: {
          bookId: book.id,
          accessionNumber: accession,
          isAvailable: true,
        },
      });
    }
  }

  // ---------- Resources (approved) ----------
  const lecturer = await prisma.user.findFirst({ where: { role: Role.LECTURER } });
  if (lecturer) {
    await prisma.resource.upsert({
      where: { id: 'resource-lecture-notes' },
      update: {},
      create: {
        id: 'resource-lecture-notes',
        title: 'Sample Lecture Notes',
        subjectCode: 'BPOPS103',
        subjectName: 'Principles of Programming Using C',
        semester: 1,
        type: ResourceType.LECTURE_NOTES,
        format: 'pdf',
        fileSizeBytes: 1024,
        mimeType: 'application/pdf',
        fileUrl: 'https://example.com/notes.pdf',
        status: ModerationStatus.APPROVED,
        uploadedById: lecturer.id,
      },
    });
  }

  // ---------- Papers (approved) ----------
  if (lecturer) {
    await prisma.paper.upsert({
      where: { id: 'paper-sample-ia1' },
      update: {},
      create: {
        id: 'paper-sample-ia1',
        subjectCode: 'BCS303',
        subjectName: 'Operating Systems',
        semester: 3,
        category: PaperCategory.IA_1,
        academicYear: '2024-2025',
        maxMarks: 30,
        duration: '2h',
        fileSizeBytes: 2048,
        mimeType: 'application/pdf',
        hasSolution: true,
        status: ModerationStatus.APPROVED,
        uploadedById: lecturer.id,
      },
    });
  }

  // ---------- Announcement ----------
  if (lecturer) {
    await prisma.announcement.upsert({
      where: { id: 'announcement-welcome' },
      update: {},
      create: {
        id: 'announcement-welcome',
        title: 'Welcome Announcement',
        category: 'GENERAL',
        authorId: lecturer.id,
        content: 'Welcome to the new semester!',
        isUrgent: false,
        broadcastWhatsApp: false,
        isPinned: false,
        createdAt: new Date(),
      },
    });
  }

  // ---------- Assignments ----------
  if (lecturer) {
    await prisma.assignment.upsert({
      where: { id: 'assignment-1' },
      update: {},
      create: {
        id: 'assignment-1',
        title: 'Assignment 1',
        subjectCode: 'BPOPS103',
        subjectName: 'Principles of Programming Using C',
        dueDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        priority: Priority.MEDIUM,
        maxScore: 100,
        description: 'First programming assignment.',
        createdById: lecturer.id,
      },
    });
  }

  // ---------- Attendance & IA Scores ----------
  const students = await prisma.user.findMany({ where: { role: Role.STUDENT } });
  for (const student of students) {
    await prisma.attendance.upsert({
      where: { userId_subjectCode: { userId: student.id, subjectCode: 'BPOPS103' } },
      update: {},
      create: {
        userId: student.id,
        subjectCode: 'BPOPS103',
        attended: 18,
        total: 20,
        percentage: 90,
        status: AttendanceStatus.SAFE,
      },
    });

    await prisma.iaScore.upsert({
      where: { userId_subjectCode: { userId: student.id, subjectCode: 'BCS303' } },
      update: {},
      create: {
        userId: student.id,
        subjectCode: 'BCS303',
        ia1: 18,
        ia2: 20,
      },
    });
  }

  // ---------- Library Settings ----------
  await prisma.librarySettings.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      loanDays: 14,
      pickupWindowHours: 24,
      maxActiveBookingsPerStudent: 3,
      reminderDaysBeforeDue: 2,
      maxRenewals: 1,
    },
  });

  // ---------- Internal Marks Config ----------
  await prisma.internalMarksConfig.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      failAtOrBelowAverage: 23,
    },
  });

  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
