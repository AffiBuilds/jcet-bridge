# Schema Redesign & Migration Specification (`SCHEMA_CHANGES.md`)

**Date:** November 27, 2026  
**Scope:** `Backend/prisma/schema.prisma`, Prisma Migration Generation, Seed Script (`seed.ts`), Security & Type-Safe Controller Updates  
**TypeScript Status:** `npx tsc --noEmit` passing with **0 errors** in both `Backend/` and `Frontend/`  

---

## 1. Overview of Changes

The database schema and backend type system have been completely redesigned to transition from loose stringly-typed attributes to strongly-typed Prisma Enums, introduce a full **Library Management System** with physical barcode tracking, merge question papers into a unified **Examination Paper Archive**, add **Document Chunks with pgvector vector embeddings (768 dimensions)**, support **dynamic Internal Marks calculation rules**, and enforce **administrative/invite-code role gating**.

---

## 2. Enums Added (13 New Enums)

All loose string fields representing state, direction, priority, or category have been replaced with PostgreSQL enums:

| Enum Name | Enum Values | Replaces / Role |
| :--- | :--- | :--- |
| `Role` | `STUDENT`, `LECTURER`, `LIBRARIAN`, `ADMIN` | Replaces string `role` on `User`. Defaults to `STUDENT`. |
| `ResourceType` | `LECTURE_NOTES`, `QUESTION_BANK`, `LAB_MANUAL`, `SYLLABUS`, `MODEL_SOLUTION` | Replaces string `type` on `Resource`. |
| `PaperCategory` | `IA_1`, `IA_2`, `IA_3`, `SEMESTER_END` | Categorizes examination papers. Replaces string `iaType`. |
| `Scheme` | `S2018`, `S2021`, `S2022` | Replaces string `scheme` (e.g. `"2022 Scheme"`). |
| `ModerationStatus` | `PENDING`, `APPROVED`, `REJECTED` | Controls approval workflow for uploaded notes and papers. |
| `AttendanceStatus` | `SAFE`, `WARNING`, `CRITICAL` | Replaces lowercase strings (`"safe"`, `"warning"`, `"critical"`). |
| `Trend` | `UP`, `STEADY`, `DOWN` | Replaces lowercase strings (`"up"`, `"steady"`, `"down"`). |
| `Priority` | `HIGH`, `MEDIUM`, `LOW` | Replaces strings (`"High"`, `"Medium"`, `"Low"`). |
| `SubmissionStatus` | `PENDING`, `SUBMITTED`, `GRADED` | Replaces lowercase strings (`"pending"`, `"submitted"`, `"graded"`). |
| `BookingStatus` | `BOOKED`, `COLLECTED`, `RETURNED`, `OVERDUE`, `CANCELLED`, `EXPIRED` | Full lifecycle states for library book reservations. |
| `ReminderType` | `BOOKING_CONFIRMATION`, `PICKUP_CONFIRMATION`, `RETURN_REMINDER`, `OVERDUE_NOTICE` | Types of automated WhatsApp alert dispatches. |
| `ReminderChannel` | `WHATSAPP` | Alert dispatch channels (extensible to SMS/EMAIL). |
| `ReminderStatus` | `PENDING`, `SENT`, `FAILED` | Delivery state tracking for notification queues. |

---

## 3. Models Summary: Added, Changed, and Removed

### A. Removed / Replaced Models
1. **`IaPaper`**: **REMOVED**. Merged into the unified `Paper` model covering both Internal Assessments and Semester-End examinations.
2. **`DocumentEmbedding`**: **REMOVED**. Replaced by `DocumentChunk` with pgvector 768-dimensional vector embedding column (`vector(768)`).

### B. Modified Models

#### 1. `User` (Table: `users`)
* `role`: String -> `Role` enum (default `STUDENT`).
* `verified`: Removed. Replaced with `isApproved Boolean @default(true)` (enforced in application code: true for `STUDENT`, false for `LECTURER`/`LIBRARIAN`).
* `scheme`: Added `Scheme?` (tracks student's VTU syllabus scheme).
* `isActive`: Added `Boolean @default(true)` (allows administrative suspension of accounts).
* `lastLoginAt`: Added `DateTime?` (tracks session activity).
* Added explicit relations for:
  * `assignmentsCreated` (`Assignment[]`)
  * `uploadedResources` and `reviewedResources` (`Resource[]`)
  * `uploadedPapers` and `reviewedPapers` (`Paper[]`)
  * `announcements` (`Announcement[]`)
  * `bookings`, `collectedBookings`, `returnedBookings` (`Booking[]`)
  * `createdInviteCodes` and `usedInviteCode` (`InviteCode[]`)
  * `reminderLogs` (`ReminderLog[]`)

#### 2. `Attendance` (Table: `attendances`)
* `status`: String -> `AttendanceStatus` enum (`SAFE`, `WARNING`, `CRITICAL`).
* Added composite unique constraint: `@@unique([userId, subjectCode])` to prevent duplicate attendance rows for the same student and course.

#### 3. `IaScore` (Table: `ia_scores`)
* `trend`: String -> `Trend` enum (`UP`, `STEADY`, `DOWN`).
* Added composite unique constraint: `@@unique([userId, subjectCode])` to prevent duplicate score ledgers for the same student and course.

#### 4. `Assignment` (Table: `assignments`)
* `priority`: String -> `Priority` enum (`HIGH`, `MEDIUM`, `LOW`).
* `createdById`: Added Foreign Key to `User.id` (`createdBy User`).
* `professor`: Kept as an optional display string fallback (`String?`).

#### 5. `AssignmentSubmission` (Table: `assignment_submissions`)
* `status`: String -> `SubmissionStatus` enum (`PENDING`, `SUBMITTED`, `GRADED`).
* `score`: String (`"24/25"`) -> `Float?` (numeric score). Maximum score is referenced from `Assignment.maxScore`.

#### 6. `Resource` (Table: `resources`)
* `type`: String -> `ResourceType` enum.
* `scheme`: Added `Scheme` enum.
* `moduleNumber`: Added `Int?` (e.g. Module 1 to 5).
* `academicYear`: Added `String?` (e.g. `"2024-25"`).
* `status`: Added `ModerationStatus @default(PENDING)`.
* `reviewedById`: Added `String?` FK to `User.id` (`reviewedBy User?`).
* `reviewedAt`: Added `DateTime?`.
* `rejectionReason`: Added `String?`.
* `fileSize` (String): Removed. Replaced with `fileSizeBytes Int` and `mimeType String`.
* `rating`: **DROPPED** (removed fake rating property).
* Relation: Added cascade relation to `DocumentChunk[]`.

#### 7. `Paper` (Table: `papers`) — *Replaces `IaPaper`*
* `category`: `PaperCategory` enum (`IA_1`, `IA_2`, `IA_3`, `SEMESTER_END`).
* `scheme`: `Scheme` enum (`S2018`, `S2021`, `S2022`).
* `hasSolution`: Renamed from `hasSolutionKey` (`Boolean @default(true)`).
* `fileSizeBytes`: `Int` (replaces string `fileSize`).
* `mimeType`: `String`.
* `status`: `ModerationStatus @default(PENDING)`.
* `uploadedById`: Foreign Key to `User.id` (`uploadedBy User`).
* `reviewedById`: Optional FK to `User.id` (`reviewedBy User?`).
* `reviewedAt`: `DateTime?`.
* `rejectionReason`: `String?`.
* Relation: Added cascade relation to `DocumentChunk[]`.

#### 8. `Announcement` (Table: `announcements`)
* `authorId`: Replaced plain unlinked string `author` with Foreign Key to `User.id` (`author User`).
* `isPinned`: Added `Boolean @default(false)` for sticky campus notices.
* `expiresAt`: Added `DateTime?` for automated notice archiving.
* `attachmentPublicId`: Added `String?` for Cloudinary asset cleanup.

#### 9. `DocumentChunk` (Table: `document_chunks`) — *Replaces `DocumentEmbedding`*
* Vector embedding column: `embedding Unsupported("vector(768)")?` for 768-dimensional text embeddings (e.g., Google `text-embedding-004`).
* Relations: `resourceId` FK (cascade) and `paperId` FK (cascade).
* Metadata fields: `department`, `semester`, `scheme`, `moduleNumber`, `pageNumber`, `chunkIndex`, `content @db.Text`, `tokenCount Int?`.
* Vector Queries: Must be executed via `prisma.$queryRaw` (e.g. `ORDER BY embedding <=> $vector::vector`).

---

### C. Newly Created Models (Library & Institutional Infrastructure)

#### 10. `Book` (Table: `books`)
* Fields: `id`, `isbn` (unique), `title`, `author`, `publisher?`, `edition?`, `category`, `department?`, `description?`, `coverUrl?`, `shelfLocation?`, `createdAt`, `updatedAt`.
* Indexes: `title`, `author`, `category`.
* Relation: `copies BookCopy[]`.

#### 11. `BookCopy` (Table: `book_copies`)
* Fields: `id`, `bookId` FK, `accessionNumber` (unique physical barcode), `isAvailable Boolean @default(true)`, `condition String?`, `createdAt`, `updatedAt`.
* Index: `@@index([bookId, isAvailable])`.
* Relation: `bookings Booking[]`. Availability is derived dynamically from copies rather than manual counters.

#### 12. `Booking` (Table: `bookings`)
* Fields: `id`, `studentId` FK, `bookCopyId` FK, `status BookingStatus @default(BOOKED)`, `qrToken` (unique opaque string for physical scanner pickup), `qrExpiresAt`, `pickupDeadline`, `collectedAt?`, `collectedById?` (librarian FK), `dueDate?`, `returnedAt?`, `returnedById?` (librarian FK), `renewalCount Int @default(0)`, `createdAt`, `updatedAt`.
* Indexes: `studentId`, `status`, `dueDate`, `qrToken`.
* **Custom Raw SQL Partial Unique Index**: One physical book copy can have only **one** active reservation (`status IN ('BOOKED', 'COLLECTED', 'OVERDUE')`) at any time.

#### 13. `ReminderLog` (Table: `reminder_logs`)
* Fields: `id`, `bookingId?` FK, `userId` FK, `type ReminderType`, `channel ReminderChannel`, `scheduledFor DateTime`, `sentAt?`, `status ReminderStatus`, `providerMessageId?`, `errorMessage?`, `createdAt`.
* Indexes: `@@index([status, scheduledFor])` for cron job polling.
* Constraints: `@@unique([bookingId, type, scheduledFor])` preventing duplicate WhatsApp notification sends.

#### 14. `LibrarySettings` (Table: `library_settings`)
* Singleton configuration model.
* Fields: `id`, `loanDays Int @default(14)`, `pickupWindowHours Int @default(24)`, `maxActiveBookingsPerStudent Int @default(3)`, `reminderDaysBeforeDue Int @default(2)`, `maxRenewals Int @default(1)`, `updatedAt`.

#### 15. `InviteCode` (Table: `invite_codes`)
* Secure administrative invite system for privileged accounts.
* Fields: `id`, `code` (unique bcrypt/sha256 hash), `role Role` (`LECTURER` or `LIBRARIAN`), `createdById` FK (admin), `usedById?` (unique FK to registered user), `usedAt?`, `expiresAt`, `createdAt`.
* Prevents self-registration into administrative or faculty roles.

#### 16. `InternalMarksScheme` (Table: `internal_marks_schemes`)
* Dynamic calculation rulebook for VTU Continuous Internal Evaluation (CIE).
* Fields: `id`, `scheme Scheme @unique`, `name String`, `config Json`, `createdAt`, `updatedAt`.
* Seeded with placeholder rules for `S2018`, `S2021`, and `S2022` schemes without requiring database schema migrations when exam rules change.

---

## 4. Files Modified and Summary of Changes

| File | Nature of Changes |
| :--- | :--- |
| [`Backend/prisma/schema.prisma`](file:///d:/JCET-Bridge/Backend/prisma/schema.prisma) | Complete rewrite. Enabled `postgresqlExtensions` (`extensions = [vector]`), declared 13 Enums, redesigned 9 models, added 7 new models. |
| [`Backend/prisma/migrations/20261127000000_init_redesign/migration.sql`](file:///d:/JCET-Bridge/Backend/prisma/migrations/20261127000000_init_redesign/migration.sql) | Generated full SQL migration script including `CREATE EXTENSION IF NOT EXISTS vector`, HNSW vector index (`vector_cosine_ops`), and partial unique index on active `bookings`. |
| [`Backend/prisma/migrations/migration_lock.toml`](file:///d:/JCET-Bridge/Backend/prisma/migrations/migration_lock.toml) | Configured PostgreSQL migration lock. |
| [`Backend/prisma/seed.ts`](file:///d:/JCET-Bridge/Backend/prisma/seed.ts) | Rewrote seed script to be 100% idempotent (using `upsert`). Replaced hardcoded UI passwords with secure environment variable fallbacks. Seeded 1 Admin, 2 Lecturers, 1 Librarian, 5 Students, 10 Books with 25 copies, LibrarySettings, and 3 InternalMarksScheme placeholders. |
| [`Backend/src/config/env.ts`](file:///d:/JCET-Bridge/Backend/src/config/env.ts) | Removed insecure fallback secret. Added runtime validation that throws immediately if `JWT_SECRET` is missing or $< 32$ characters. |
| [`Backend/.env.example`](file:///d:/JCET-Bridge/Backend/.env.example) | Added placeholder and generation hint (`openssl rand -base64 32`) for `JWT_SECRET`. |
| [`Backend/src/middleware/auth.middleware.ts`](file:///d:/JCET-Bridge/Backend/src/middleware/auth.middleware.ts) | Updated `AuthenticatedUser.role` to use Prisma `Role` enum. Updated `requireRole(allowedRoles: Role[])` for strict enum type checking. |
| [`Backend/src/routes/announcements.routes.ts`](file:///d:/JCET-Bridge/Backend/src/routes/announcements.routes.ts) | Updated `requireRole([Role.LECTURER, Role.ADMIN])` using the new `Role` enum. |
| [`Backend/src/controllers/announcements.controller.ts`](file:///d:/JCET-Bridge/Backend/src/controllers/announcements.controller.ts) | Set `authorId` strictly from JWT `req.user.userId`. Included `author: { select: { name: true } }` in queries. |
| [`Backend/src/controllers/auth.controller.ts`](file:///d:/JCET-Bridge/Backend/src/controllers/auth.controller.ts) | In `registerUser`: Ignored any role passed in `req.body`, strictly assigning `Role.STUDENT`. Replaced `verified` with `isApproved` and `isActive`. In `loginUser`: Added checks for `isActive` and `isApproved`, and updated `lastLoginAt`. |
| [`Backend/src/controllers/assignments.controller.ts`](file:///d:/JCET-Bridge/Backend/src/controllers/assignments.controller.ts) | Updated submission status to `SubmissionStatus.SUBMITTED` enum. Handled numeric float `score` and assignment creator relation. |
| [`Backend/src/controllers/academics.controller.ts`](file:///d:/JCET-Bridge/Backend/src/controllers/academics.controller.ts) | Updated attendance status aggregation to return `AttendanceStatus.SAFE`, `AttendanceStatus.WARNING`, or `AttendanceStatus.CRITICAL`. |
| [`Backend/src/controllers/resources.controller.ts`](file:///d:/JCET-Bridge/Backend/src/controllers/resources.controller.ts) | Handled `ResourceType` and `Scheme` query filters. Replaced `fileSize` string with `fileSizeBytes` and `mimeType`. Dropped fake `rating`. Pointed `getIaPapers` to the new unified `Paper` model. |
| [`Backend/src/services/rag.service.ts`](file:///d:/JCET-Bridge/Backend/src/services/rag.service.ts) | Updated context retrieval to query `DocumentChunk` and read `content` property. Added documentation on using `prisma.$queryRaw` for vector distance search. |

---

## 5. Breaking Changes to API Responses

The following response properties have changed compared to the legacy mock schema:

1. **Enum Casing (UPPERCASE):**
   * Attendance status: Now returns `"SAFE"`, `"WARNING"`, `"CRITICAL"` (formerly lowercase `"safe"`).
   * IA trend: Now returns `"UP"`, `"STEADY"`, `"DOWN"` (formerly lowercase `"up"`).
   * User role: Now returns `"STUDENT"`, `"LECTURER"`, `"LIBRARIAN"`, `"ADMIN"` (formerly `"student"`, `"faculty"`).
   * Assignment priority: Now returns `"HIGH"`, `"MEDIUM"`, `"LOW"` (formerly title case `"High"`).
   * Submission status: Now returns `"PENDING"`, `"SUBMITTED"`, `"GRADED"` (formerly lowercase `"submitted"`).
2. **Numeric Scores:**
   * `AssignmentSubmission.score`: Now returned as a nullable floating-point number (e.g. `24.0` or `null`) instead of a formatted string like `"24/25"`. The maximum marks are provided in `maxScore` (e.g. `25`).
3. **Dropped `rating` from Academic Resources:**
   * `Resource.rating` has been removed from the database and API responses.
4. **Binary File Sizing:**
   * `Resource` and `Paper` objects now return `fileSizeBytes: number` (bytes) and `mimeType: string`, while computing human-friendly strings like `"4.8 MB"`.
5. **Paper Archive Categorization:**
   * Examination papers are now accessed with `category` (`IA_1`, `IA_2`, `IA_3`, `SEMESTER_END`) and scheme (`S2018`, `S2021`, `S2022`). The response includes `hasSolution: boolean` (formerly `hasSolutionKey`).

---

## 6. What the Frontend Will Need to Update Later

When the frontend is connected to the live backend, the following updates will be required:

1. **TypeScript Interfaces (`Frontend/src/types/index.ts`):**
   * Update string union types to match uppercase Enums (`Role`, `ResourceType`, `PaperCategory`, `Scheme`, `AttendanceStatus`, `Priority`, `SubmissionStatus`).
   * Update `Assignment` interface: `score?: number | null`.
   * Remove `rating` from `AcademicResource`.
2. **Attendance Ledger (`TrackRecordView.tsx` & `DashboardHome.tsx`):**
   * Adjust status badges to check for `'SAFE'`, `'WARNING'`, `'CRITICAL'`.
3. **Theme & Role Guarding (`AuthContext.tsx` & `ProtectedRoute.tsx`):**
   * Read `user.role` and render role-specific navigation for `STUDENT`, `LECTURER`, and `LIBRARIAN`.
4. **Library & QR Pickup Views:**
   * Build the Library catalog view with search and "Book Copy" flow.
   * Add a QR code rendering component (`qrcode.react`) on the student reservation pass.
   * Add a camera-based scanner (`html5-qrcode`) on the Librarian portal to hit the verification endpoint.

---

## 7. Database Migration Execution Guide

Because no live PostgreSQL instance was connected during this task (`connection to localhost:5432 failed`), the migration has been prepared in `Backend/prisma/migrations/20261127000000_init_redesign/migration.sql`.

### Once your PostgreSQL database is reachable:

1. Ensure your PostgreSQL instance has `pgvector` installed (standard on [Neon.tech](https://neon.tech), [Supabase](https://supabase.com), or via `apt install postgresql-16-pgvector` / Docker `pgvector/pgvector:pg16`).
2. Update `DATABASE_URL` in [`Backend/.env`](file:///d:/JCET-Bridge/Backend/.env):
   ```env
   DATABASE_URL="postgresql://<username>:<password>@<host>:<port>/<database>?schema=public"
   ```
3. Run the migration:
   ```powershell
   cd d:\JCET-Bridge\Backend
   npx prisma migrate deploy
   ```
4. Run the seed script to populate starter users, books, and calculation rules:
   ```powershell
   npm run db:seed
   ```
