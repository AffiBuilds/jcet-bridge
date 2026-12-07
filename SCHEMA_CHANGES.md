# Schema Redesign & Migration Specification (`SCHEMA_CHANGES.md`)

**Updated:** December 7, 2026

**Scope:** `Backend/prisma/schema.prisma`, PostgreSQL migrations, idempotent seed script, identity/admin security, marks calculator, and the current `DocumentChunk` RAG usage.

**Last recorded TypeScript & test status:** `npx tsc --noEmit` passed and `npm test` passed (**50 tests across 12 Vitest files**).

---

## 1. Overview & Scope Lock

The database schema and backend type system are locked to **CSE branch, VTU 2022 scheme only** (`BRANCH = "CSE"`, `SCHEME = "2022"`, `COLLEGE_CODE = "JH"` in `Backend/src/config/constants.ts`):
- Removed all `department`, `scheme`, and `Scheme` enum fields across models and controllers.
- Renamed `User.usnOrId` to `User.idNumber` across schema, JWT payloads, controllers, and seed.
- Added strict PostgreSQL enums, `Subject` catalog, unified `Paper` archive, `DocumentChunk` with 768-dimensional `pgvector` embeddings, full Library models (`Book`, `BookCopy`, `Booking`, `ReminderLog`, `LibrarySettings`), `InternalMarksConfig`, and `AdminAuditLog`.
- Enforced identity rules with Zod (`Backend/src/config/identity.ts`) and isolated Admin authentication (`ADMIN_JWT_SECRET`, `aud: 'admin'`, 2h expiry, `requireAdmin` middleware).

### Current document RAG status (December 7, 2026)

The existing `DocumentChunk` model is used by the Gemini RAG pipeline. Its `vector(768)` embedding and existing HNSW index are unchanged. The application now stores approved PDF-derived chunks with page/source metadata, performs approved-document cosine retrieval, and returns source metadata from `/api/ai/chat`. The ingestion CLI and chat implementation do not require new Prisma fields; **no Prisma schema or migration changes were made for these application changes**.

See [`Backend/ARCHITECTURE_AND_PLAN.md`](Backend/ARCHITECTURE_AND_PLAN.md) for chunking, ingestion, retrieval, and API behavior. The full project workflow is documented in [`README.md`](README.md).

### Recent application updates (December 7, 2026)

The global dashboard search, theme refinements, and featured library book covers are application/seed updates and do not require Prisma schema or migration changes. The seed script assigns local cover paths to the featured books; the corresponding image assets live in `Frontend/public/books/`. Search combines existing API data and does not add a search table or endpoint.

---

## 2. Enums (11 Enums)

| Enum Name | Enum Values | Purpose |
| :--- | :--- | :--- |
| `Role` | `STUDENT`, `LECTURER`, `LIBRARIAN`, `ADMIN` | User role on `User` (defaults to `STUDENT`). |
| `ResourceType` | `LECTURE_NOTES`, `QUESTION_BANK`, `LAB_MANUAL`, `SYLLABUS`, `MODEL_SOLUTION` | Academic resource classification on `Resource`. |
| `PaperCategory` | `IA_1`, `IA_2`, `SEMESTER_END` | Examination paper category on `Paper` (`IA_3` removed). |
| `ModerationStatus` | `PENDING`, `APPROVED`, `REJECTED` | Approval workflow for uploaded `Resource` and `Paper` rows. |
| `AttendanceStatus` | `SAFE`, `WARNING`, `CRITICAL` | Calculated attendance threshold status on `Attendance`. |
| `Priority` | `HIGH`, `MEDIUM`, `LOW` | Priority level on `Assignment`. |
| `SubmissionStatus` | `PENDING`, `SUBMITTED`, `GRADED` | Status on `AssignmentSubmission`. |
| `BookingStatus` | `BOOKED`, `COLLECTED`, `RETURNED`, `OVERDUE`, `CANCELLED`, `EXPIRED` | Lifecycle states for library `Booking` records. |
| `ReminderType` | `BOOKING_CONFIRMATION`, `PICKUP_CONFIRMATION`, `RETURN_REMINDER`, `OVERDUE_NOTICE` | WhatsApp reminder dispatch types on `ReminderLog`. |
| `ReminderStatus` | `PENDING`, `SENT`, `FAILED` | Delivery status on `ReminderLog`. |
| `SubjectCategory` | `CORE`, `LAB`, `IPCC`, `PROFESSIONAL_ELECTIVE`, `OPEN_ELECTIVE`, `ABILITY_SKILL`, `MANDATORY_NONCREDIT`, `PROJECT`, `HUMANITIES_SCIENCE` | VTU 2022 CSE subject classification on `Subject`. |

Removed legacy enums/models: `Scheme`, `Trend`, `ReminderChannel`, `IaPaper`, `InviteCode`, `InternalMarksScheme`, and `DocumentEmbedding`.

---

## 3. Models Summary

1. **`User` (`users`)**: `idNumber` (unique USN/work ID/admin ID), `email` (unique), `passwordHash`, `name`, `role`, `phone`, `whatsappAlertsEnabled`, `semester`, `section`, `admissionYear`, `avatarUrl`, `isApproved`, `approvedById` (self-relation), `approvedAt`, `isActive`, `lastLoginAt`, `createdAt`, `updatedAt`.
2. **`Subject` (`subjects`)**: `code` (PK), `name`, `semester`, `category` (`SubjectCategory`), `credits`, `isLab`, `hasIaCalculator`.
3. **`Attendance` (`attendances`)**: `userId`, `subjectCode`, `attended`, `total`, `percentage`, `status` (`AttendanceStatus`), `@@unique([userId, subjectCode])`.
4. **`IaScore` (`ia_scores`)**: `userId`, `subjectCode`, `ia1`, `ia2`, `@@unique([userId, subjectCode])` (no `ia3`, `average`, `trend`, or `maxMarks`; computed dynamically by `marks.service.ts`).
5. **`Assignment` (`assignments`) & `AssignmentSubmission` (`assignment_submissions`)**: `createdById` FK to `User`, `priority` (`Priority`), `status` (`SubmissionStatus`), numeric `score Float?`, `@@unique([assignmentId, studentId])`.
6. **`Resource` (`resources`)**: `type` (`ResourceType`), `fileSizeBytes`, `mimeType`, `moduleNumber`, `academicYear`, `status` (`ModerationStatus`), `reviewedById`, `reviewedAt`, `rejectionReason`, `uploadedById`, `uploadDate`.
7. **`Paper` (`papers`)**: Replaces `IaPaper`. `category` (`PaperCategory`), `hasSolution`, `fileSizeBytes`, `mimeType`, `status` (`ModerationStatus`), `uploadedById`, `reviewedById`, `reviewedAt`, `rejectionReason`.
8. **`Announcement` (`announcements`)**: `authorId` FK to `User`, `isUrgent`, `broadcastWhatsApp`, `isPinned`, `expiresAt`, `attachmentName`, `attachmentUrl`, `attachmentPublicId`, `createdAt`.
9. **`DocumentChunk` (`document_chunks`)**: Replaces `DocumentEmbedding`. `resourceId?`, `paperId?`, `subjectCode`, `sourceTitle`, `semester`, `moduleNumber`, `pageNumber`, `chunkIndex`, `content @db.Text`, `tokenCount`, `embedding Unsupported("vector(768)")?` with HNSW index.
10. **`Book` (`books`), `BookCopy` (`book_copies`), `Booking` (`bookings`), `ReminderLog` (`reminder_logs`), `LibrarySettings` (`library_settings`)**: Physical copy barcode tracking (`accessionNumber`), QR pickup tokens, and partial unique index ensuring at most one active booking (`BOOKED`, `COLLECTED`, `OVERDUE`) per `bookCopyId`.
11. **`InternalMarksConfig` (`internal_marks_configs`)**: Singleton configuration (`iaCount`, `iaMaxMarks`, `method`, `failAtOrBelowAverage`, `appliesToLabs`, `updatedAt`).
12. **`AdminAuditLog` (`admin_audit_logs`)**: Tracks admin login, pending user views, approvals, and rejections (`adminId`, `action`, `targetType`, `targetId`, `details`, `ip`, `metadata`, `createdAt`).

---

## 4. Migrations, Scripts, and Tests

- **Migrations (`Backend/prisma/migrations/`)**:
  - `20261128000000_init_schema` & `20261128000001_sync_missing_tables_and_columns`: Include `pgvector` extension, `document_chunks` HNSW index (`vector_cosine_ops`), active-booking partial unique index, `CHECK` constraints (student USN regex `^2JH[0-9]{2}CS[0-9]{3}$`, `semester` 1–8), and `ENABLE ROW LEVEL SECURITY` on all tables.
  - Deploy via `npm run db:deploy` (`prisma migrate deploy`); `db:push` has been removed from `package.json`.
- **Admin Provisioning (`Backend/scripts/create-admin.ts`)**:
  - Run via `npm run admin:create` with `ADMIN_ID`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` (>= 12 chars) in env.
- **Idempotent Seed (`Backend/prisma/seed.ts`)**:
  - Run via `npm run db:seed` with `SEED_DEFAULT_PASSWORD` in env. Upserts 2 approved lecturers, 1 approved librarian, 5 approved students (`2JH24CS001`–`005`), subjects, 10 books with copies (including two featured books with local cover paths), sample resource/paper/announcement/assignment, attendance/IA scores, `LibrarySettings`, and `InternalMarksConfig`. Never creates or modifies `ADMIN` accounts.
- **Marks Calculator & Tests (`Backend/src/services/marks.service.ts`, `marks.service.test.ts`)**:
  - Pure `calculateInternals(ia1, ia2, config)` is covered by the Vitest suite.
- **TypeScript Config (`Backend/tsconfig.json`, `Backend/tsconfig.build.json`)**:
  - `npx tsc --noEmit` checks `src/**/*`, `prisma/**/*.ts`, and `scripts/**/*.ts`; `npm run build` (`tsc -p tsconfig.build.json`) emits only `src/**/*`.
- **Last recorded full validation**:
  - `npx tsc --noEmit` passed; `npm test` passed with 50 tests across 12 files. Re-run these commands after code changes to verify the current checkout.
