/**
 * Database Seed Script for JCET Bridge
 *
 * Populates PostgreSQL with verified starter data:
 * - Admin, Faculty, and Student accounts (with bcrypt-hashed passwords)
 * - Academic attendance statistics for 6th semester B.E. subjects
 * - Continuous Internal Evaluation (IA-1, IA-2) marks
 * - Coursework assignments with deadlines
 * - Verified VTU lecture notes and lab manuals
 * - Examination and urgent campus announcements
 *
 * Run with: npm run db:seed
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting JCET Bridge database seeding...');

  // Default secure password for demo & testing: "JCET@2026"
  const defaultPasswordHash = await bcrypt.hash('JCET@2026', 10);

  // 1. Seed Core Users (Student, Faculty, Admin)
  console.log('👤 Seeding user accounts...');

  const studentUser = await prisma.user.upsert({
    where: { usnOrId: '2JC22CS045' },
    update: {},
    create: {
      usnOrId: '2JC22CS045',
      email: 'rohan.verma@jcet.ac.in',
      passwordHash: defaultPasswordHash,
      name: 'Rohan M. Verma',
      role: 'student',
      phone: '+919876543210',
      whatsappAlertsEnabled: true,
      department: 'Computer Science & Engineering',
      semester: 6,
      section: 'B',
      verified: true,
    },
  });

  const facultyUser = await prisma.user.upsert({
    where: { usnOrId: 'JCET-FAC-108' },
    update: {},
    create: {
      usnOrId: 'JCET-FAC-108',
      email: 'm.patil@jcet.ac.in',
      passwordHash: defaultPasswordHash,
      name: 'Dr. Meenakshi Patil',
      role: 'faculty',
      phone: '+919876543211',
      whatsappAlertsEnabled: true,
      department: 'Computer Science & Engineering',
      verified: true,
    },
  });

  const adminUser = await prisma.user.upsert({
    where: { usnOrId: 'JCET-ADM-001' },
    update: {},
    create: {
      usnOrId: 'JCET-ADM-001',
      email: 'admin.portal@jcet.ac.in',
      passwordHash: defaultPasswordHash,
      name: 'College Dean of Academics',
      role: 'admin',
      phone: '+919876543212',
      whatsappAlertsEnabled: true,
      department: 'Academic Administration',
      verified: true,
    },
  });

  // 2. Seed Attendance Records for the Student
  console.log('📊 Seeding attendance records...');
  const attendanceData = [
    {
      subjectCode: '21CS61',
      subjectName: 'Software Engineering & Agile',
      facultyName: 'Prof. Ananya Hegde',
      attended: 38,
      total: 42,
      percentage: 90.5,
      status: 'safe',
    },
    {
      subjectCode: '21CS62',
      subjectName: 'Computer Networks',
      facultyName: 'Dr. Srinivas K.',
      attended: 35,
      total: 40,
      percentage: 87.5,
      status: 'safe',
    },
    {
      subjectCode: '21CS63',
      subjectName: 'Full Stack Web Development',
      facultyName: 'Prof. Rajesh Kulkarni',
      attended: 42,
      total: 45,
      percentage: 93.3,
      status: 'safe',
    },
    {
      subjectCode: '21CS641',
      subjectName: 'Cloud Computing Architecture',
      facultyName: 'Prof. Geeta Joshi',
      attended: 28,
      total: 36,
      percentage: 77.8,
      status: 'warning',
    },
    {
      subjectCode: '21CSL66',
      subjectName: 'Computer Networks Lab',
      facultyName: 'Dr. Srinivas K.',
      attended: 22,
      total: 24,
      percentage: 91.7,
      status: 'safe',
    },
    {
      subjectCode: '21CSMP67',
      subjectName: 'Mini Project Evaluation',
      facultyName: 'Dr. Meenakshi Patil',
      attended: 14,
      total: 16,
      percentage: 87.5,
      status: 'safe',
    },
  ];

  for (const item of attendanceData) {
    await prisma.attendance.create({
      data: {
        userId: studentUser.id,
        ...item,
      },
    });
  }

  // 3. Seed IA Scores (Continuous Internal Evaluation)
  console.log('📝 Seeding IA examination scores...');
  const iaScoresData = [
    {
      subjectCode: '21CS61',
      subjectName: 'Software Engineering & Agile',
      ia1: 28,
      ia2: 27,
      ia3: 29,
      maxMarks: 30,
      average: 28.5,
      trend: 'up',
    },
    {
      subjectCode: '21CS62',
      subjectName: 'Computer Networks',
      ia1: 24,
      ia2: 26,
      ia3: 28,
      maxMarks: 30,
      average: 27.0,
      trend: 'up',
    },
    {
      subjectCode: '21CS63',
      subjectName: 'Full Stack Web Development',
      ia1: 29,
      ia2: 29,
      ia3: 30,
      maxMarks: 30,
      average: 29.5,
      trend: 'steady',
    },
    {
      subjectCode: '21CS641',
      subjectName: 'Cloud Computing Architecture',
      ia1: 22,
      ia2: 21,
      ia3: 25,
      maxMarks: 30,
      average: 23.5,
      trend: 'down',
    },
  ];

  for (const item of iaScoresData) {
    await prisma.iaScore.create({
      data: {
        userId: studentUser.id,
        ...item,
      },
    });
  }

  // 4. Seed Coursework Assignments
  console.log('📋 Seeding coursework assignments...');
  await prisma.assignment.createMany({
    data: [
      {
        title: 'Agile Sprint Planning & User Story Mapping',
        subjectCode: '21CS61',
        subjectName: 'Software Engineering & Agile',
        professor: 'Prof. Ananya Hegde',
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // In 3 days
        priority: 'High',
        maxScore: 25,
        description:
          'Design an end-to-end Jira sprint roadmap for an e-commerce platform including 8 user stories with acceptance criteria.',
      },
      {
        title: 'Socket Programming & Packet Sniffer Implementation',
        subjectCode: '21CS62',
        subjectName: 'Computer Networks',
        professor: 'Dr. Srinivas K.',
        dueDate: new Date(Date.now() + 6 * 24 * 60 * 60 * 1000), // In 6 days
        priority: 'Medium',
        maxScore: 25,
        description:
          'Implement a multi-threaded TCP client-server chat application in Python or C with custom error detection.',
      },
      {
        title: 'RESTful API Architecture with PostgreSQL & Express',
        subjectCode: '21CS63',
        subjectName: 'Full Stack Web Development',
        professor: 'Prof. Rajesh Kulkarni',
        dueDate: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // In 10 days
        priority: 'Medium',
        maxScore: 30,
        description:
          'Build a modular Express backend connected to PostgreSQL via Prisma ORM supporting JWT authentication and rate-limiting.',
      },
    ],
  });

  // 5. Seed Academic Resources & Verified Notes
  console.log('📚 Seeding verified academic resources...');
  await prisma.resource.createMany({
    data: [
      {
        title: 'Computer Networks Complete Module 1-5 Handwritten Notes',
        subjectCode: '21CS62',
        subjectName: 'Computer Networks',
        semester: 6,
        department: 'Computer Science & Engineering',
        type: 'Lecture Notes',
        format: 'PDF',
        fileSize: '4.8 MB',
        fileUrl: 'https://res.cloudinary.com/demo/image/upload/sample.pdf',
        previewSnippet: 'Comprehensive coverage of OSI model layers, TCP vs UDP socket flows, IP addressing, and subnetting.',
        downloadsCount: 142,
        rating: 4.9,
        uploadedById: facultyUser.id,
      },
      {
        title: 'Agile Software Engineering Model Question Bank with Solutions',
        subjectCode: '21CS61',
        subjectName: 'Software Engineering & Agile',
        semester: 6,
        department: 'Computer Science & Engineering',
        type: 'Question Bank',
        format: 'PDF',
        fileSize: '3.2 MB',
        fileUrl: 'https://res.cloudinary.com/demo/image/upload/sample.pdf',
        previewSnippet: 'VTU model questions compiled from 2018 and 2021 schemes covering Scrum, Kanban, and Sprint cycles.',
        downloadsCount: 98,
        rating: 4.8,
        uploadedById: facultyUser.id,
      },
    ],
  });

  // 6. Seed IA Question Papers Archive
  console.log('📄 Seeding IA Question Papers archive...');
  await prisma.iaPaper.createMany({
    data: [
      {
        subjectCode: '21CS61',
        subjectName: 'Software Engineering & Agile',
        semester: 6,
        iaType: 'IA-1',
        academicYear: '2024-25',
        maxMarks: 30,
        duration: '60 Mins',
        fileSize: '1.2 MB',
        scheme: '2022 Scheme',
        hasSolutionKey: true,
        fileUrl: 'https://res.cloudinary.com/demo/image/upload/sample.pdf',
      },
      {
        subjectCode: '21CS62',
        subjectName: 'Computer Networks',
        semester: 6,
        iaType: 'IA-1',
        academicYear: '2024-25',
        maxMarks: 30,
        duration: '60 Mins',
        fileSize: '1.5 MB',
        scheme: '2022 Scheme',
        hasSolutionKey: true,
        fileUrl: 'https://res.cloudinary.com/demo/image/upload/sample.pdf',
      },
    ],
  });

  // 7. Seed Official Campus Announcements
  console.log('📢 Seeding announcements...');
  await prisma.announcement.createMany({
    data: [
      {
        title: 'IA-2 Timetable Scheduled for 6th Semester CSE/ISE',
        category: 'Examinations',
        author: 'Controller of Examinations, JCET',
        content:
          'The Second Internal Assessment (IA-2) for 6th and 8th semester B.E. programs will commence from November 16, 2026. Hall tickets and seating arrangement will be published on JCET-Bridge portal 3 days prior.',
        isUrgent: true,
        broadcastWhatsApp: true,
        attachmentName: 'IA2_Schedule_Nov2026_Final.pdf',
      },
      {
        title: 'VTU Capstone Project Phase-1 Submission Deadline',
        category: 'Academics',
        author: 'Dean Academics & Project Review Committee',
        content:
          'All 6th and 7th semester students must submit their synopsis and Phase-1 project progress report approved by their faculty guides by November 28, 2026.',
        isUrgent: false,
        broadcastWhatsApp: false,
        attachmentName: 'VTU_Project_Guidelines_Format.pdf',
      },
    ],
  });

  console.log('✅ JCET Bridge database seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Seeding error:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

