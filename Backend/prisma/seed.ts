/**
 * Comprehensive seed script (idempotent) for JCET Bridge backend.
 * - Reads SEED_DEFAULT_PASSWORD from the environment; throws if missing.
 * - Never creates or modifies ADMIN accounts.
 * - Creates/updates lecturers, librarian, students, 65-subject VTU CSE 2022 catalog,
 *   books & copies, resources, papers, announcements, assignments, attendance,
 *   IA scores, library settings, and internal marks config.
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

interface SubjectSeedEntry {
  code: string;
  name: string;
  semester: number;
  category: SubjectCategory;
}

// TODO: these codes are unverified against the official VTU CSE 2022 scheme.
const SUBJECT_CATALOG: readonly SubjectSeedEntry[] = [
  // Semester 1 (10)
  { code: 'BMATS101', name: 'Mathematics-I', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BPHYS102', name: 'Applied Physics', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BPOPS103', name: 'Principles of Programming Using C', semester: 1, category: SubjectCategory.CORE },
  { code: 'BCEDK103', name: 'Computer-Aided Engineering Drawing', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BESCK104C', name: 'Introduction to Electronics & Communication', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BESCK104D', name: 'Introduction to Mechanical Engineering', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BENGK106', name: 'Communicative English', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BKSKK107', name: 'Samskrutika Kannada', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BKBKK107', name: 'Balake Kannada', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BIDTK158', name: 'Innovation and Design Thinking', semester: 1, category: SubjectCategory.HUMANITIES_SCIENCE },

  // Semester 2 (7)
  { code: 'BMATS201', name: 'Mathematics-II', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BCHES202', name: 'Applied Chemistry', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BCEDK203', name: 'Computer-Aided Engineering Drawing', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BESCK204C', name: 'Introduction to Electronics & Communication', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BESCK204D', name: 'Introduction to Mechanical Engineering', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BPWSK206', name: 'Professional Writing Skills in English', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BICOK207', name: 'Indian Constitution', semester: 2, category: SubjectCategory.HUMANITIES_SCIENCE },

  // Semester 3 (11)
  { code: 'BCS301', name: 'Mathematics for Computer Science', semester: 3, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BCS302', name: 'Digital Design & Computer Organization', semester: 3, category: SubjectCategory.CORE },
  { code: 'BCS303', name: 'Operating Systems', semester: 3, category: SubjectCategory.CORE },
  { code: 'BCS304', name: 'Data Structures and Applications', semester: 3, category: SubjectCategory.CORE },
  { code: 'BCSL305', name: 'Data Structures Lab', semester: 3, category: SubjectCategory.LAB },
  { code: 'BCS306A', name: 'Java', semester: 3, category: SubjectCategory.CORE },
  { code: 'BCS306B', name: 'C++', semester: 3, category: SubjectCategory.CORE },
  { code: 'BSCK307', name: 'Social Connect and Responsibility', semester: 3, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BNSK359', name: 'NSS', semester: 3, category: SubjectCategory.MANDATORY_NONCREDIT },
  { code: 'BPEK359', name: 'Physical Education', semester: 3, category: SubjectCategory.MANDATORY_NONCREDIT },
  { code: 'BYOK359', name: 'Yoga', semester: 3, category: SubjectCategory.MANDATORY_NONCREDIT },

  // Semester 4 (13)
  { code: 'BCS401', name: 'Analysis & Design of Algorithms', semester: 4, category: SubjectCategory.CORE },
  { code: 'BCS402', name: 'Microcontrollers', semester: 4, category: SubjectCategory.CORE },
  { code: 'BCS403', name: 'Database Management Systems', semester: 4, category: SubjectCategory.CORE },
  { code: 'BCSL404', name: 'Analysis & Design of Algorithms Lab', semester: 4, category: SubjectCategory.LAB },
  { code: 'BCS405A', name: 'Discrete Mathematical Structures', semester: 4, category: SubjectCategory.CORE },
  { code: 'BCS405B', name: 'Graph Theory', semester: 4, category: SubjectCategory.CORE },
  { code: 'BCS405D', name: 'Linear Algebra', semester: 4, category: SubjectCategory.CORE },
  { code: 'BCS456A', name: 'Green IT Sustainability', semester: 4, category: SubjectCategory.ABILITY_SKILL },
  { code: 'BCS456B', name: 'Capacity Planning for IT', semester: 4, category: SubjectCategory.ABILITY_SKILL },
  { code: 'BCS456C', name: 'UI/UX', semester: 4, category: SubjectCategory.ABILITY_SKILL },
  { code: 'BCSL456D', name: 'Technical Writing using LaTeX', semester: 4, category: SubjectCategory.ABILITY_SKILL },
  { code: 'BBOC407', name: 'Biology for Computer Engineers', semester: 4, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BUHK408', name: 'Universal Human Values', semester: 4, category: SubjectCategory.HUMANITIES_SCIENCE },

  // Semester 5 (9)
  { code: 'BCS501', name: 'Software Engineering & Project Management', semester: 5, category: SubjectCategory.CORE },
  { code: 'BCS502', name: 'Computer Networks', semester: 5, category: SubjectCategory.CORE },
  { code: 'BCS503', name: 'Theory of Computation', semester: 5, category: SubjectCategory.CORE },
  { code: 'BCSL504', name: 'Web Technology Lab', semester: 5, category: SubjectCategory.LAB },
  { code: 'BCS515B', name: 'Artificial Intelligence', semester: 5, category: SubjectCategory.PROFESSIONAL_ELECTIVE },
  { code: 'BCS515C', name: 'Unix System Programming', semester: 5, category: SubjectCategory.PROFESSIONAL_ELECTIVE },
  { code: 'BCS515D', name: 'Distributed Systems', semester: 5, category: SubjectCategory.PROFESSIONAL_ELECTIVE },
  { code: 'BRMK557', name: 'Research Methodology and IPR', semester: 5, category: SubjectCategory.HUMANITIES_SCIENCE },
  { code: 'BESK508', name: 'Environmental Studies', semester: 5, category: SubjectCategory.HUMANITIES_SCIENCE },

  // Semester 6 (7)
  { code: 'BCS601', name: 'Cloud Computing', semester: 6, category: SubjectCategory.IPCC },
  { code: 'BCS602', name: 'Machine Learning', semester: 6, category: SubjectCategory.CORE },
  { code: 'BCSL606', name: 'Machine Learning Lab', semester: 6, category: SubjectCategory.LAB },
  { code: 'BCS685', name: 'Project Phase I', semester: 6, category: SubjectCategory.PROJECT },
  { code: 'BNSK658', name: 'NSS', semester: 6, category: SubjectCategory.MANDATORY_NONCREDIT },
  { code: 'BPEK658', name: 'Physical Education', semester: 6, category: SubjectCategory.MANDATORY_NONCREDIT },
  { code: 'BYOK658', name: 'Yoga', semester: 6, category: SubjectCategory.MANDATORY_NONCREDIT },

  // Semester 7 (7)
  { code: 'BCS701', name: 'Internet of Things', semester: 7, category: SubjectCategory.CORE },
  { code: 'BCS702', name: 'Parallel Computing', semester: 7, category: SubjectCategory.CORE },
  { code: 'BCS703', name: 'Cryptography & Network Security', semester: 7, category: SubjectCategory.CORE },
  { code: 'BCS714A', name: 'Deep Learning', semester: 7, category: SubjectCategory.PROFESSIONAL_ELECTIVE },
  { code: 'BCS714D', name: 'Big Data Analytics', semester: 7, category: SubjectCategory.PROFESSIONAL_ELECTIVE },
  { code: 'BCS755A', name: 'Introduction to DBMS', semester: 7, category: SubjectCategory.OPEN_ELECTIVE },
  { code: 'BCS755B', name: 'Introduction to Algorithms', semester: 7, category: SubjectCategory.OPEN_ELECTIVE },

  // Semester 8 (1)
  { code: 'BXX786', name: 'Major Project Phase-II', semester: 8, category: SubjectCategory.PROJECT },
];

async function main() {
  console.log('🌱 Starting JCET Bridge seeding...');

  const password = process.env.SEED_DEFAULT_PASSWORD;
  if (!password) {
    throw new Error('SEED_DEFAULT_PASSWORD environment variable is required for seeding.');
  }
  const passwordHash = await bcrypt.hash(password, 10);

  // ---------- Users ----------
  const lecturerIds = ['JCET-FAC-001', 'JCET-FAC-002'];
  for (const id of lecturerIds) {
    await prisma.user.upsert({
      where: { idNumber: id },
      update: {
        passwordHash,
        isApproved: true,
        isActive: true,
        role: Role.LECTURER,
      },
      create: {
        idNumber: id,
        email: `${id.toLowerCase()}@jcet.ac.in`,
        passwordHash,
        name: `Lecturer ${id.slice(-3)}`,
        role: Role.LECTURER,
        isApproved: true,
        isActive: true,
      },
    });
  }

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

  // ---------- Subjects (65-subject catalog) ----------
  for (const sub of SUBJECT_CATALOG) {
    const isLab = sub.category === SubjectCategory.LAB;
    const hasIaCalculator =
      sub.category !== SubjectCategory.LAB &&
      sub.category !== SubjectCategory.MANDATORY_NONCREDIT &&
      sub.category !== SubjectCategory.PROJECT;

    await prisma.subject.upsert({
      where: { code: sub.code },
      update: {
        name: sub.name,
        semester: sub.semester,
        category: sub.category,
        isLab,
        hasIaCalculator,
      },
      create: {
        code: sub.code,
        name: sub.name,
        semester: sub.semester,
        category: sub.category,
        isLab,
        hasIaCalculator,
      },
    });
  }

  // ---------- Books & Copies ----------
  const featuredBooks = [
    {
      title: 'Automate the Boring Stuff with Python (2nd Edition)',
      author: 'Al Sweigart',
      category: 'PROGRAMMING',
      coverUrl: '/books/automate-boring-stuff-python.jpg',
    },
    {
      title: 'Artificial Intelligence and Machine Learning (CS 3491)',
      author: 'B. Sundaresan, R. Nithin Kumar',
      category: 'AI & ML',
      coverUrl: '/books/ai-machine-learning-cs3491.jpg',
    },
  ];

  for (let i = 1; i <= 10; i++) {
    const isbn = `978-0-${i.toString().padStart(3, '0')}-00000-${i}`;
    const featured = featuredBooks[i - 1];
    const book = await prisma.book.upsert({
      where: { isbn },
      update: featured
        ? {
            title: featured.title,
            author: featured.author,
            category: featured.category,
            coverUrl: featured.coverUrl,
          }
        : {},
      create: {
        isbn,
        title: featured ? featured.title : `Book Title ${i}`,
        author: featured ? featured.author : `Author ${i}`,
        category: featured ? featured.category : 'GENERAL',
        coverUrl: featured ? featured.coverUrl : null,
      },
    });
    const copiesCount = 2 + (i % 2);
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

  // ---------- Resources, Papers, Announcements, Assignments ----------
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

  // ---------- Library Settings & Internal Marks Config ----------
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

  await prisma.internalMarksConfig.upsert({
    where: { id: 'singleton' },
    update: {},
    create: {
      id: 'singleton',
      failAtOrBelowAverage: 23,
    },
  });

  // ---------- Verification & Summary ----------
  const [
    usersCount,
    subjectsCount,
    subjectsBySemester,
    booksCount,
    bookCopiesCount,
    resourcesCount,
    papersCount,
    announcementsCount,
    assignmentsCount,
    attendancesCount,
    iaScoresCount,
    librarySettingsCount,
    internalMarksConfigCount,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.subject.count(),
    prisma.subject.groupBy({
      by: ['semester'],
      _count: { code: true },
      orderBy: { semester: 'asc' },
    }),
    prisma.book.count(),
    prisma.bookCopy.count(),
    prisma.resource.count(),
    prisma.paper.count(),
    prisma.announcement.count(),
    prisma.assignment.count(),
    prisma.attendance.count(),
    prisma.iaScore.count(),
    prisma.librarySettings.count(),
    prisma.internalMarksConfig.count(),
  ]);

  if (subjectsCount !== 65) {
    throw new Error(`Expected 65 subjects in database, found ${subjectsCount}.`);
  }

  console.log('📊 Row counts per table:', {
    users: usersCount,
    subjects: subjectsCount,
    books: booksCount,
    book_copies: bookCopiesCount,
    resources: resourcesCount,
    papers: papersCount,
    announcements: announcementsCount,
    assignments: assignmentsCount,
    attendances: attendancesCount,
    ia_scores: iaScoresCount,
    library_settings: librarySettingsCount,
    internal_marks_configs: internalMarksConfigCount,
  });

  console.log(
    '📚 Subjects per semester:',
    subjectsBySemester.map((row) => ({ semester: row.semester, count: row._count.code }))
  );

  console.log('✅ Seeding complete!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
