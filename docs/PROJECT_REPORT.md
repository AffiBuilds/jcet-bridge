# JCET-Bridge Project Report

**Repository:** `AffiBuilds/jcet-bridge`  
**Scope:** Computer Science and Engineering (CSE), VTU 2022 scheme, Jain College of Engineering and Technology (JCET), Hubballi.  
**Evidence basis:** Repository documentation and source files cited below; 42 opened and visually inspected screenshots. Copies are embedded from `docs/images/` so the Markdown and PDF display them; the user's source folder remains unchanged. The report copies redact the QR credential and visible student identity/phone fields.

## 1. Executive Summary, Problem, Objectives, and Scope

### Executive summary

JCET-Bridge is a role-aware web portal for academic resources, assessment papers, assignments, notices, student IA score viewing, an academic calendar, a library catalogue and booking workflow, and a Gemini-backed study assistant. It comprises a React/TypeScript frontend and an Express/TypeScript backend, with Prisma/PostgreSQL persistence. The repository's institutional constants scope the application to JCET CSE and the VTU 2022 scheme ([Backend/src/config/constants.ts](../Backend/src/config/constants.ts)).

### Problem and objectives

The project brings together department workflows that otherwise require separate channels: finding reviewed course files, submitting coursework, reading notices, checking IA scores, viewing published calendar dates, and managing physical library copies. It aims to:

- Provide separate student, lecturer, librarian, and administrator access paths.
- Validate institutional identity and staff registration codes.
- Allow users to browse study resources and papers while keeping student uploads in a lecturer moderation queue.
- Support assignment creation/submission, announcements, and student IA score retrieval.
- Provide role-specific library operations, expiring QR pickup credentials, live booking events, and optional WhatsApp reminders.
- Answer questions from approved, ingested course documents and expose source references.
- Publish typed calendar events with semester/category filtering, an ICS download, and Google Calendar template links.

These are descriptions of code present in the repository, not claims that a deployed instance or external integration was exercised.

### Scope

The declared scope is JCET Hubballi CSE, VTU 2022 scheme. The student USN validator is constrained by a CSE-specific pattern and the subject records carry semester and category fields. The published calendar dataset in code covers odd semesters 1, 3, and 5 for academic year 2026–27. The report distinguishes live application paths from static marketing-page examples and identifies code/schema remnants and unverified deployment behavior.

## 2. Roles, Access, and Identity Rules

| Role | Registration and approval | Main access boundary |
|---|---|---|
| Student | Registration checks the CSE USN pattern and requires semester 1–8; student accounts are approved automatically. | Student routes include library, AI, track record, resources, papers, announcements, and assignments. |
| Lecturer | Registration checks the configured lecturer ID pattern and a staff access code; account remains unapproved until an admin approves it. | Can publish resources/papers, create assignments and announcements, and access moderation. |
| Librarian | Registration checks the configured librarian ID pattern and a separate librarian access code; the backend currently creates the account approved. | Librarian workspace contains bookings, scan, catalogue, and library settings. |
| Admin | No admin signup through the normal register endpoint. Admin ID format and login are handled separately. | Admin-only approval dashboard and endpoints. |

Identity and registration validation live in [Backend/src/config/identity.ts](../Backend/src/config/identity.ts). The default lecturer and librarian ID regexes are explicitly marked placeholders in [Backend/src/config/env.ts](../Backend/src/config/env.ts); production formats therefore require institutional confirmation. Signup codes are SHA-256-digested and compared with `timingSafeEqual`; the expected code values are not reproduced here. Passwords are hashed with bcrypt in [Backend/src/controllers/auth.controller.ts](../Backend/src/controllers/auth.controller.ts).

Normal-user JWTs are signed with the user secret and audience `user`; [Backend/src/middleware/auth.middleware.ts](../Backend/src/middleware/auth.middleware.ts) rejects admin tokens and applies role checks. Admin login is a separate endpoint, secret, and audience (`admin`), with a two-hour token expiry. Admin approval/rejection actions are recorded through `AdminAuditLog` in [Backend/src/controllers/admin.controller.ts](../Backend/src/controllers/admin.controller.ts). The frontend stores the normal token in local storage and the admin token in session storage; see [Frontend/src/services/api.ts](../Frontend/src/services/api.ts) and [Frontend/src/context/AuthContext.tsx](../Frontend/src/context/AuthContext.tsx).

The browser guards in [Frontend/src/components/ProtectedRoute.tsx](../Frontend/src/components/ProtectedRoute.tsx) are navigation controls, not a substitute for backend authorization. API routes independently require authentication and, where needed, a role. Notable route distinctions: `/dashboard` is available to authenticated non-admin users; calendar, settings, resources, papers, announcements, and AI routes do not all have narrower frontend role wrappers; backend role checks still apply to mutations. The librarian workspace has a dedicated role guard.

The signup page presents a WhatsApp-consent checkbox for students and lecturers and includes `whatsappAlertsEnabled` in its request construction ([Frontend/src/pages/SignupPage.tsx](../Frontend/src/pages/SignupPage.tsx)). The server-side registration schema and user-create payload in [Backend/src/config/identity.ts](../Backend/src/config/identity.ts) and [Backend/src/controllers/auth.controller.ts](../Backend/src/controllers/auth.controller.ts) do not consume that field; the database model defaults the flag to true. This UI/backend mismatch is recorded as a limitation in Section 11, not treated as verified consent persistence.

## 3. Architecture and Request Flows

### Components

![JCET-Bridge system architecture: frontend, API and realtime server, PostgreSQL, worker, integrations, and Google Calendar link](architecture-overview.png)

The backend creates the HTTP server and initializes Socket.IO before registering Express middleware. Prisma and the external integrations are configured in [Backend/src/config/db.ts](../Backend/src/config/db.ts), [Backend/src/config/socket.ts](../Backend/src/config/socket.ts), [Backend/src/services/storage.service.ts](../Backend/src/services/storage.service.ts), and [Backend/src/services/gemini.client.ts](../Backend/src/services/gemini.client.ts). The calendar link is a generated browser URL; the server does not call the Google Calendar API.

### HTTP middleware order

`Backend/src/app.ts` establishes the following order: create the Express/HTTP servers; initialize Socket.IO; Helmet; compression; performance timing; CORS; JSON and URL-encoded body parsers; global `/api` rate limiter; mount `/api` routes; register the root `GET /`; 404 handler; centralized error handler. On successful server listen, the library worker is started. Upload endpoints add route-local authentication, role authorization, upload rate limiting, multipart parsing and file validation before the controller; see [Backend/src/middleware/upload.middleware.ts](../Backend/src/middleware/upload.middleware.ts).

### User and administrator token flow

```mermaid
sequenceDiagram
  participant B as Browser
  participant U as User auth API
  participant A as Admin auth API
  participant M as API middleware
  B->>U: POST /api/auth/login
  U-->>B: user JWT (audience user)
  B->>M: Bearer user JWT
  M->>M: Verify JWT_SECRET, audience user, optional role
  B->>A: POST /api/admin/auth/login
  A-->>B: admin JWT (audience admin, two-hour expiry)
  B->>M: Bearer admin JWT
  M->>M: Verify ADMIN_JWT_SECRET, audience admin, ADMIN role
```

The user and admin client methods select separate token stores and authorization headers in [Frontend/src/services/api.ts](../Frontend/src/services/api.ts). The API verifies audience and secret independently in [Backend/src/middleware/auth.middleware.ts](../Backend/src/middleware/auth.middleware.ts); user JWTs cannot pass the admin guard and admin JWTs cannot pass the normal user guard. Admin approval work uses [Backend/src/controllers/admin.controller.ts](../Backend/src/controllers/admin.controller.ts).

### AI ingestion and chat

```mermaid
flowchart TD
  Approved[Approved resource or paper] -->|manual ingest command| Script[Backend/scripts/ingest-documents.ts]
  Script --> Download[Download PDF from Cloudinary]
  Download --> Extract[Extract page text; transcribe sparse pages with Gemini]
  Extract --> Chunk[Page-bounded chunks, target about 400 estimated tokens, 50-token overlap]
  Chunk --> Embed[768-dimensional Gemini document embeddings]
  Embed --> Store[(DocumentChunk rows and pgvector)]
  User[Authenticated user question] --> Chat[POST /api/ai/chat]
  Chat --> Limits[Question validation and per-user limits]
  Limits --> Query[Embed query and retrieve approved chunks]
  Query -->|no qualifying chunks| Empty[Fixed no-context response]
  Query -->|up to six qualifying chunks| Model[Gemini answer constrained to references]
  Model --> Result[Answer and source metadata]
```

Ingestion is a separate script, not an automatic side effect of upload or moderation. It currently accepts approved resource/paper PDFs; it extracts text, sends sparse pages for Gemini transcription, chunks per page, creates document embeddings, and writes chunk rows. Chat validates the request, embeds the question, filters retrieval to approved parents, applies the configured similarity threshold, and returns at most six chunks to the answer prompt. If no chunks qualify, the service returns a fixed response without calling the chat model. See [Backend/scripts/ingest-documents.ts](../Backend/scripts/ingest-documents.ts), [Backend/src/services/text-extraction.service.ts](../Backend/src/services/text-extraction.service.ts), [Backend/src/services/chunking.service.ts](../Backend/src/services/chunking.service.ts), [Backend/src/services/embedding.service.ts](../Backend/src/services/embedding.service.ts), [Backend/src/services/rag.service.ts](../Backend/src/services/rag.service.ts), and [Backend/src/routes/rag.routes.ts](../Backend/src/routes/rag.routes.ts).

### Library booking and QR pickup

```mermaid
sequenceDiagram
  participant S as Student browser
  participant API as Library API
  participant DB as PostgreSQL
  participant L as Librarian browser
  S->>API: POST /api/library/bookings {bookId}
  API->>DB: Serializable transaction: validate student, limits and copy; reserve copy; create booking and random QR token
  API-->>S: Booking record
  S->>API: GET /api/library/bookings/:id/qr
  API-->>S: Token and expiry (only for this student's active booking)
  S->>L: Show QR at library desk
  L->>API: POST /api/library/scan {token}
  API-->>L: Verify active, unexpired booking details
  L->>API: POST /api/library/bookings/:id/collect after confirmation
  API->>DB: Mark collected; calculate due date; schedule eligible reminders
  API-->>S: library:booking-updated Socket.IO event
```

The student UI requests the QR token only when opening the modal; the token is held in component memory and rendered by `qrcode.react`. The librarian camera decodes it with `@zxing/browser`, then the workspace asks for a separate handover confirmation. The scan step verifies but does not itself collect the book. Booking and status transitions are implemented in [Backend/src/services/booking.service.ts](../Backend/src/services/booking.service.ts), controllers and schemas in [Backend/src/controllers/library.controller.ts](../Backend/src/controllers/library.controller.ts), and role-specific paths in [Backend/src/routes/library.routes.ts](../Backend/src/routes/library.routes.ts).

### Socket.IO events

The Socket.IO handshake accepts a normal user token, verifies audience `user`, rejects an admin role, places each connection in `user:<id>`, and additionally joins librarians to `role:librarian`. `library:booking-created` is emitted to librarians; `library:booking-updated` is emitted to librarians and the affected student's room. Booking events are produced by [Backend/src/services/library.events.ts](../Backend/src/services/library.events.ts) and [Backend/src/config/socket.ts](../Backend/src/config/socket.ts). The frontend subscribes in [Frontend/src/services/socket.ts](../Frontend/src/services/socket.ts), with library pages reloading or reconciling booking state.

The announcement controller also emits `new_announcement` globally when Socket.IO is initialized. The checked-in announcement page loads announcements through REST; a live `new_announcement` subscription is not shown in that page's source.

### Background worker

```mermaid
flowchart TD
  Listen[HTTP server listen callback] --> Timer[Start interval from REMINDER_WORKER_INTERVAL_SECONDS]
  Timer --> Tick[runLibraryWorkerTick; skip overlapping local tick]
  Tick --> Expire[Expire pending pickup bookings and release copies]
  Tick --> Overdue[Mark collected loans overdue]
  Tick --> Reminders[Dispatch due reminder rows if WhatsApp enabled]
  Expire --> Events[Emit booking-updated events]
  Overdue --> Events
  Reminders --> Meta[Meta WhatsApp template endpoint]
```

The worker performs bounded expiry/overdue batches, then dispatches due reminders. Reminder scheduling and delivery respect the global WhatsApp switch and recipient opt-in; each run caps reminders and applies an in-process recipient throttle. The overlap guard and throttle are process-local. The worker's source explicitly assumes a single server instance and does not implement a distributed lock. See [Backend/src/jobs/library.worker.ts](../Backend/src/jobs/library.worker.ts), [Backend/src/services/reminder-scheduler.service.ts](../Backend/src/services/reminder-scheduler.service.ts), and [Backend/src/services/reminder-dispatcher.service.ts](../Backend/src/services/reminder-dispatcher.service.ts).

### Academic calendar data flow

The typed records in [Backend/src/data/academic-calendar.data.ts](../Backend/src/data/academic-calendar.data.ts) are combined with events derived from each semester schedule. Authenticated API handlers filter that in-memory dataset, return JSON, generate an all-day ICS file, or return a Google Calendar template URL. [Frontend/src/pages/AcademicCalendarView.tsx](../Frontend/src/pages/AcademicCalendarView.tsx) renders the board, filters, and schedule panel; [Frontend/src/pages/DashboardHome.tsx](../Frontend/src/pages/DashboardHome.tsx) renders the “Upcoming dates” card. Calendar data is not loaded from a database at runtime.

## 4. Technology Stack

Versions below are the declared semver ranges in each manifest, not runtime-resolved lockfile versions.

| Area | Technologies and declared versions |
|---|---|
| Frontend runtime and routing | React `^19.0.1`, React DOM `^19.0.1`, React Router DOM `^7.18.5` |
| Frontend build and language | Vite `^8.3.0`, TypeScript `^7.0.2`, `@vitejs/plugin-react` `^6.1.1` |
| Frontend UI | Tailwind CSS and Vite plugin `^4.3.3`, Motion `^12.23.24`, Lucide React `^0.546.0` |
| Frontend realtime, QR, and scanning | Socket.IO client `^4.8.4`, `qrcode.react` `^4.2.0`, `@zxing/browser` `^0.2.1` |
| Backend runtime and API | Node.js/TypeScript ES modules, Express `^4.21.2` |
| Backend persistence | PostgreSQL, Prisma and `@prisma/client` `^6.19.3`; schema enables the PostgreSQL `vector` extension |
| Backend validation and security middleware | Zod `^4.6.7`, Helmet `^8.0.0`, CORS `^2.8.5`, compression `^1.7.5`, `express-rate-limit` `^7.5.0` |
| Backend auth and upload | `jsonwebtoken` `^9.0.2`, `bcryptjs` `^2.4.3`, Multer `^2.5.0`, `file-type` `^22.3.0` |
| Backend integrations | Cloudinary `^2.11.0`, `@google/genai` `^3.7.0`, Socket.IO `^4.8.1` |
| Backend document processing and configuration | `pdf-parse` `^2.4.5`, `dotenv` `^16.4.7`, `csv-parse` `^7.0.3` |
| Backend development/test | TypeScript `^5.7.2`, `tsx` `^4.19.2`, Vitest `^5.1.2` |

The backend manifest's test command is `vitest run`; the frontend manifest's lint script is a TypeScript `--noEmit` check. The focused backend calendar-data test was run after correcting the commencement date; the frontend check and broader test suite were not run. See [Frontend/package.json](../Frontend/package.json) and [Backend/package.json](../Backend/package.json). The manifests do not pin a Node.js engine version or a PostgreSQL server version.

## 5. Data Model

The Prisma schema declares 17 models and 11 enums. Unless noted, IDs use CUID defaults, timestamps use Prisma defaults/updates, and relations are foreign keys as shown in [Backend/prisma/schema.prisma](../Backend/prisma/schema.prisma). The `Attendance` model and `AttendanceStatus` enum remain schema artifacts but have no runtime feature caller; `InternalMarksConfig` is also declared but no runtime reader was found.

| Model | Purpose, key fields, relations, and constraints |
|---|---|
| `AdminAuditLog` | Admin actions; `adminId`, action, target metadata, IP, JSON metadata, timestamp. Belongs to `User` via a named relation with cascade delete; indexed by admin and timestamp. |
| `User` | Identity, role, credentials, profile, approval and WhatsApp preference fields. `idNumber` and email are unique; optional self-relation records approver; relations to academic, content, library, reminder, and audit records. |
| `Subject` | CSE subject catalogue; code primary key, semester, category, lab and IA-calculator flags, optional credits; semester index. Content models store subject code/name/semester values but schema does not declare a `Subject` relation. |
| `Attendance` **(unused)** | Attendance counts, percentage, status, user and subject-code fields. User FK cascades; unique per `(userId, subjectCode)`; the subject code is not an FK. Present in the initial migration. |
| `IaScore` | Student IA-1/IA-2 values and subject code. User FK cascades; unique per `(userId, subjectCode)` and indexed by user and subject code. |
| `Assignment` | Lecturer coursework: title, subject code/name, due date, priority, max score, description, attachment metadata, creator. Creator FK cascades; indexes on subject, due date, creator. |
| `AssignmentSubmission` | A student's uploaded file, status, score, feedback, and timestamp for an assignment. Assignment and student FKs cascade; unique per `(assignmentId, studentId)`. |
| `Resource` | Course resource metadata, storage URL/public ID, format/size, module/year, moderation fields, uploader and reviewer. Uploader FK cascades; optional reviewer relation; related `DocumentChunk` rows; indexes on subject, status, semester. |
| `Paper` | IA/semester paper metadata, file data, solution flag, moderation status, uploader/reviewer, timestamps. Uploader FK cascades; optional reviewer; related chunks; indexes on subject, category, status, semester. |
| `Announcement` | Notice title/category/content, urgency/pinning, optional expiry/attachment, author. Author FK cascades; indexes on category, creation time, author. |
| `DocumentChunk` | RAG source text, subject/semester/module/page, chunk index and token estimate; optional resource or paper relation with cascade delete; `embedding` is PostgreSQL `vector(768)` with an HNSW index. Schema permits both parent IDs to be nullable; ingestion writes a resource or paper parent. |
| `Book` | Catalogue-level ISBN, title, author, publisher/edition/category/cover/shelf fields. ISBN unique; indexes on title, author, category; owns copies. |
| `BookCopy` | Physical copy identified by unique accession number, availability and optional condition; belongs to a book with cascade delete; index on `(bookId, isAvailable)`. |
| `Booking` | Student reservation and loan lifecycle: status, unique QR token/expiry, pickup deadline, collection/due/return fields, librarian references, renewal count. Relations to student, copy, optional collecting/returning users, and reminders; indexes on student, status, due date. Initial migration adds a partial unique index limiting each copy to one active booking in `BOOKED`, `COLLECTED`, or `OVERDUE` status. |
| `ReminderLog` | Scheduled/delivered/failed reminder data and provider message identifier. Optional booking and required user relations cascade; unique on `(bookingId, type, scheduledFor)` and indexed by status/scheduled time. |
| `LibrarySettings` | Library loan, pickup, active-booking, reminder and renewal limits. The service upserts the row under the `singleton` ID; defaults are declared in the model. |
| `InternalMarksConfig` **(no runtime caller found)** | Potential IA policy configuration (`iaCount`, max marks, method, fail threshold, lab flag); no relation or runtime consumer was found in the reviewed source. |

### Enums

`Role`, `ResourceType`, `PaperCategory`, `ModerationStatus`, `AttendanceStatus` **(schema/migration only)**, `Priority`, `SubmissionStatus`, `BookingStatus`, `ReminderType`, `ReminderStatus`, and `SubjectCategory`.

### Entity relationships

```mermaid
erDiagram
  User ||--o{ AdminAuditLog : audits
  User ||--o{ Attendance : "unused records"
  User ||--o{ IaScore : owns
  User ||--o{ Assignment : creates
  User ||--o{ AssignmentSubmission : submits
  Assignment ||--o{ AssignmentSubmission : receives
  User ||--o{ Resource : uploads
  User ||--o{ Resource : reviews
  User ||--o{ Paper : uploads
  User ||--o{ Paper : reviews
  User ||--o{ Announcement : authors
  Resource ||--o{ DocumentChunk : indexes
  Paper ||--o{ DocumentChunk : indexes
  Book ||--o{ BookCopy : has
  BookCopy ||--o{ Booking : reserved_as
  User ||--o{ Booking : books
  User ||--o{ Booking : collects
  User ||--o{ Booking : returns
  Booking ||--o{ ReminderLog : schedules
  User ||--o{ ReminderLog : receives
```

The initial and follow-up migrations include PostgreSQL row-level-security enablement statements. A search of the migrations did not find `CREATE POLICY` statements; the presence and effect of RLS policies or the database connection role's bypass behavior were not otherwise verified. The schema and migration are documented separately: [Backend/prisma/schema.prisma](../Backend/prisma/schema.prisma), [initial migration](../Backend/prisma/migrations/20261128000000_init_schema/migration.sql), and [follow-up migration](../Backend/prisma/migrations/20261128000001_sync_missing_tables_and_columns/migration.sql).

## 6. Screen-by-Screen Walkthrough

The route and behavior descriptions below are matched to the inspected frontend and backend files, not inferred from screenshot filenames alone. Screenshots are embedded using relative paths into `docs/images/` for Markdown and PDF display; the original image folder is untouched. The report copy of the QR-modal screenshot masks the scannable booking credential. Student identity and phone fields are also redacted in report copies.

### Shared request and presentation behavior

Dashboard pages render under `DashboardLayout`, which provides the responsive `Sidebar`, `Header`, and a shared search query. `ThemeProvider` persists light/dark choice in browser storage; screenshots marked dark/light are theme variants of the same view. `AuthProvider` restores a user session through `/api/auth/me`, and protected routes show a loading fallback, redirect anonymous users, and constrain selected routes by role. API calls in `Frontend/src/services/api.ts` attach the appropriate bearer token and turn non-success HTTP responses into `ApiError`.

### Workflow traces

Each screenshot below is followed by its access rule, user action sequence, API/backend path, data or integration use, and resulting UI behavior. Shared authentication, theme, loading and error behavior is summarized above.

### Screenshot walkthrough index

Each image is followed by its workflow, route access, source paths, endpoints, and the data or integrations used by that screen:

- ![landing-ai-companion.png](images/landing-ai-companion.png) — `/`; static example chat and citation card, not a live AI request.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `Frontend/src/pages/LandingPage.tsx`; `Frontend/src/components/landing/AiCompanionSection.tsx`, `MotionPrimitives.tsx`; `Frontend/src/content/landingContent.ts`; `Frontend/src/context/ThemeContext.tsx`, `AuthContext.tsx`; `Frontend/src/index.css`; HTTP: None; sample; backend: None; persistent data/integrations: `AI_COMPANION_CONTENT` in `landingContent.ts`; no external service.
- ![landing-announcements-preview.png](images/landing-announcements-preview.png) — `/`; static composer-to-feed illustration, not a published announcement.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/AnnouncementsSection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`, `AuthContext.tsx`; `index.css`; HTTP: None; sample; backend: None; persistent data/integrations: `ANNOUNCEMENTS_SECTION_CONTENT`; no external service.
- ![landing-cta-footer.png](images/landing-cta-footer.png) — `/`; signup/login/dashboard links and in-page footer navigation.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/FinalCtaFooter.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`, `AuthContext.tsx`; `index.css`; HTTP: None; CTA is navigation; backend: None; persistent data/integrations: `FINAL_CTA_CONTENT`, `FOOTER_CONTENT`; no external service.
- ![landing-features-grid.png](images/landing-features-grid.png) — `/`; static feature cards; the small marks calculator is local sample state, not the backend marks service.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/BentoGridSection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`; `index.css`; HTTP: None; sample/calculator is local state; backend: None; persistent data/integrations: `BENTO_CONTENT`; no external service.
- ![landing-hero-dark-theme.png](images/landing-hero-dark-theme.png) and ![landing-hero-light-theme.png](images/landing-hero-light-theme.png) — `/`; same hero and animated sample workspace in two themes; pause/resume is local, CTA links are live navigation.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/HeroSection.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`, `AuthContext.tsx`; `index.css`; HTTP: None; CTA links only; backend: None; persistent data/integrations: `HERO_CONTENT`; no external service.
- ![landing-how-it-works.png](images/landing-how-it-works.png) — `/`; static three-step explanatory section.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/HowItWorksSection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`; `index.css`; HTTP: None; explanatory copy; backend: None; persistent data/integrations: `HOW_IT_WORKS_CONTENT`; no external service.
- ![landing-integrations.png](images/landing-integrations.png) — `/`; status labels and feature descriptions; calendar links/ICS are live elsewhere, WhatsApp is optional and disabled by default.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/WorksWithSection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`; `index.css`; HTTP: None; explanatory copy; backend: None; persistent data/integrations: `WORKS_WITH_CONTENT`; no external call.
- ![landing-meet-section.png](images/landing-meet-section.png) — `/`; static institutional introduction.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/MeetSection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`; `index.css`; HTTP: None; backend: None; persistent data/integrations: `MEET_CONTENT`; no external service.
- ![landing-roles-lecturers.png](images/landing-roles-lecturers.png), ![landing-roles-librarians.png](images/landing-roles-librarians.png), and ![landing-roles-students.png](images/landing-roles-students.png) — `/`; interactive role tabs with local sample descriptions, not role-specific API results.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/RolesSection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`; `index.css`; HTTP: None; tabs are local; backend: None; persistent data/integrations: `ROLES_CONTENT`; no external service.
- ![landing-security.png](images/landing-security.png) — `/`; static security claims; authoritative implementation details and unverified items are distinguished in Section 11.
  - **Workflow (public; `/`).** `LandingPage` lazily renders the section component and local copy from `landingContent.ts`; animation, role tabs, calculator and sample panels are client-side only. CTA links navigate to login, signup or the dashboard; no API request backs these screenshots.
  - **Code path and data.** Frontend: `LandingPage.tsx`; `components/landing/SecuritySection.tsx`, `MotionPrimitives.tsx`; `content/landingContent.ts`; `context/ThemeContext.tsx`; `index.css`; HTTP: None; copy only; backend: None; persistent data/integrations: `SECURITY_CONTENT`; no external service.
- ![lecturer-announcements-compose.png](images/lecturer-announcements-compose.png) — `/dashboard/announcements`; lecturer compose/publish flow.
  - **Workflow (authenticated lecturer to publish; authenticated users to read; route /dashboard/announcements).** `AnnouncementsView` loads `GET /api/announcements`; lecturer submit calls `POST /api/announcements`. The controller validates and writes `Announcement`, emits `new_announcement` through Socket.IO, and returns the created item; the page refreshes its feed and shows success/error feedback.
  - **Code path and data.** Frontend: `pages/AnnouncementsView.tsx`, `DashboardLayout.tsx`; `components/Modal.tsx`, `ui/{Badge,Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/{api,socket}.ts`; `types/api.ts`; `index.css`; HTTP: `GET, POST /api/announcements`; backend: `routes/announcements.routes.ts`, `controllers/announcements.controller.ts`, `config/socket.ts`; persistent data/integrations: `Announcement`, `User`; Socket.IO `new_announcement`.
- ![lecturer-assignments-create.png](images/lecturer-assignments-create.png) — `/dashboard/assignments`; create coursework and optional attachment.
  - **Workflow (authenticated lecturer to create; students to view/submit; route /dashboard/assignments).** `AssignmentsView` loads assignments and subjects. Lecturer submit calls `POST /api/assignments`; route role checks and file validation precede the controller, which validates the subject, stores an optional attachment and creates `Assignment`. The page reloads the list and shows the new assignment or an error.
  - **Code path and data.** Frontend: `pages/AssignmentsView.tsx`, `DashboardLayout.tsx`; `components/uploads/UploadFileField.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET, POST /api/assignments`; backend: `routes/assignments.routes.ts`, `controllers/assignments.controller.ts`, `middleware/{auth,upload,traffic}.middleware.ts`, `services/storage.service.ts`; persistent data/integrations: `Assignment`, `Subject`; Cloudinary.
- ![lecturer-dashboard.png](images/lecturer-dashboard.png) — `/dashboard`; lecturer dashboard, upcoming dates, notices and role-filtered quick links.
  - **Workflow (authenticated lecturer; route /dashboard).** `DashboardHome` requests announcements and typed calendar data (not student IA scores); responses populate the lecturer home cards and upcoming dates. The page uses the shared dashboard loading, retry/error and empty states.
  - **Code path and data.** Frontend: `pages/{DashboardHome,DashboardLayout}.tsx`; `components/{Header,Sidebar}.tsx`, `components/ui/{Badge,Button,Card,EmptyState,Skeleton,StatusPill}.tsx`; `config/navigation.ts`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `utils/academicCalendar.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/announcements`, `GET /api/calendar/academic`; backend: `routes/{announcements,calendar}.routes.ts`, corresponding controllers, `data/academic-calendar.data.ts`; persistent data/integrations: `Announcement`, typed calendar data; no external service.
- ![lecturer-moderation-empty.png](images/lecturer-moderation-empty.png) — `/dashboard/moderation`; empty queue state, with approve/reject actions when records exist.
  - **Workflow (authenticated lecturer; route /dashboard/moderation).** `ModerationView` loads pending resources/papers, then approve/reject calls `POST /api/moderation/:kind/:id/{approve,reject}`. Lecturer authorization and reason/kind validation precede the controller update; approved content is queued for ingestion. The page removes a handled item and shows loading, empty, busy or error feedback.
  - **Code path and data.** Frontend: `pages/ModerationView.tsx`, `DashboardLayout.tsx`; `components/Modal.tsx`, `components/ui/{Button,Card,EmptyState,Skeleton,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/moderation/pending`; `POST /api/moderation/:kind/:id/{approve,reject}`; backend: `routes/moderation.routes.ts`, `controllers/moderation.controller.ts`; persistent data/integrations: `Resource`, `Paper`, `DocumentChunk`, `User`; no external service.
- ![lecturer-upload-resource.png](images/lecturer-upload-resource.png) — `/dashboard/resources/upload`; lecturer resource form.
  - **Workflow (authenticated lecturer; route /dashboard/resources/upload).** `ResourceUploadView` loads subjects then submits multipart `POST /api/resources`. The route checks role, rate limit, file signature and metadata before the controller uploads to Cloudinary and creates an approved `Resource`; the form resets and reports success or failure.
  - **Code path and data.** Frontend: `pages/ResourceUploadView.tsx`, `DashboardLayout.tsx`; `components/uploads/UploadFileField.tsx`, `components/ui/{Button,Card,Input,Select,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/subjects`; `POST /api/resources`; backend: `routes/{subjects,resources}.routes.ts`, `controllers/{subjects,resources}.controller.ts`, `middleware/upload.middleware.ts`, `services/storage.service.ts`; persistent data/integrations: `Subject`, `Resource`; Cloudinary.
- ![librarian-bookings-desk.png](images/librarian-bookings-desk.png) — `/dashboard/librarian/bookings`; status/search/pagination, confirm collection, and record return.
  - **Workflow (authenticated librarian; route /dashboard/librarian/bookings).** `LibrarianBookingsView` loads and filters `GET /api/library/bookings`; confirmed collection and return actions call the corresponding `POST` routes. The controller/service updates booking and copy state and emits library Socket.IO updates; the desk refreshes the row/status and surfaces errors.
  - **Code path and data.** Frontend: `pages/{LibrarianBookingsView,LibrarianWorkspaceLayout,DashboardLayout}.tsx`; `components/{Modal}.tsx`, `components/ui/{Button,Card,EmptyState,Input,Skeleton,StatusPill,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/{api,socket}.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/library/bookings`; `POST /api/library/bookings/:id/{collect,return}`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/{booking.service,library.events}.ts`, `config/socket.ts`; persistent data/integrations: `Booking`, `BookCopy`, `Book`, `User`; Socket.IO.
- ![librarian-catalogue-list.png](images/librarian-catalogue-list.png) — `/dashboard/librarian/catalogue`; search, create/edit books, add accession-number copies.
  - **Workflow (authenticated librarian; route /dashboard/librarian/catalogue).** `LibrarianCatalogueView` loads `GET /api/library/books`; create/edit/add-copy actions call `POST /books`, `PATCH /books/:id` or `POST /books/:id/copies`. The librarian route validates values and writes `Book`/`BookCopy`; the UI refreshes the catalogue and reports errors.
  - **Code path and data.** Frontend: `pages/{LibrarianCatalogueView,LibrarianWorkspaceLayout,DashboardLayout}.tsx`; `components/{Modal}.tsx`, `components/ui/{Button,Card,EmptyState,Input,Skeleton,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET, POST /api/library/books`; `PATCH /api/library/books/:id`; `POST /api/library/books/:id/copies`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`; persistent data/integrations: `Book`, `BookCopy`; no external service.
- ![librarian-library-settings.png](images/librarian-library-settings.png) — `/dashboard/librarian/settings`; load and save bounded settings.
  - **Workflow (authenticated librarian; route /dashboard/librarian/settings).** `LibrarianSettingsView` loads `GET /api/library/settings` and saves with `PATCH /api/library/settings`. The controller/service validates bounded settings and upserts `LibrarySettings`; the form shows saved values or the request error.
  - **Code path and data.** Frontend: `pages/{LibrarianSettingsView,LibrarianWorkspaceLayout,DashboardLayout}.tsx`; `components/ui/{Button,Card,Input,Skeleton,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET, PATCH /api/library/settings`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/library-settings.service.ts`; persistent data/integrations: `LibrarySettings`; no external service.
- ![librarian-scan-booking.png](images/librarian-scan-booking.png) — `/dashboard/librarian/scan`; camera or manual lookup, verify QR, then confirm handover.
  - **Workflow (authenticated librarian; route /dashboard/librarian/scan).** The scan page decodes camera input in the browser or permits manual lookup, then posts the token to `POST /api/library/scan`. The server verifies the booking; a separate confirmation posts collection, so scanning alone does not hand over the book. Camera permission and invalid/expired/already-used token states are surfaced.
  - **Code path and data.** Frontend: `pages/{LibrarianScanView,LibrarianWorkspaceLayout,DashboardLayout}.tsx`; `components/ui/{Button,Card,Input,Skeleton}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `POST /api/library/scan`; manual search uses `GET /api/library/bookings`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/booking.service.ts`; persistent data/integrations: `Booking`, `BookCopy`, `User`; camera API is browser-side.
- ![librarian-upload-file-papers.png](images/librarian-upload-file-papers.png) — `/dashboard/papers`; the route is available to any authenticated user, but the upload controls are hidden for librarians; this view can browse the shared repository only.
  - **Workflow (any authenticated normal user; librarian upload controls are hidden; route /dashboard/papers).** `IaPapersView` loads papers, resources and subjects, then filters the shared repository locally. Selecting a file opens the preview/download flow; this librarian screenshot has no upload action because its upload controls are hidden.
  - **Code path and data.** Frontend: `pages/{IaPapersView,DashboardLayout}.tsx`; `components/{FilePreviewModal}.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Tabs,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/papers`, `GET /api/resources`, `GET /api/subjects`; librarian upload UI is hidden; backend: `routes/{iaPapers,resources,subjects}.routes.ts`, `controllers/{resources,subjects}.controller.ts`; persistent data/integrations: `Paper`, `Resource`, `Subject`; file URLs may be Cloudinary.
- ![login-dark-theme.png](images/login-dark-theme.png) and ![login-light-theme.png](images/login-light-theme.png) — `/login`; same normal-user login and theme variant.
  - **Workflow (public; route /login).** `LoginPage.handleSubmit` calls `AuthContext.login` -> `authApi.login` -> `POST /api/auth/login`. The auth limiter and controller validate credentials, verify the `User`, and return a normal-user token; `AuthContext` persists the session and navigates to the dashboard. Validation, API, rate-limit and network errors remain on the form.
  - **Code path and data.** Frontend: `pages/LoginPage.tsx`; `components/auth/AuthShell.tsx`, `components/ThemeToggle.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `POST /api/auth/login`; backend: `routes/auth.routes.ts`, `controllers/auth.controller.ts`, `config/identity.ts`, `middleware/traffic.middleware.ts`; persistent data/integrations: `User`; no external service.
- ![signup-student-dark-theme.png](images/signup-student-dark-theme.png) and ![signup-student-light-theme.png](images/signup-student-light-theme.png) — `/signup`; same student registration form and theme variant.
  - **Workflow (public; route /signup).** `SignupPage.handleSubmit` calls `AuthContext.registerAccount` -> `authApi.register` -> `POST /api/auth/register`. The auth limiter and controller validate identity and staff codes, create the `User`, then return the registration/session result; students can proceed when approved, while lecturer approval may remain pending. The page shows field and request errors.
  - **Code path and data.** Frontend: `pages/SignupPage.tsx`; `components/auth/AuthShell.tsx`, `components/ThemeToggle.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `POST /api/auth/register`; backend: `routes/auth.routes.ts`, `controllers/auth.controller.ts`, `config/identity.ts`, `middleware/traffic.middleware.ts`; persistent data/integrations: `User`; code check applies to staff roles; no external service.
- ![student-academic-calendar-board.png](images/student-academic-calendar-board.png) — `/dashboard/calendar`; event board, semester/category filters, schedule, ICS download and event-to-Google link.
  - **Workflow (any authenticated normal user; route /dashboard/calendar).** `AcademicCalendarView` loads `GET /api/calendar/academic`, applies semester/category filters and shows the schedule. The ICS action downloads `GET /api/calendar/export-ics`; the event action calls `GET /api/calendar/sync-link` and opens the returned Google template URL. Calendar routes validate input and use the typed data/service; the page updates filters or reports request failures.
  - **Code path and data.** Frontend: `pages/{AcademicCalendarView,DashboardLayout}.tsx`; `components/ui/{Button,Card,EmptyState,Skeleton}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `utils/academicCalendar.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/calendar/academic`; `GET /api/calendar/export-ics`; `GET /api/calendar/sync-link`; backend: `routes/calendar.routes.ts`, `controllers/calendar.controller.ts`, `services/calendar.service.ts`, `data/academic-calendar.data.ts`; persistent data/integrations: Typed in-memory calendar; browser opens Google Calendar URL; no API key.
- ![student-announcements-feed.png](images/student-announcements-feed.png) and ![student-noticeboard.png](images/student-noticeboard.png) — `/dashboard/announcements`; signed-in notice list, category filter, read modal and attachment link; no lecturer composer for a student.
  - **Workflow (any authenticated normal user; route /dashboard/announcements).** `AnnouncementsView` loads `GET /api/announcements`; the controller reads notices and returns them for local category/search filtering, details and attachment actions. The student view does not publish; request failures, empty results and modal state are shown in the page.
  - **Code path and data.** Frontend: `pages/{AnnouncementsView,DashboardLayout}.tsx`; `components/Modal.tsx`, `components/ui/{Badge,Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/announcements`; backend: `routes/announcements.routes.ts`, `controllers/announcements.controller.ts`; persistent data/integrations: `Announcement`, `User`; no external service.
- ![student-ask-ai-empty-dark-theme.png](images/student-ask-ai-empty-dark-theme.png) and ![student-ask-ai-empty-light-theme.png](images/student-ask-ai-empty-light-theme.png) — `/dashboard/ai`; same empty prompt, subject filter and quick prompts in two themes.
  - **Workflow (any authenticated normal user; route /dashboard/ai).** `AiAssistantView` loads subjects and submits chat via `aiApi.chat` -> `POST /api/ai/chat`. Auth, question validation and per-user limits precede approved-chunk retrieval and Gemini; the response carries answer/source metadata, which the page appends to chat and links to preview. Empty/loading/error states are shown.
  - **Code path and data.** Frontend: `pages/{AiAssistantView,DashboardLayout}.tsx`; `components/{FilePreviewModal,Modal}.tsx`, `components/ui/{Button}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/subjects`; `POST /api/ai/chat`; backend: `routes/{subjects,rag}.routes.ts`, `controllers/subjects.controller.ts`, `services/{rag,embedding,gemini.client}.ts`; persistent data/integrations: `Subject`, approved `Resource`/`Paper` and `DocumentChunk`; Gemini, Cloudinary file links.
- ![student-dashboard-dark-theme.png](images/student-dashboard-dark-theme.png) and ![student-dashboard-light-theme.png](images/student-dashboard-light-theme.png) — `/dashboard`; same student data cards in two themes; no attendance card or attendance request is present.
  - **Workflow (authenticated student; route /dashboard).** `DashboardHome` requests IA scores, announcements and the academic calendar; the API reads `IaScore`, `Announcement` and typed calendar data, then the page renders score, notice and upcoming-date cards. Loading, retry/error and empty states are local UI states; attendance is not requested.
  - **Code path and data.** Frontend: `pages/{DashboardHome,DashboardLayout}.tsx`; `components/{Header,Sidebar}.tsx`, `components/ui/{Badge,Button,Card,EmptyState,Skeleton,StatusPill}.tsx`; `config/navigation.ts`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `utils/academicCalendar.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/academics/ia-scores`, `GET /api/announcements`, `GET /api/calendar/academic`; backend: `routes/{academics,announcements,calendar}.routes.ts`, corresponding controllers, `data/academic-calendar.data.ts`; persistent data/integrations: `IaScore`, `Announcement`, calendar data; no attendance model use.
- ![student-library-browse.png](images/student-library-browse.png) — `/dashboard/library`; catalogue search, availability filter and reserve action.
  - **Workflow (authenticated student; route /dashboard/library).** `LibraryView` loads `GET /api/library/books`; search and filters update the catalogue. Reserve opens the confirmation modal; confirm calls `POST /api/library/bookings`, where a serializable transaction checks limits, claims a copy and creates the booking/expiry. The UI refreshes catalogue/bookings and reports the result.
  - **Code path and data.** Frontend: `pages/{LibraryView,DashboardLayout}.tsx`; `components/Modal.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Tabs,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/{api,socket}.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/library/books`; booking creation uses `POST /api/library/bookings`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/booking.service.ts`; persistent data/integrations: `Book`, `BookCopy`, `Booking`; Socket.IO.
- ![student-library-confirm-modal.png](images/student-library-confirm-modal.png) — `/dashboard/library`; confirm/cancel reservation dialog before booking creation.
  - **Workflow (authenticated student; route /dashboard/library).** The confirmation action calls `POST /api/library/bookings`; auth/role and request validation precede the booking service transaction, which reserves an available copy and creates a booking plus reminder schedule. The response updates the booking list/modal; errors are shown without a success state.
  - **Code path and data.** Frontend: `pages/{LibraryView,DashboardLayout}.tsx`; `components/Modal.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Tabs,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/{api,socket}.ts`; `types/api.ts`; `index.css`; HTTP: `POST /api/library/bookings`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/{booking.service,reminder-scheduler.service}.ts`; persistent data/integrations: `Booking`, `BookCopy`, `ReminderLog`; optional WhatsApp scheduling.
- ![student-library-my-bookings.png](images/student-library-my-bookings.png) — `/dashboard/library`; booking statuses, pickup/due timing, cancel, QR and eligible renewal actions.
  - **Workflow (authenticated student; route /dashboard/library).** `LibraryView` loads `GET /api/library/bookings/mine`; cancel and renewal actions post to their booking routes, with eligibility enforced server-side. The page refreshes booking state and exposes QR only for an active eligible booking.
  - **Code path and data.** Frontend: `pages/{LibraryView,DashboardLayout}.tsx`; `components/Modal.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Tabs,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/{api,socket}.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/library/bookings/mine`; `POST /api/library/bookings/:id/{cancel,renew}`; QR action uses `GET /api/library/bookings/:id/qr`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/booking.service.ts`; persistent data/integrations: `Booking`, `BookCopy`, `Book`, `LibrarySettings`, `ReminderLog`; optional WhatsApp.
- ![student-library-qr-modal.png](images/student-library-qr-modal.png) — `/dashboard/library`; ephemeral pickup credential display and loading/expired/collected/error alternatives. **The embedded report copy masks the credential QR; the original remains in the source folder.**
  - **Workflow (authenticated student who owns the active booking; route /dashboard/library).** Opening the QR modal calls `GET /api/library/bookings/:id/qr`; the controller/service verifies ownership and active status and returns the short-lived token/expiry. The component holds the token in memory and renders the QR; loading, unavailable, expired and collected states are handled. The report image masks the credential.
  - **Code path and data.** Frontend: `pages/LibraryView.tsx`; `qrcode.react`; library shared files above; `components/Modal.tsx`, `components/ui/{Button,Skeleton,Toast}.tsx`; HTTP: `GET /api/library/bookings/:id/qr`; backend: `routes/library.routes.ts`, `controllers/library.controller.ts`, `services/booking.service.ts`; persistent data/integrations: `Booking.qrToken`; bearer-like pickup credential, not copied or decoded.
- ![student-resource-pdf-preview-modal.png](images/student-resource-pdf-preview-modal.png) — `/dashboard/resources`; temporary PDF preview plus download/new-tab options.
  - **Workflow (any authenticated normal user; route /dashboard/resources).** `ResourcesView` loads resources and subjects, applies filters locally, and displays approved items plus the caller's own pending uploads. Preview fetches the selected file URL and creates a temporary blob URL for the iframe; download/new-tab and unavailable/error states are handled in the page.
  - **Code path and data.** Frontend: `pages/ResourcesView.tsx`, `DashboardLayout.tsx`; `components/{FilePreviewModal,Modal}.tsx`, `components/ui/{Button,Card}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/resources`; file fetch goes to stored file URL; backend: `routes/resources.routes.ts`, `controllers/resources.controller.ts`; persistent data/integrations: `Resource`; Cloudinary-hosted file URL.
- ![student-resources-semester-filtered.png](images/student-resources-semester-filtered.png) — `/dashboard/resources`; semester/subject/type/module/search filters and approved/own-pending resource results.
  - **Workflow (any authenticated normal user; route /dashboard/resources).** `ResourcesView` loads resources and subjects, applies filters locally, and displays approved items plus the caller's own pending uploads. Preview fetches the selected file URL and creates a temporary blob URL for the iframe; download/new-tab and unavailable/error states are handled in the page.
  - **Code path and data.** Frontend: `pages/{ResourcesView,DashboardLayout}.tsx`; `components/{FilePreviewModal,Modal}.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/resources`; `GET /api/subjects`; backend: `routes/{resources,subjects}.routes.ts`, `controllers/{resources,subjects}.controller.ts`; persistent data/integrations: `Resource`, `Subject`; Cloudinary URLs for file actions.
- ![student-upload-file-form.png](images/student-upload-file-form.png) — `/dashboard/papers`; student resource or paper upload, submitted for moderation.
  - **Workflow (authenticated student or lecturer; route /dashboard/papers).** `IaPapersView` loads subjects and submits multipart `POST /api/resources` or `POST /api/papers`. Auth/role gates, upload limiting and file validation precede Cloudinary storage and record creation; student uploads enter moderation while lecturer uploads are approved. On success the page refreshes the repository and shows the status.
  - **Code path and data.** Frontend: `pages/IaPapersView.tsx`, `DashboardLayout.tsx`; `components/uploads/UploadFileField.tsx`, `components/{FilePreviewModal,Modal}.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Tabs,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `POST /api/resources` or `POST /api/papers`; reads `GET /api/subjects`; backend: `routes/{resources,iaPapers,subjects}.routes.ts`, `controllers/{resources,subjects}.controller.ts`, `middleware/upload.middleware.ts`, `services/storage.service.ts`; persistent data/integrations: `Resource`, `Paper`, `Subject`; Cloudinary.
- ![student-upload-file-repository.png](images/student-upload-file-repository.png) — `/dashboard/papers`; shared materials/papers browse, filters, preview and download.
  - **Workflow (any authenticated normal user; librarian upload controls are hidden; route /dashboard/papers).** `IaPapersView` loads papers, resources and subjects, then filters the shared repository locally. Selecting a file opens the preview/download flow; this librarian screenshot has no upload action because its upload controls are hidden.
  - **Code path and data.** Frontend: `Frontend/src/pages/IaPapersView.tsx`, `DashboardLayout.tsx`; `Frontend/src/components/uploads/UploadFileField.tsx`, `FilePreviewModal.tsx`, `Modal.tsx`, `components/ui/{Button,Card,EmptyState,Input,Select,Skeleton,StatusPill,Tabs,Toast}.tsx`; `context/{AuthContext,ThemeContext}.tsx`; `services/api.ts`; `types/api.ts`; `index.css`; HTTP: `GET /api/resources`, `GET /api/papers`, `GET /api/subjects`; backend: `routes/{resources,iaPapers,subjects}.routes.ts`, `controllers/{resources,subjects}.controller.ts`; persistent data/integrations: `Resource`, `Paper`, `Subject`; Cloudinary file URLs.


## 7. Source Path Conventions

The workflow notes in Section 6 list the relevant frontend files, endpoints, backend routes/controllers/services, data models, and integrations beside each screenshot. Paths are relative to `Frontend/src` or `Backend/src` unless an explicit repository-root prefix is shown. Brace expressions group sibling files, and the complete route and endpoint access inventories are in Section 9.

## 8. Academic Calendar Deep Dive

### Source and typed data

`Backend/src/data/academic-calendar.data.ts` is the calendar's source of truth in this repository. It defines a `CalendarCategory` union; `CalendarEvent` (`id`, `title`, `category`, ISO date-only `startDate`/`endDate`, and applicable semester numbers); `SemesterSchedule` (commencement, last working day, theory/practical exam ranges, and even-semester commencement); and the returned `AcademicCalendar` (`academicYear`, `term`, `source`, `events`, `semesters`). The file contains 35 manually entered base events and schedules for semesters 1, 3 and 5. It does not parse a PDF, import a PDF, or contain generated-from-PDF code. The repository has no copy of the source PDF, but the user provided `AC -1,3 & 5 sem 2026-27.pdf` from `C:\Users\Afra W\OneDrive\Desktop\JCET-Files`; it opened successfully as a one-page, unencrypted PDF and its date text was extracted locally for comparison.

`getAcademicCalendar()` combines base events with schedule-derived events for last working days, theory exams, practical exams, and the next even-semester start. It groups identical derived items across semesters, sorts their semester lists, creates stable slug-based IDs, disambiguates colliding IDs by semester, and sorts the final event list by date then title. The data source names the issuer in `source`, but the issuer name is not evidence that the underlying PDF was verified.

### API and presentation flow

The three endpoints are registered in `Backend/src/routes/calendar.routes.ts` and handled by `Backend/src/controllers/calendar.controller.ts`:

| Endpoint | Behavior |
|---|---|
| `GET /api/calendar/academic?semester={1..8}` | Returns the calendar JSON. The optional query value is coerced to an integer and validated from 1 through 8. When supplied, both events and schedules are filtered to that semester; a valid semester with no published schedule can return no events. |
| `GET /api/calendar/export-ics?semester={1..8}` | Applies the same optional semester filter and responds with `text/calendar; charset=utf-8` plus an attachment filename, either the whole-calendar filename or a semester-specific filename. |
| `GET /api/calendar/sync-link?eventId={id}` | Looks up an event in the full calendar and returns `{ url }`; a missing event produces 404, and a missing/empty ID produces a 400 validation response. |

`Frontend/src/pages/AcademicCalendarView.tsx` renders the board, local category and semester filters, and semester schedule panel; `Frontend/src/utils/academicCalendar.ts` computes upcoming-event status and formats date ranges. The page uses the academic JSON endpoint, downloads the ICS endpoint as a blob, and opens the returned event link. The dashboard card in `Frontend/src/pages/DashboardHome.tsx` reuses calendar data and `getUpcomingCalendarEvents`. “Today” is computed from `Intl.DateTimeFormat` with `timeZone: 'Asia/Kolkata'`, not the browser's local timezone; dates are kept as date-only strings for filtering and display.

### iCalendar export and Google event link

`Backend/src/services/calendar.service.ts` exports events as iCalendar all-day entries. `DTSTART;VALUE=DATE` uses the event start; `DTEND;VALUE=DATE` is the day after the inclusive event end, as required for the exclusive end convention. The UID is based on the deterministic event ID with `@jcet-bridge`; the generated timestamp is a UTC `DTSTAMP`. Text escaping handles backslashes, line breaks, commas, and semicolons. Physical lines are folded at no more than 75 UTF-8 octets with CRLF and a leading continuation space; output uses CRLF and ends with CRLF. Entries include category, source description, transparent availability and calendar metadata.

The event “Google” action builds a `calendar.google.com/calendar/render` `action=TEMPLATE` URL with event title, all-day dates, category and source details. It opens a prefilled Google Calendar form; it does not authenticate, write to a Google account, call Google APIs, or sync in the background. ICS is generated locally by the backend. Neither feature requires a Google API key or OAuth credentials.

### Tests and unresolved source discrepancy

Calendar-focused tests are in `Backend/src/data/academic-calendar.data.test.ts`, `Backend/src/services/calendar.service.test.ts`, and `Backend/src/controllers/calendar.controller.test.ts`. The service tests cover semester filtering, all-day and exclusive-end export, stable UIDs, escaping/UTF-8 line folding, CRLF output, and Google-template URL fields; the controller tests cover endpoint responses and input/not-found cases. After the date correction, `npm test -- src/data/academic-calendar.data.test.ts` passed: one test file and five tests. The calendar service/controller tests were inspected but not run.

The source PDF was verified. Its semester table prints semester 3 commencement as `09-08-2026`; the same table prints semester 1 as `31-08-2026`, establishing a day-month-year order, so the semester-3 table entry means 9 August 2026. Its September activities list separately says “8- Commencement of 3rd Semester classes,” meaning 8 September 2026. The user confirmed `2026-09-08` as the intended official date, consistent with the activity list; the summary-table value is therefore the source-document typo. The application's base event and semester schedule have been corrected to `2026-09-08`; semester 5 remains `2026-09-07`.

## 9. Routes and Endpoints

The frontend routes below are declared in `Frontend/src/App.tsx`; the role-filtered sidebar is separately declared in `Frontend/src/config/navigation.ts`. A client-side route guard controls navigation and visibility, but backend authorization remains authoritative. `/api` is the prefix mounted in `Backend/src/app.ts`; the API router aliases `/papers` and `/ia-papers` to the same router.

### Frontend routes

| Route | Access and behavior |
|---|---|
| `/` | Public landing page. |
| `/login` | Public normal-user login; redirects an already authenticated normal user. |
| `/signup` | Public normal-user registration; redirects an already authenticated normal user. |
| `/admin/login` | Separate admin-login screen; not linked in public navigation. |
| `/admin` | Requires an admin session; otherwise the admin guard redirects to admin login. |
| `/dashboard` | Requires a normal user token. Students and lecturers see dashboard home; librarian index redirects to `/dashboard/librarian/bookings`. |
| `/dashboard/search` | Any authenticated normal user. |
| `/dashboard/calendar` | Any authenticated normal user, including librarian. |
| `/dashboard/track-record` | Student only. |
| `/dashboard/resources` | Any authenticated normal user. |
| `/dashboard/papers` | Any authenticated normal user; upload controls are role-sensitive. |
| `/dashboard/assignments` | Student or lecturer. |
| `/dashboard/resources/upload` | Lecturer only. |
| `/dashboard/moderation` | Lecturer only. |
| `/dashboard/announcements` | Any authenticated normal user; publishing UI is lecturer-only. |
| `/dashboard/settings` | Any authenticated normal user. |
| `/dashboard/ai` | Any authenticated normal user. |
| `/dashboard/library` | Student only. |
| `/dashboard/librarian` | Librarian only; redirects to its bookings child. |
| `/dashboard/librarian/bookings` | Librarian only. |
| `/dashboard/librarian/scan` | Librarian only. |
| `/dashboard/librarian/catalogue` | Librarian only. |
| `/dashboard/librarian/settings` | Librarian only. |
| `*` | Redirects to `/`. |

### Backend endpoints

`Backend/src/routes/index.ts` mounts the route groups below. Middleware shown in the table is the route-level access gate; global middleware order is covered in Section 3.

| Method and path | Access and route-level processing |
|---|---|
| `GET /api/health` | Public liveness response. |
| `POST /api/auth/register` | Public; auth traffic limiter; schema validation and identity checks in controller. |
| `POST /api/auth/login` | Public; auth traffic limiter; credentials checked by controller. |
| `GET /api/auth/me` | Normal authenticated user. |
| `POST /api/admin/auth/login` | Public admin login; auth traffic limiter; issues isolated admin token. |
| `GET /api/admin/users/pending` | Admin token required. |
| `POST /api/admin/users/:id/approve` | Admin token required. |
| `POST /api/admin/users/:id/reject` | Admin token required. |
| `GET /api/academics/ia-scores` | Normal authenticated user; controller returns the caller's student IA scores or an authorization response for a non-student role. |
| `GET /api/assignments` | Normal authenticated user; data is scoped/filtered by role and caller in the controller. |
| `POST /api/assignments` | Lecturer; upload rate limiter, optional file upload/signature validation, then create. |
| `POST /api/assignments/:id/submissions` | Student; upload rate limiter, required file upload/signature validation, then submit. |
| `GET /api/resources` | Normal authenticated user; controller limits generally visible content and includes the caller's own pending content. |
| `POST /api/resources` | Student or lecturer; upload rate limiter, required file upload/signature validation. |
| `GET /api/papers`, `GET /api/ia-papers` | Normal authenticated user; same papers router alias. |
| `POST /api/papers`, `POST /api/ia-papers` | Student or lecturer; upload rate limiter, required file upload/signature validation. |
| `GET /api/announcements` | Normal authenticated user. |
| `POST /api/announcements` | Lecturer only. |
| `GET /api/moderation/pending` | Normal auth plus lecturer role, applied to the whole moderation router. |
| `POST /api/moderation/:kind/:id/approve` | Lecturer only. |
| `POST /api/moderation/:kind/:id/reject` | Lecturer only. |
| `GET /api/subjects` | Normal authenticated user. |
| `GET /api/calendar/academic` | Normal authenticated user; optional semester query validation. |
| `GET /api/calendar/export-ics` | Normal authenticated user; optional semester query validation. |
| `GET /api/calendar/sync-link` | Normal authenticated user; required event ID validation and 404 for an unknown event. |
| `POST /api/ai/chat` | Normal authenticated user; per-user rate limit and daily limit after authentication. |
| `GET /api/library/books` | Student or librarian. |
| `GET /api/library/books/:id` | Student only. |
| `POST /api/library/bookings` | Student only. |
| `GET /api/library/bookings/mine` | Student only. |
| `GET /api/library/bookings/:id/qr` | Student only; ownership and booking-state checks in service/controller. |
| `POST /api/library/bookings/:id/cancel` | Student only; caller/booking-state checks in service/controller. |
| `POST /api/library/bookings/:id/renew` | Student only; caller and renewal eligibility checks. |
| `GET /api/library/bookings` | Librarian only. |
| `POST /api/library/scan` | Librarian only; librarian-action limiter; validates QR credential. |
| `POST /api/library/bookings/:id/collect` | Librarian only; librarian-action limiter; explicit collection action after scan. |
| `POST /api/library/bookings/:id/return` | Librarian only. |
| `GET /api/library/settings` | Librarian only. |
| `PATCH /api/library/settings` | Librarian only; bounded input validation in controller/service. |
| `POST /api/library/books` | Librarian only. |
| `PATCH /api/library/books/:id` | Librarian only. |
| `POST /api/library/books/:id/copies` | Librarian only. |

## 10. Real-Time Events, Jobs, and Integrations

### Socket.IO

`Backend/src/config/socket.ts` attaches Socket.IO to the HTTP server and authenticates a normal-user JWT during connection. Connected users join their caller-specific room and role room. Library booking creation emits `library:booking-created` to `role:librarian`; updates emit `library:booking-updated` to both the librarian room and the owning student's room. `Frontend/src/services/socket.ts` and the library views consume these events to refresh visible booking state. Announcement publication emits `new_announcement` from the announcement controller; it does not carry a WhatsApp or external push integration.

### Library worker and reminders

`Backend/src/app.ts` starts `startLibraryWorker()` with the application. Outside test mode, `Backend/src/jobs/library.worker.ts` schedules a non-overlapping tick at `REMINDER_WORKER_INTERVAL_SECONDS`. Each tick expires uncollected pending bookings past pickup deadline, marks collected loans overdue after their due date, then dispatches due reminders. A process-local overlap flag prevents concurrent ticks in one process. The source explicitly assumes a single server instance; no distributed lock or multi-instance coordination is implemented.

`Backend/src/services/reminder-scheduler.service.ts` creates deduplicated `ReminderLog` rows for eligible users: optional booking confirmation, pickup confirmation, return reminder, and overdue notice. `reminder-dispatcher.service.ts` processes a bounded batch, respects the user's alert preference, validates recipient format, applies a per-recipient delay, updates sent/failed status and provider message ID, and avoids logging raw provider response bodies. `whatsapp-templates.ts` maps those reminder types to `library_booking_confirmed`, `library_book_collected`, `library_return_reminder`, and `library_overdue_notice`; dates use `Asia/Kolkata`. `whatsapp.service.ts` sends template messages to the Meta Graph API with a timeout.

WhatsApp is **off by default in the repository configuration**: `WHATSAPP_ENABLED` is true only when explicitly set to the string `true`; `WHATSAPP_BOOKING_CONFIRMATION_ENABLED` is a separate opt-in for booking-confirmation scheduling. No `.env` files were opened or values copied.

### Integrations and environment-variable names

Only variable names are listed below; no values are included.

| Integration/configuration | Environment-variable names read by code | Implementation status |
|---|---|---|
| PostgreSQL / Prisma | `DATABASE_URL`, `DIRECT_URL` | Prisma datasource configuration. No database was contacted for this report. |
| User/admin JWT signing | `JWT_SECRET`, `ADMIN_JWT_SECRET`, `JWT_EXPIRES_IN` | Separate user and admin secrets are required and validated as distinct; admin token lifetime is fixed in config. |
| Cloudinary file storage | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `MAX_UPLOAD_MB` | Required and used for uploaded resource, paper, assignment and submission files. |
| Gemini chat and embeddings | `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL`, `GEMINI_EMBEDDING_MODEL`, `GEMINI_DAILY_REQUEST_LIMIT`, `GEMINI_RAG_SIMILARITY_THRESHOLD` | Required at backend startup; retrieval and request limits are configurable. |
| Lecturer/librarian signup and ID validation | `STAFF_SIGNUP_CODE`, `LIBRARIAN_SIGNUP_CODE`, `LECTURER_ID_REGEX`, `LIBRARIAN_ID_REGEX` | Codes required; identifier regexes have source defaults. Values intentionally omitted. |
| WhatsApp Business templates | `WHATSAPP_ENABLED`, `WHATSAPP_BOOKING_CONFIRMATION_ENABLED`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_GRAPH_VERSION`, `WHATSAPP_TEMPLATE_LANGUAGE`, `WHATSAPP_DEFAULT_COUNTRY_CODE` | Optional integration, disabled by default; credentials are required by config only when enabled. |
| Worker scheduling and web origin | `REMINDER_WORKER_INTERVAL_SECONDS`, `PORT`, `NODE_ENV`, `CLIENT_URL` | Worker interval and server/CORS configuration. |
| Admin bootstrap script | `ADMIN_ID`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Used only by the explicit admin-creation script; not a runtime integration. |
| File-import script | `IMPORT_UPLOADER_ID` | Used only by the explicit file-import script. |

Cloudinary is an external file host; Gemini is called for chat and embedding generation; Meta is called only when WhatsApp delivery is enabled. Google Calendar is not called by the backend: calendar event links are generated from a URL template and calendar export is an in-process `.ics` response, so neither needs a Google API key.

## 11. Security, Verification, and Known Limitations

### Requested recent changes: verification labels

| Area | Status | What the inspected code establishes |
|---|---|---|
| Attendance removal | **Implemented** (runtime removal) | No attendance page/card, API route/controller, seed entry, or WhatsApp alert path was found in the reviewed frontend, backend route/service/controller, and script trees. Schema remnants remain: `AttendanceStatus` (`SAFE`, `WARNING`, `CRITICAL`), `User.attendances`, and `Attendance` with `id`, `userId`, `subjectCode`, `attended`, `total`, `percentage`, `status`, and `updatedAt`; it relates to `User` with cascade delete, has a unique `(userId, subjectCode)` constraint and indexes on `userId` and `subjectCode`. The initial migration still creates the enum/table, those indexes, and the user foreign key. See `Backend/prisma/schema.prisma` and `Backend/prisma/migrations/20261128000000_init_schema/migration.sql`. |
| Academic calendar | **Implemented** | Typed events/schedules, derived events, three authenticated endpoints, service/controller/data tests, frontend board and schedule panel, dashboard upcoming-date card, `Asia/Kolkata` “today,” semester/category filters, ICS export and Google template links are present. The user-provided one-page PDF's activity list and the user's confirmation establish 8 September 2026; its summary table has a contradictory 9 August value. The base event and semester schedule now use 8 September for semester 3; semester 5 remains 7 September. No Google API key is needed because no Google API is called. Relevant code: `Backend/src/data/academic-calendar.data.ts`, `Backend/src/services/calendar.service.ts`, `Backend/src/controllers/calendar.controller.ts`, `Backend/src/routes/calendar.routes.ts`, `Frontend/src/pages/AcademicCalendarView.tsx`, `Frontend/src/pages/DashboardHome.tsx`, and `Frontend/src/utils/academicCalendar.ts`. |
| Library catalogue and loan workflows | **Implemented** | Student catalogue/reservations, booking QR, cancel/renew; librarian booking desk/scan/collect/return, catalogue and settings; socket events and a background worker are implemented. Reminder scheduling and Meta template dispatch exist but are opt-in. `WHATSAPP_ENABLED` is false unless configured true. A related preference mismatch remains: frontend registration sends `whatsappAlertsEnabled`, but the backend registration schema/payload does not consume it; the Prisma default is true. Do not treat signup as a working opt-in control. Relevant files include `Frontend/src/pages/LibraryView.tsx`, librarian views, `Backend/src/services/booking.service.ts`, `Backend/src/services/library.events.ts`, `Backend/src/jobs/library.worker.ts`, `Backend/src/services/reminder-scheduler.service.ts`, and `Backend/src/services/reminder-dispatcher.service.ts`. |
| Lecturer/librarian signup with access codes and separate admin login | **Implemented** | Registration checks staff/librarian access codes and role-specific identifiers; students are auto-approved, lecturers require admin approval, and librarians are approved on valid code. Admin login/token flow is separate from normal user auth. The two signup-code values are never included in this report. Relevant files: `Backend/src/controllers/auth.controller.ts`, `Backend/src/config/identity.ts`, `Backend/src/config/env.ts`, `Backend/src/controllers/admin.controller.ts`, `Backend/src/middleware/auth.middleware.ts`, `Frontend/src/pages/AdminLoginPage.tsx`, and `Frontend/src/context/AuthContext.tsx`. |
| AI assistant and ingestion | **Implemented** | Authenticated chat, question validation, subject/semester filters, 10 requests/minute/user, configurable daily cap (default 100), similarity threshold (default 0.35), approved-document retrieval capped at six chunks, Gemini chat/embedding calls, and a manual PDF ingestion script are present. Ingestion uses approved resources/papers, extracts PDF text, chunks it at a target of about 400 estimated tokens with about 50-token overlap, and creates 768-dimensional embeddings; sparse pages can be transcribed using Gemini. Ingestion was not run and current data/index coverage was not verified. Relevant files: `Backend/scripts/ingest-documents.ts`, `Backend/src/routes/rag.routes.ts`, `Backend/src/services/rag.service.ts`, `Backend/src/services/chunking.service.ts`, and `Backend/src/services/embedding.service.ts`. |
| Resources, papers, moderation, assignments, announcements | **Implemented** | Routes, upload validation, storage calls, role checks, moderation queue/actions, assignment creation/submission, and lecturer-only announcement publishing are present. Student uploads are moderated; approval queues approved items for document ingestion. This status verifies implementation in source, not a live deployment or successful external upload. Relevant route/controller/service files are listed in Sections 6, 7 and 9. |
| Marks rules service and tests | **Partly implemented** | `calculateInternals` and focused tests exist. It marks an average at or below 23 as failing and calculates the minimum integer IA2 needed to exceed the configured threshold. The source has a TODO to confirm the threshold with the department, and no runtime UI/API caller was found outside tests; the landing-page calculator is local sample behavior, not this service. `InternalMarksConfig` has no runtime reader. Relevant files: `Backend/src/services/marks.service.ts`, `Backend/src/services/marks.service.test.ts`, and `Backend/prisma/schema.prisma`. |

### Security design and checks visible in source

- Normal-user JWTs and admin JWTs have separate secrets/audiences and are verified by separate middleware paths. Config rejects absent/short secrets and identical user/admin secrets. The admin token lifetime is fixed at two hours; normal-user expiry is configurable. The normal frontend session uses `localStorage`; admin session state uses `sessionStorage`.
- Client routes use `RequireAuth`, `RequireRole`, and `RequireAdmin`; backend controllers independently require the corresponding auth and role middleware. API validation uses Zod on identity, calendar, AI, and library inputs.
- Signup/login and selected upload/AI/library actions have rate limiting. Upload middleware applies size/type and file-signature checks before storage; Cloudinary configuration is required. AI retrieval is restricted to approved content and results carry source information.
- Library booking creation uses transactional copy claiming and uniqueness constraints; QR access and state transitions are checked server-side. The scan endpoint verifies a token, while collection is a separate librarian action.
- Error responses do not include raw external provider response bodies in the inspected WhatsApp sender; AI returns sanitized service errors. The report contains no credential values, student names/USNs, or phone numbers.
- The migrations `Backend/prisma/migrations/20261128000000_init_schema/migration.sql` and `Backend/prisma/migrations/20261128000001_sync_missing_tables_and_columns/migration.sql` enable row-level security on tables, but a search of those migration files found no `CREATE POLICY` statements. Do not interpret that as verified policy-based tenant enforcement; route/service authorization is the behavior established here.

### Tests, limits, and future work

Test files exist for calendar data/service/controller behavior, marks calculations, library worker/reminders, and other feature services. Only the focused calendar data test was run (one file, five tests passed); the rest of the test suite and builds were not run. No server, seed, migration, database, external API, or installation command was run. Therefore source presence and intended behavior are reported; deployment readiness, DB contents, current remote files, WhatsApp template approval, Gemini/Cloudinary credentials, and runtime behavior are not independently verified.

### Follow-up source checks

The following limitations were rechecked against local source after reviewing the supplied calendar PDF:

- A case-sensitive search of `Frontend/src`, `Backend/src`, and `Backend/scripts` found no `Attendance`, `attendances`, or `AttendanceStatus` runtime references. The Prisma model/enum and initial-migration table remain.
- `whatsappAlertsEnabled` is sent by `Frontend/src/pages/SignupPage.tsx` but has no matching backend registration usage; `Backend/src/config/env.ts` enables WhatsApp only when `WHATSAPP_ENABLED` is explicitly true.
- `calculateInternals` is referenced by its test and service source; `InternalMarksConfig` occurs in Prisma schema only. The threshold is still 23, and the service still says it needs departmental confirmation.
- `Backend/src/jobs/library.worker.ts` has a process-local overlap flag and `setInterval`, not a distributed lock. `Backend/src/config/env.ts` marks the staff ID patterns as placeholders.
- The two inspected migration SQL files contain row-level-security enablement statements and no `CREATE POLICY` statement.
- The calendar data and its focused regression test now assert semester 3 on 8 September and semester 5 on 7 September 2026.
- These checks establish what the checked-in source contains, not the state of a running deployment. External calls, DB state, administrative policy, and whether templates are approved remain unverified under the no-database/no-external-service constraint.

Known items to confirm or improve:

1. The source PDF's summary table remains internally inconsistent with its September activity list; code and the data regression test use the user-confirmed 8 September 2026 value for semester 3. The source PDF itself was not edited.
2. Confirm the IA fail threshold with the department and wire the marks service to an intended real UI/API only if that feature is approved.
3. Decide whether to remove the unused attendance model/enum/relation and historical migration artifacts in a separate schema/migration task; no schema was changed here.
4. Align the frontend WhatsApp preference field with backend registration behavior before presenting it as an effective opt-in.
5. Add a distributed worker lock or queue coordination before running multiple backend instances; current worker documentation explicitly assumes one process instance.
6. Confirm lecturer/librarian identifier formats and deployment-specific staff signup codes; current regex defaults are placeholders in `Backend/src/config/env.ts`.
7. Verify row-level-security policies if database-level RLS is intended; the inspected migrations enable RLS but do not define policies.
8. Run the relevant tests and validate integrations in a separately authorized environment. None were run or contacted for this documentation task.

## 12. Appendix

### Frontend/src source tree

This is the enumerated source tree; each entry gives the file's inspected or evident responsibility. It is not a claim that every file listed was individually opened during the audit.

#### Root

- `Frontend/src/App.tsx` — React providers, lazy page imports, frontend routes and route guards.
- `Frontend/src/index.css` — global styles, Tailwind layers, theme and base typography rules.
- `Frontend/src/main.tsx` — browser entry point that mounts the React application.

#### Components

- `Frontend/src/components/FilePreviewModal.tsx` — shared file/PDF preview modal.
- `Frontend/src/components/Header.tsx` — dashboard header, search affordance and account/theme controls.
- `Frontend/src/components/Modal.tsx` — reusable dialog shell.
- `Frontend/src/components/ProtectedRoute.tsx` — normal-user, role and admin route guards.
- `Frontend/src/components/Sidebar.tsx` — role-filtered dashboard navigation.
- `Frontend/src/components/ThemeToggle.tsx` — light/dark theme control.
- `Frontend/src/components/auth/AuthShell.tsx` — shared layout for authentication screens.
- `Frontend/src/components/landing/AiCompanionSection.tsx` — static landing AI example.
- `Frontend/src/components/landing/AnnouncementsSection.tsx` — static landing announcements illustration.
- `Frontend/src/components/landing/BentoGridSection.tsx` — landing feature cards and local sample calculator.
- `Frontend/src/components/landing/FinalCtaFooter.tsx` — landing CTA and footer links.
- `Frontend/src/components/landing/HeroSection.tsx` — landing hero and primary navigation actions.
- `Frontend/src/components/landing/HowItWorksSection.tsx` — static explanatory landing steps.
- `Frontend/src/components/landing/LandingNavbar.tsx` — landing page navigation and theme control.
- `Frontend/src/components/landing/MeetSection.tsx` — static institution introduction.
- `Frontend/src/components/landing/MotionPrimitives.tsx` — shared landing animation/presentation helpers.
- `Frontend/src/components/landing/RolesSection.tsx` — local role-tab presentation.
- `Frontend/src/components/landing/SecuritySection.tsx` — static landing security description.
- `Frontend/src/components/landing/SubjectsMarquee.tsx` — decorative subject-name marquee.
- `Frontend/src/components/landing/WorksWithSection.tsx` — static integrations/features section.
- `Frontend/src/components/ui/Badge.tsx` — compact status/category badge.
- `Frontend/src/components/ui/Button.tsx` — shared button variants and loading behavior.
- `Frontend/src/components/ui/Card.tsx` — shared card container.
- `Frontend/src/components/ui/EmptyState.tsx` — shared empty-result presentation.
- `Frontend/src/components/ui/IconButton.tsx` — shared icon-only button.
- `Frontend/src/components/ui/Input.tsx` — shared text input.
- `Frontend/src/components/ui/Select.tsx` — shared select control.
- `Frontend/src/components/ui/Skeleton.tsx` — shared loading skeleton.
- `Frontend/src/components/ui/StatusPill.tsx` — shared record-status label.
- `Frontend/src/components/ui/Tabs.tsx` — shared tab navigation.
- `Frontend/src/components/ui/Toast.tsx` — transient success/error messages.
- `Frontend/src/components/uploads/UploadFileField.tsx` — file selection, format and client-size validation.

#### Pages

- `Frontend/src/pages/AcademicCalendarView.tsx` — academic calendar board, filters, semester schedule and export/link actions.
- `Frontend/src/pages/AdminDashboardPage.tsx` — admin pending-user review screen.
- `Frontend/src/pages/AdminLoginPage.tsx` — isolated administrator login form.
- `Frontend/src/pages/AiAssistantView.tsx` — authenticated AI chat and source preview.
- `Frontend/src/pages/AnnouncementsView.tsx` — announcement feed and lecturer composer.
- `Frontend/src/pages/AssignmentsView.tsx` — lecturer assignment creation and student submission screens.
- `Frontend/src/pages/DashboardHome.tsx` — role-aware dashboard cards, notices, scores and upcoming dates.
- `Frontend/src/pages/DashboardLayout.tsx` — authenticated dashboard shell and nested route outlet.
- `Frontend/src/pages/IaPapersView.tsx` — papers/resources repository, filters and upload form.
- `Frontend/src/pages/LandingPage.tsx` — assembles public landing sections.
- `Frontend/src/pages/LibrarianBookingsView.tsx` — librarian booking desk and collection/return actions.
- `Frontend/src/pages/LibrarianCatalogueView.tsx` — librarian book and copy management.
- `Frontend/src/pages/LibrarianScanView.tsx` — QR camera/manual lookup and scan confirmation.
- `Frontend/src/pages/LibrarianSettingsView.tsx` — librarian library-policy settings form.
- `Frontend/src/pages/LibrarianWorkspaceLayout.tsx` — librarian workspace shell and nested navigation.
- `Frontend/src/pages/LibraryView.tsx` — student catalogue, bookings, QR, cancellation and renewal UI.
- `Frontend/src/pages/LoginPage.tsx` — normal-user login screen.
- `Frontend/src/pages/ModerationView.tsx` — lecturer resource/paper approval queue.
- `Frontend/src/pages/ResourceUploadView.tsx` — lecturer resource upload form.
- `Frontend/src/pages/ResourcesView.tsx` — resource catalogue, filters and preview.
- `Frontend/src/pages/SearchResultsView.tsx` — dashboard search results.
- `Frontend/src/pages/SettingsView.tsx` — normal-user account/settings screen.
- `Frontend/src/pages/SignupPage.tsx` — normal-user and staff signup form.
- `Frontend/src/pages/TrackRecordView.tsx` — student academic track-record screen.

#### Context, configuration, content, services, types, and utilities

- `Frontend/src/context/AuthContext.tsx` — normal-user authentication/session state and API-backed identity.
- `Frontend/src/context/ThemeContext.tsx` — theme state and browser persistence.
- `Frontend/src/config/navigation.ts` — role definitions for dashboard sidebar items.
- `Frontend/src/content/landingContent.ts` — static landing-page copy and sample presentation data.
- `Frontend/src/services/api.ts` — typed HTTP client and feature API functions.
- `Frontend/src/services/socket.ts` — authenticated Socket.IO client lifecycle.
- `Frontend/src/types/api.ts` — frontend API/entity types.
- `Frontend/src/utils/academicCalendar.ts` — local calendar filtering, date arithmetic and `Asia/Kolkata` today calculation.

### Backend/src source tree

#### Root

- `Backend/src/app.ts` — Express app setup, global middleware, API mount points, error handling, Socket.IO/server and worker startup.

#### Configuration

- `Backend/src/config/constants.ts` — shared application constants.
- `Backend/src/config/db.ts` — Prisma client creation and database access helper.
- `Backend/src/config/env.ts` — environment loading, required configuration validation and typed runtime settings.
- `Backend/src/config/identity.test.ts` — tests for identity normalization and identifier validation.
- `Backend/src/config/identity.ts` — account identity normalization and role-specific identity rules.
- `Backend/src/config/socket.ts` — Socket.IO server setup, token authentication and user/role room assignment.

#### Controllers

- `Backend/src/controllers/academics.controller.ts` — current-user academic score retrieval.
- `Backend/src/controllers/admin.controller.ts` — isolated admin login and user approval/rejection actions.
- `Backend/src/controllers/announcements.controller.ts` — announcement listing, validation and publishing.
- `Backend/src/controllers/assignments.controller.ts` — assignment listing/creation and student submission.
- `Backend/src/controllers/auth.controller.ts` — user registration, login and current-user identity.
- `Backend/src/controllers/calendar.controller.test.ts` — calendar endpoint input, response and missing-event tests.
- `Backend/src/controllers/calendar.controller.ts` — calendar JSON, ICS export and event-link handlers.
- `Backend/src/controllers/library.controller.test.ts` — library endpoint/controller behavior tests.
- `Backend/src/controllers/library.controller.ts` — library catalogue, bookings, scan, settings and copy actions.
- `Backend/src/controllers/moderation.controller.ts` — pending list and resource/paper approval/rejection.
- `Backend/src/controllers/resources.controller.ts` — resource and examination-paper listing/upload handlers.
- `Backend/src/controllers/subjects.controller.test.ts` — subject endpoint behavior tests.
- `Backend/src/controllers/subjects.controller.ts` — authenticated subject listing.

#### Data, jobs, and middleware

- `Backend/src/data/academic-calendar.data.test.ts` — typed calendar data, schedules and derived-event tests.
- `Backend/src/data/academic-calendar.data.ts` — typed 2026–27 academic calendar, semester schedules and derived events.
- `Backend/src/jobs/library.worker.test.ts` — worker tick and reminder behavior tests.
- `Backend/src/jobs/library.worker.ts` — periodic expiration, overdue marking and reminder dispatch.
- `Backend/src/middleware/auth.middleware.ts` — user/admin token authentication and role guards.
- `Backend/src/middleware/traffic.middleware.ts` — auth, upload and librarian action rate limiters.
- `Backend/src/middleware/upload.middleware.test.ts` — upload validation and file-signature tests.
- `Backend/src/middleware/upload.middleware.ts` — multipart upload parsing, size/type/signature validation.

#### Routes

- `Backend/src/routes/academics.routes.ts` — academic-score route and authentication.
- `Backend/src/routes/admin.routes.ts` — isolated admin login and protected user-review routes.
- `Backend/src/routes/announcements.routes.ts` — authenticated listing and lecturer-only publishing.
- `Backend/src/routes/assignments.routes.ts` — authenticated assignment listing and role-specific write routes.
- `Backend/src/routes/auth.routes.ts` — public register/login and authenticated current-user routes.
- `Backend/src/routes/calendar.routes.ts` — authenticated calendar, ICS and sync-link routes.
- `Backend/src/routes/health.routes.ts` — public health endpoint.
- `Backend/src/routes/iaPapers.routes.ts` — authenticated papers listing and role-checked upload.
- `Backend/src/routes/index.ts` — central API route-group mount table.
- `Backend/src/routes/library.routes.ts` — authenticated student/librarian library API with role gates.
- `Backend/src/routes/moderation.routes.ts` — lecturer-only moderation API.
- `Backend/src/routes/rag.routes.ts` — authenticated, rate-limited AI chat route and request validation.
- `Backend/src/routes/resources.routes.ts` — authenticated resource listing and role-checked upload.
- `Backend/src/routes/subjects.routes.ts` — authenticated subject route.

#### Services

- `Backend/src/services/booking.service.test.ts` — booking transaction, QR/state and renewal tests.
- `Backend/src/services/booking.service.ts` — transactional booking, copy, QR, loan, cancellation and renewal rules.
- `Backend/src/services/calendar.service.test.ts` — calendar filtering, iCalendar generation and Google-link tests.
- `Backend/src/services/calendar.service.ts` — semester filtering, ICS formatting/folding and Google template links.
- `Backend/src/services/chunking.service.test.ts` — PDF text chunk boundary/overlap tests.
- `Backend/src/services/chunking.service.ts` — document text cleanup and overlapping chunk generation.
- `Backend/src/services/embedding.service.ts` — Gemini embedding generation for document chunks and queries.
- `Backend/src/services/embedding.utils.test.ts` — embedding vector validation and similarity tests.
- `Backend/src/services/embedding.utils.ts` — vector checks and similarity calculation helpers.
- `Backend/src/services/gemini.client.ts` — Gemini client/model invocation wrapper.
- `Backend/src/services/library-dates.test.ts` — library date/time-zone helper tests.
- `Backend/src/services/library-dates.ts` — library due-date, pickup and Asia/Kolkata date calculations.
- `Backend/src/services/library-settings.service.ts` — library settings defaults, retrieval and updates.
- `Backend/src/services/library.events.ts` — typed Socket.IO booking event payloads and emissions.
- `Backend/src/services/marks.service.test.ts` — internal assessment calculation and edge-case tests.
- `Backend/src/services/marks.service.ts` — pure internal assessment pass/fail and needed-IA2 calculation.
- `Backend/src/services/rag.service.test.ts` — retrieval, ranking, filtering and AI-answer service tests.
- `Backend/src/services/rag.service.ts` — approved-document retrieval and Gemini response construction.
- `Backend/src/services/reminder-dispatcher.service.ts` — bounded due-reminder processing and delivery status updates.
- `Backend/src/services/reminder-scheduler.service.ts` — opt-in reminder eligibility, scheduling and deduplication.
- `Backend/src/services/storage.service.ts` — Cloudinary file upload and deletion operations.
- `Backend/src/services/text-extraction.service.ts` — PDF page text extraction and sparse-page handling.
- `Backend/src/services/whatsapp-templates.ts` — reminder-type to WhatsApp template and variable mapping.
- `Backend/src/services/whatsapp.service.test.ts` — WhatsApp phone normalization and send/error-path tests.
- `Backend/src/services/whatsapp.service.ts` — guarded Meta WhatsApp template-message HTTP client.

### Screenshot rename record and audit notes

The screenshot folder is `C:\Users\Afra W\OneDrive\Desktop\Imageofmini`. All 42 PNGs were confirmed downloaded and opened for visual inspection. Forty-one files were renamed after approval; `student-noticeboard.png` already had a descriptive name and was left unchanged. The mapping below mirrors `rename-log.csv`; the unchanged file is included for a complete inventory but has no rename-log entry.

| Old filename | New filename |
|---|---|
| `Screenshot 2026-12-07 230323.png` | `landing-hero-light-theme.png` |
| `Screenshot 2026-12-07 230547.png` | `landing-meet-section.png` |
| `Screenshot 2026-12-07 230615.png` | `landing-features-grid.png` |
| `Screenshot 2026-12-07 230637.png` | `landing-how-it-works.png` |
| `Screenshot 2026-12-07 230725.png` | `landing-integrations.png` |
| `Screenshot 2026-12-07 230756.png` | `landing-roles-students.png` |
| `Screenshot 2026-12-07 230816.png` | `landing-roles-lecturers.png` |
| `Screenshot 2026-12-07 230845.png` | `landing-roles-librarians.png` |
| `Screenshot 2026-12-07 230927.png` | `landing-announcements-preview.png` |
| `Screenshot 2026-12-07 230959.png` | `landing-ai-companion.png` |
| `Screenshot 2026-12-07 231020.png` | `landing-security.png` |
| `Screenshot 2026-12-07 231041.png` | `landing-cta-footer.png` |
| `Screenshot 2026-12-07 231115.png` | `landing-hero-dark-theme.png` |
| `Screenshot 2026-12-07 231149.png` | `login-light-theme.png` |
| `Screenshot 2026-12-07 231227.png` | `login-dark-theme.png` |
| `Screenshot 2026-12-07 231302.png` | `signup-student-light-theme.png` |
| `Screenshot 2026-12-07 231316.png` | `signup-student-dark-theme.png` |
| `Screenshot 2026-12-07 231732.png` | `student-dashboard-light-theme.png` |
| `Screenshot 2026-12-07 231758.png` | `student-dashboard-dark-theme.png` |
| `Screenshot 2026-12-07 231816.png` | `student-ask-ai-empty-light-theme.png` |
| `Screenshot 2026-12-07 232004.png` | `student-ask-ai-empty-dark-theme.png` |
| `Screenshot 2026-12-07 232101.png` | `student-resources-semester-filtered.png` |
| `Screenshot 2026-12-07 232152.png` | `student-resource-pdf-preview-modal.png` |
| `Screenshot 2026-12-07 232228.png` | `student-upload-file-form.png` |
| `Screenshot 2026-12-07 232247.png` | `student-upload-file-repository.png` |
| `Screenshot 2026-12-07 232308.png` | `student-library-browse.png` |
| `Screenshot 2026-12-07 232334.png` | `student-announcements-feed.png` |
| `Screenshot 2026-12-07 232449.png` | `lecturer-dashboard.png` |
| `Screenshot 2026-12-07 232528.png` | `lecturer-assignments-create.png` |
| `Screenshot 2026-12-07 232608.png` | `lecturer-upload-resource.png` |
| `Screenshot 2026-12-07 232625.png` | `lecturer-moderation-empty.png` |
| `Screenshot 2026-12-07 232645.png` | `lecturer-announcements-compose.png` |
| `Screenshot 2026-12-07 232844.png` | `librarian-upload-file-papers.png` |
| `Screenshot 2026-12-07 232922.png` | `student-library-confirm-modal.png` |
| `Screenshot 2026-12-07 232947.png` | `student-library-my-bookings.png` |
| `Screenshot 2026-12-07 233000.png` | `student-library-qr-modal.png` |
| `Screenshot 2026-12-08 002557.png` | `librarian-scan-booking.png` |
| `Screenshot 2026-12-08 002620.png` | `librarian-catalogue-list.png` |
| `Screenshot 2026-12-08 002633.png` | `librarian-library-settings.png` |
| `Screenshot 2026-12-08 002743.png` | `librarian-bookings-desk.png` |
| `student-academic tracker-1.png` | `student-academic-calendar-board.png` |
| `student-noticeboard.png` | `student-noticeboard.png` (unchanged) |

`rename-log.csv` is stored beside the source screenshots and records the 41 actual moves for undo. No overwrite was performed. The 42 report assets are stored under `docs/images/`; the source images remain untouched. In the report copy, the QR is covered by a redaction label, visible student names/USNs and phone fields are replaced with redaction labels, and no credential is decoded or transcribed.

**Files and sources directly read for this report:** `README.md`; `Backend/ARCHITECTURE_AND_PLAN.md`; `SCHEMA_CHANGES.md`; `Backend/prisma/schema.prisma`; `Backend/package.json`; `Frontend/package.json`; `Backend/src/app.ts`; `Backend/src/config/env.ts`; `Backend/src/config/identity.ts`; `Backend/src/config/socket.ts`; `Backend/src/controllers/auth.controller.ts`; `Backend/src/controllers/admin.controller.ts`; `Backend/src/data/academic-calendar.data.ts`; `Backend/src/data/academic-calendar.data.test.ts`; `Backend/src/routes/index.ts`; `Backend/src/routes/calendar.routes.ts`; `Backend/src/routes/rag.routes.ts`; `Backend/src/routes/resources.routes.ts`; `Backend/src/routes/assignments.routes.ts`; `Backend/src/routes/iaPapers.routes.ts`; `Backend/src/routes/announcements.routes.ts`; `Backend/src/routes/moderation.routes.ts`; `Backend/src/routes/admin.routes.ts`; `Backend/src/routes/library.routes.ts`; `Backend/src/controllers/calendar.controller.ts`; `Backend/src/controllers/calendar.controller.test.ts`; `Backend/src/services/calendar.service.ts`; `Backend/src/services/calendar.service.test.ts`; `Backend/src/services/booking.service.ts`; `Backend/src/services/library.events.ts`; `Backend/src/services/library-settings.service.ts`; `Backend/src/services/reminder-scheduler.service.ts`; `Backend/src/services/reminder-dispatcher.service.ts`; `Backend/src/services/whatsapp.service.ts`; `Backend/src/services/whatsapp-templates.ts`; `Backend/src/jobs/library.worker.ts`; `Backend/scripts/ingest-documents.ts`; `Backend/src/services/marks.service.ts`; `Backend/src/services/marks.service.test.ts`; `Backend/prisma/migrations/20261128000000_init_schema/migration.sql`; `Backend/prisma/migrations/20261128000001_sync_missing_tables_and_columns/migration.sql`; `Frontend/src/App.tsx`; `Frontend/src/config/navigation.ts`; `Frontend/src/utils/academicCalendar.ts`; `Frontend/src/pages/AcademicCalendarView.tsx`; `Frontend/src/pages/DashboardHome.tsx`; `Frontend/src/pages/LandingPage.tsx`; `Frontend/src/pages/LibraryView.tsx`; `Frontend/src/pages/AiAssistantView.tsx`; `Frontend/src/pages/IaPapersView.tsx`; `Frontend/src/services/api.ts`; `Frontend/src/context/AuthContext.tsx`; and the user-provided `C:\Users\Afra W\OneDrive\Desktop\JCET-Files\AC -1,3 & 5 sem 2026-27.pdf`. Additional screenshot-page, controller, service, test, type, context, and style paths are cited where their behavior is described in Sections 6–11. The source-tree lists above were enumerated; not every listed file was individually opened.

**Unidentified screenshots:** None. All 42 images were opened and visually identified. The embedded copies redact visible student names/USNs, phone fields, and the QR credential; the originals in the user's folder are unchanged. The QR value was not decoded. The provided academic-calendar PDF also opened successfully and the semester-3 date conflict was resolved from its activity list plus the user's confirmation.

**Claims not independently verified:** deployed database contents and current production behavior; successful external Cloudinary/Gemini/WhatsApp calls and credentials; whether WhatsApp templates are approved in Meta; whether RLS policies are provisioned outside the checked migrations; and live runtime behavior. The PDF date text was verified locally, and the intended date was confirmed by the user; the inconsistent summary-table entry remains in that source PDF. The source establishes implementation intent and the code paths described above, not live operational verification. Only the focused calendar data test was run; no server, seed, migration, database connection, external-service call, or dependency installation was performed.
