# JCET-Bridge Architecture & Codebase Audit Report (Historical Snapshot)

> [!NOTE]
> **Historical snapshot:** The findings below describe the repository as inspected on November 27, 2026, with a limited backend update note added through December 1. They are not a current inventory; later implementation invalidated several findings and recommendations. Use the root [`README.md`](README.md), [`Backend/ARCHITECTURE_AND_PLAN.md`](Backend/ARCHITECTURE_AND_PLAN.md), [`Frontend/README.md`](Frontend/README.md), and [`SCHEMA_CHANGES.md`](SCHEMA_CHANGES.md) for current behavior.
>
> **Current status addendum (December 7, 2026):** The Prisma schema remains scoped to CSE / VTU 2022 and includes the `DocumentChunk` pgvector model. Backend user/admin authentication, resource and paper uploads/moderation, assignment and announcement APIs, Gemini RAG ingestion/chat, full Library booking/QR APIs, and the Meta WhatsApp Cloud API reminder worker have been implemented. The frontend calls backend APIs for authentication, academic summaries, subjects, resources, papers (with in-app PDF preview/download), assignments, announcements, moderation, AI chat (`/dashboard/ai`), and student library bookings/QR (`/dashboard/library` with `socket.io-client` live updates). The header search now opens `/dashboard/search`, which aggregates matches from existing dashboard APIs with role-appropriate sources. Recent UI changes also add featured seeded library book covers and refine dark-mode styling and search input icons; these do not add Prisma schema fields or migrations. Dedicated librarian desk UI screens and Meta approval for custom library WhatsApp templates remain pending. This addendum is a documentation summary, not a new security audit or load test.

**Date of Audit:** November 27, 2026  
**Audited Repository:** `https://github.com/AffiBuilds/jcet-bridge.git` (`main` branch)  
**Stack Inspected at Audit Time:** React 19, Vite, Tailwind CSS v4, Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Socket.io, Cloudinary, Ollama

---

## Executive Summary

This audit is an exhaustive, code-level analysis of the **JCET-Bridge** codebase. While existing documentation (including `README.md` and `ARCHITECTURE_AND_PLAN.md`) describes a high-concurrency production portal handling 3,000+ simultaneous users with integrated Ollama RAG, WhatsApp Business alerts, and Cloudinary CDN storage, **the code tells a completely different story**.

### Key High-Level Findings:
1. **Frontend-Backend Disconnect (Complete Mock Isolation):**  
   The React frontend views (`DashboardHome`, `ResourcesView`, `AssignmentsView`, `IaPapersView`, `TrackRecordView`, `AiAssistantView`, `AnnouncementsView`, `SettingsView`, `FloatingChatbot`) **do not make any API calls to the Express backend**. Every single page directly imports static mock JavaScript arrays from `Frontend/src/data/mockData.ts`. An API client exists in `Frontend/src/services/api.ts`, but it is virtually 100% uncalled dead code.
2. **"Fail-Open" Authentication Bypass:**  
   In `Frontend/src/context/AuthContext.tsx`, any failed login request is caught and overridden to automatically authenticate the user into `CURRENT_STUDENT`. Any random username and password logs the user in. Furthermore, user registration in `Frontend/src/pages/AuthPage.tsx` is completely simulated with a 700ms `setTimeout` that never contacts the backend.
3. **Backend Skeleton with Simulation Fallbacks:**  
   The Express backend compiles cleanly (0 TypeScript errors) and contains controller logic for authentication, attendance, marks, assignments, and calendar generation. However, it currently has no active database connection. External services (Cloudinary, WhatsApp Business API, and local Ollama) all default to mock response generators and hardcoded static text whenever credentials or local daemons are unavailable.
4. **Build & Typecheck Health:**  
   Both `Frontend` and `Backend` pass `tsc --noEmit` with zero errors. The frontend production build (`npm run build`) succeeds via Vite in ~1.6 seconds.
5. **Significant Product Gap vs. New Vision:**  
   The new vision introduces three dedicated roles (Student, Lecturer, Librarian), a Library book-booking workflow with QR code verification, WhatsApp booking notifications, and a Google Gemini RAG assistant. None of these models, routes, or interfaces currently exist in the codebase.

---

## 1. What Actually Works vs. Mocked, Stubbed, or Broken

### A. Frontend (Client-Side)

| Feature / Component | Actual Implementation Reality | Status |
| :--- | :--- | :--- |
| **Component Rendering & Navigation** | React Router v7 routes correctly between `/`, `/auth`, and sub-routes under `/dashboard`. Tailwind CSS v4 styling, layout grids, and responsiveness render without errors. | **Working** |
| **Theme Switcher** | `ThemeContext.tsx` toggles between light and dark mode, persists theme in `localStorage`, and toggles the `dark` class on `document.documentElement`. | **Working** |
| **Client Route Protection** | `ProtectedRoute.tsx` checks `isAuthenticated` state from `AuthContext` (backed by `localStorage.getItem('jcet_auth_logged_in')`). | **Working (Client-only)** |
| **On-Demand Lazy Download** | `lazyDownloadResource()` in `lazyDownload.ts` generates on-demand `Blob` objects and cleans up `URL.createObjectURL` references to avoid client memory leaks. | **Working (Placeholder Blobs)** |
| **Dashboard Home (`DashboardHome.tsx`)** | Directly imports and reads `CURRENT_STUDENT`, `ATTENDANCE_LIST`, `IA_SCORES`, `ASSIGNMENTS`, `ACADEMIC_RESOURCES`, and `ANNOUNCEMENTS` from `mockData.ts`. Assignment submission runs a 1.8s timer with no network call. Mini AI query is a 450ms timer with 4 hardcoded `if/else` keyword checks. | **Mocked / Stubbed** |
| **Academic Resources (`ResourcesView.tsx`)** | Directly reads `ACADEMIC_RESOURCES` from `mockData.ts`. Department and category filters operate entirely in memory via JavaScript `.filter()`. | **Mocked** |
| **Assignments (`AssignmentsView.tsx`)** | Directly reads `ASSIGNMENTS` from `mockData.ts`. Submitting coursework runs a 1.2s `setTimeout` that updates component local state only. No file is uploaded. | **Mocked / Stubbed** |
| **IA Papers Archive (`IaPapersView.tsx`)** | Directly reads `IA_PAPERS` from `mockData.ts`. Filtering by scheme and IA type is client-side in-memory filtering. | **Mocked** |
| **Track Record (`TrackRecordView.tsx`)** | Directly reads `ATTENDANCE_LIST`, `IA_SCORES`, and in-file hardcoded `semesterHistory` array. No live API call to `/api/academics/*`. | **Mocked** |
| **AI Academic Assistant (`AiAssistantView.tsx`)** | Directly reads `INITIAL_CHAT_MESSAGES` and `AI_KNOWLEDGE_BASE` from `mockData.ts`. Uses 4 hardcoded string branches (`dijkstra`, `syllabus`, `sgpa`, `agile`) and a 550ms `setTimeout`. Does not communicate with Ollama or any AI API. | **Mocked / Stubbed** |
| **Announcements (`AnnouncementsView.tsx`)** | Directly reads `ANNOUNCEMENTS` from `mockData.ts`. Circular download button triggers a temporary toast notification; no file is actually downloaded. | **Mocked** |
| **Settings (`SettingsView.tsx`)** | Hardcodes `CURRENT_STUDENT`. "Save Preferences" runs a 2.5s timer and resets. | **Mocked / Stubbed** |
| **Floating Chatbot (`FloatingChatbot.tsx`)** | Purely client-side heuristic matching on `AI_KNOWLEDGE_BASE`; no network activity. | **Mocked** |
| **User Registration (`AuthPage.tsx`)** | Submitting the registration form runs a 700ms `setTimeout` and sets `regSuccess = true`. It **never calls** `POST /api/auth/register`. | **Broken / Stubbed** |
| **User Login (`AuthPage.tsx` + `AuthContext.tsx`)** | Attempts `authApi.login()`, but if it fails (backend offline or invalid credentials), the `catch` block catches the error and executes `setIsAuthenticated(true)` and `localStorage.setItem('jcet_auth_logged_in', 'true')`. Entering invalid credentials always logs the user in. | **Broken (Fails Open)** |
| **API Client (`Frontend/src/services/api.ts`)** | 246 lines of fetch wrappers for auth, attendance, assignments, resources, announcements, and AI. **Zero frontend pages import or call these functions** (except `AuthContext` calling `authApi.login`). | **Dead Code** |
| **Real-Time WebSockets** | The backend initializes a Socket.io server, but `Frontend/package.json` does not even have `socket.io-client` installed. Frontend cannot receive real-time notifications. | **Broken / Unconnected** |

---

### B. Backend (Server-Side)

| Feature / Service | Actual Implementation Reality | Status |
| :--- | :--- | :--- |
| **HTTP Server & Middleware Architecture** | Express server bootstraps with Helmet, CORS, gzip compression, rate limiters, request timing headers, and JSON body parsing. Compiles with zero errors. | **Working** |
| **TypeScript Compilation** | `npx tsc --noEmit` exits with code 0. Zero compiler errors. | **Working** |
| **Rate Limiter & Latency Monitor** | `traffic.middleware.ts` enforces 3,500 req/5m on `/api/auth` and 10,000 req/15m globally. Nanosecond latency monitoring runs on every request. | **Working** |
| **Database Connection & ORM** | `DATABASE_URL` in `.env` is configured to `postgresql://user:password@localhost:5432/jcet_bridge?schema=public`. If PostgreSQL is not running locally on port 5432, any Prisma database call fails immediately with connection refused. | **Unconnected** |
| **Auth Controller (`auth.controller.ts`)** | Full logic implemented: bcrypt password hashing (10 rounds), indexed Prisma lookup by USN/email, HMAC-SHA256 JWT generation (7d expiry), and `/api/auth/me` profile route. | **Implemented (Needs DB)** |
| **Academics Controller (`academics.controller.ts`)** | Implements aggregate attendance percentage calculation and status tagging (`safe`, `warning`, `critical`). | **Implemented (Needs DB)** |
| **Assignments Controller (`assignments.controller.ts`)** | Implements deadline calculations and assignment submission upsert logic. | **Implemented (Needs DB)** |
| **Resources & IA Papers Controller (`resources.controller.ts`)** | Implements multi-criteria query filtering for lecture notes and IA question papers. **Note:** There are no endpoints to create/upload notes or question papers. | **Read-Only (Needs DB)** |
| **Announcements Controller (`announcements.controller.ts`)** | Implements announcement creation, DB storage, and real-time Socket.io broadcasting (`io.emit('new_announcement')`). Role-guarded by `requireRole(['faculty', 'admin'])`. | **Implemented (Needs DB)** |
| **Cloudinary File Upload (`upload.routes.ts` & `cloudinary.ts`)** | Multer memory storage buffers files in RAM. **Stub/Fallback:** If Cloudinary credentials are missing in `.env` (which they are), it logs a warning and returns a hardcoded mock URL (`https://res.cloudinary.com/demo/image/upload/sample.pdf`). | **Stubbed / Simulated** |
| **WhatsApp Business API (`whatsapp.service.ts`)** | Contains payload formatting and Meta Graph API fetch call. **Stub/Fallback:** If `WHATSAPP_API_TOKEN` is missing (which it is), it logs `[WhatsApp Simulated Alert]` to the terminal and returns `{ success: true, simulated: true }`. | **Stubbed / Simulated** |
| **Google Calendar & RFC 5545 Sync (`calendar.service.ts`)** | Generates valid Google Calendar deep links (`calendar.google.com/calendar/render?action=TEMPLATE...`) and valid RFC 5545 `.ics` calendar content. **Note:** Hardcodes a static past date (`2026-11-16`) for IA-2 exams. | **Working (Static Dates)** |
| **Local RAG Service (`rag.service.ts`)** | Attempts to query Ollama at `http://localhost:11434/api/generate` with an 8s timeout. Retrieval function `retrieveContextChunks()` performs naive JavaScript keyword string matching on `DocumentEmbedding`. If Ollama is offline, it falls back to 3 hardcoded static responses (Dijkstra, SGPA formula, general advice). | **Stubbed / Fallback** |

---

## 2. The Current Prisma Schema

**File Location:** [`Backend/prisma/schema.prisma`](file:///d:/JCET-Bridge/Backend/prisma/schema.prisma)  
**Datasource Provider:** `postgresql`  
**Generator:** `prisma-client-js`  

The database schema defines **9 models**. Below is the complete specification of every model, field, type, attribute, and relation:

```mermaid
erDiagram
    User ||--o{ Attendance : "userId -> attendances"
    User ||--o{ IaScore : "userId -> iaScores"
    User ||--o{ AssignmentSubmission : "studentId -> assignmentSubmissions"
    User ||--o{ Resource : "uploadedById -> uploadedResources"
    Assignment ||--o{ AssignmentSubmission : "assignmentId -> submissions"

    User {
        String id PK "cuid()"
        String usnOrId UK "Indexed"
        String email UK "Indexed"
        String passwordHash
        String name
        String role "default: student"
        String phone "nullable"
        Boolean whatsappAlertsEnabled "default: true"
        String department
        Int semester "nullable"
        String section "nullable"
        String avatarUrl "nullable"
        Boolean verified "default: true"
        DateTime createdAt "default: now()"
        DateTime updatedAt
    }

    Attendance {
        String id PK "cuid()"
        String userId FK "Indexed, onDelete: Cascade"
        String subjectCode "Indexed"
        String subjectName
        String facultyName
        Int attended
        Int total
        Float percentage
        String status "safe | warning | critical"
        DateTime updatedAt
    }

    IaScore {
        String id PK "cuid()"
        String userId FK "Indexed, onDelete: Cascade"
        String subjectCode "Indexed"
        String subjectName
        Float ia1
        Float ia2
        Float ia3 "nullable"
        Float maxMarks "default: 30"
        Float average
        String trend "up | steady | down"
        DateTime updatedAt
    }

    Assignment {
        String id PK "cuid()"
        String title
        String subjectCode "Indexed"
        String subjectName
        String professor
        DateTime dueDate "Indexed"
        String priority "default: Medium"
        Int maxScore "default: 25"
        String description
        String attachedFileUrl "nullable"
        String attachedFilePublicId "nullable"
        DateTime createdAt "default: now()"
        DateTime updatedAt
    }

    AssignmentSubmission {
        String id PK "cuid()"
        String assignmentId FK "onDelete: Cascade"
        String studentId FK "Indexed, onDelete: Cascade"
        String fileUrl
        String filePublicId "nullable"
        DateTime submittedAt "default: now()"
        String status "default: submitted"
        String score "nullable"
        String feedback "nullable"
    }

    Resource {
        String id PK "cuid()"
        String title
        String subjectCode "Indexed"
        String subjectName
        Int semester
        String department
        String type "Lecture Notes, etc."
        String format "PDF, DOCX, etc."
        String fileSize
        String fileUrl
        String filePublicId "nullable"
        String previewSnippet "nullable"
        Int downloadsCount "default: 0"
        Float rating "default: 5.0"
        String uploadedById FK "onDelete: Cascade"
        DateTime createdAt "default: now()"
    }

    IaPaper {
        String id PK "cuid()"
        String subjectCode "Indexed"
        String subjectName
        Int semester
        String iaType "IA-1, IA-2, IA-3, Semester End"
        String academicYear
        Int maxMarks "default: 30"
        String duration
        String fileSize
        String scheme "Indexed with semester"
        Boolean hasSolutionKey "default: true"
        String fileUrl "nullable"
        String filePublicId "nullable"
        DateTime createdAt "default: now()"
    }

    Announcement {
        String id PK "cuid()"
        String title
        String category "Indexed"
        String author
        String content
        Boolean isUrgent "default: false"
        Boolean broadcastWhatsApp "default: false"
        String attachmentName "nullable"
        String attachmentUrl "nullable"
        DateTime createdAt "Indexed, default: now()"
    }

    DocumentEmbedding {
        String id PK "cuid()"
        String subjectCode "Indexed"
        String sourceTitle
        String chunkContent "db.Text"
        String metadata "nullable (JSON string)"
        DateTime createdAt "default: now()"
    }
```

### Detailed Field Breakdown by Model

#### 1. `User` (Table: `users`)
* `id` (`String`): Primary Key, default `cuid()`.
* `usnOrId` (`String`): Unique identifier (e.g., student USN `2JC22CS045` or faculty ID `JCET-FAC-108`). Indexed.
* `email` (`String`): Unique email address. Indexed.
* `passwordHash` (`String`): Bcrypt password hash.
* `name` (`String`): Full name.
* `role` (`String`): Account role, default `"student"`.
* `phone` (`String?`): Optional phone number with country code for WhatsApp alerts.
* `whatsappAlertsEnabled` (`Boolean`): Opt-in flag for notifications, default `true`.
* `department` (`String`): Engineering department.
* `semester` (`Int?`): Current semester (1 to 8).
* `section` (`String?`): Class section (e.g., "A", "B").
* `avatarUrl` (`String?`): Profile image URL.
* `verified` (`Boolean`): Institutional verification flag, default `true`.
* `createdAt` (`DateTime`): Timestamp, default `now()`.
* `updatedAt` (`DateTime`): Auto-updated timestamp (`@updatedAt`).
* **Relations:**
  * `attendances`: `Attendance[]`
  * `iaScores`: `IaScore[]`
  * `assignmentSubmissions`: `AssignmentSubmission[]`
  * `uploadedResources`: `Resource[]`

#### 2. `Attendance` (Table: `attendances`)
* `id` (`String`): Primary Key, default `cuid()`.
* `userId` (`String`): Foreign Key referencing `User.id` (Indexed, `onDelete: Cascade`).
* `subjectCode` (`String`): Course code (e.g., `"21CS61"`). Indexed.
* `subjectName` (`String`): Course title.
* `facultyName` (`String`): Instructor name.
* `attended` (`Int`): Number of classes attended.
* `total` (`Int`): Total number of classes conducted.
* `percentage` (`Float`): `(attended / total) * 100`.
* `status` (`String`): `"safe"` ($\ge 85\%$), `"warning"` ($75-84\%$), or `"critical"` ($< 75\%$).
* `updatedAt` (`DateTime`): Auto-updated timestamp.

#### 3. `IaScore` (Table: `ia_scores`)
* `id` (`String`): Primary Key, default `cuid()`.
* `userId` (`String`): Foreign Key referencing `User.id` (Indexed, `onDelete: Cascade`).
* `subjectCode` (`String`): Course code. Indexed.
* `subjectName` (`String`): Course title.
* `ia1` (`Float`): Marks scored in IA-1.
* `ia2` (`Float`): Marks scored in IA-2.
* `ia3` (`Float?`): Optional marks for IA-3 (improvement test).
* `maxMarks` (`Float`): Maximum test marks, default `30`.
* `average` (`Float`): Calculated average or best-of-two score.
* `trend` (`String`): Performance direction (`"up"`, `"steady"`, `"down"`).
* `updatedAt` (`DateTime`): Auto-updated timestamp.

#### 4. `Assignment` (Table: `assignments`)
* `id` (`String`): Primary Key, default `cuid()`.
* `title` (`String`): Assignment title.
* `subjectCode` (`String`): Course code. Indexed.
* `subjectName` (`String`): Course title.
* `professor` (`String`): Assigning instructor.
* `dueDate` (`DateTime`): Submission deadline. Indexed.
* `priority` (`String`): `"High"`, `"Medium"`, or `"Low"`, default `"Medium"`.
* `maxScore` (`Int`): Maximum marks, default `25`.
* `description` (`String`): Assignment details and instructions.
* `attachedFileUrl` (`String?`): Optional Cloudinary document link for assignment problem statements.
* `attachedFilePublicId` (`String?`): Cloudinary identifier for asset lifecycle management.
* `createdAt` (`DateTime`): Timestamp, default `now()`.
* `updatedAt` (`DateTime`): Auto-updated timestamp.
* **Relations:**
  * `submissions`: `AssignmentSubmission[]`

#### 5. `AssignmentSubmission` (Table: `assignment_submissions`)
* `id` (`String`): Primary Key, default `cuid()`.
* `assignmentId` (`String`): Foreign Key referencing `Assignment.id` (`onDelete: Cascade`).
* `studentId` (`String`): Foreign Key referencing `User.id` (Indexed, `onDelete: Cascade`).
* `fileUrl` (`String`): Cloudinary document URL for student's uploaded solution.
* `filePublicId` (`String?`): Cloudinary public identifier.
* `submittedAt` (`DateTime`): Timestamp, default `now()`.
* `status` (`String`): `"pending"`, `"submitted"`, or `"graded"`, default `"submitted"`.
* `score` (`String?`): Assigned score (e.g., `"24/25"`).
* `feedback` (`String?`): Grader feedback.
* **Constraints:** Composite unique constraint `@@unique([assignmentId, studentId])` preventing duplicate submissions by the same student.

#### 6. `Resource` (Table: `resources`)
* `id` (`String`): Primary Key, default `cuid()`.
* `title` (`String`): Resource title.
* `subjectCode` (`String`): Course code. Indexed.
* `subjectName` (`String`): Course title.
* `semester` (`Int`): Academic semester.
* `department` (`String`): Engineering branch.
* `type` (`String`): `"Lecture Notes"`, `"Question Bank"`, `"Lab Manual"`, `"Syllabus"`, `"Model Solution"`.
* `format` (`String`): File type (`"PDF"`, `"DOCX"`, `"ZIP"`).
* `fileSize` (`String`): Human-readable file size (e.g., `"4.2 MB"`).
* `fileUrl` (`String`): Cloudinary secure URL.
* `filePublicId` (`String?`): Cloudinary public identifier.
* `previewSnippet` (`String?`): Text excerpt for search previews.
* `downloadsCount` (`Int`): Counter, default `0`.
* `rating` (`Float`): Peer review rating, default `5.0`.
* `uploadedById` (`String`): Foreign Key referencing `User.id` (`onDelete: Cascade`).
* `createdAt` (`DateTime`): Timestamp, default `now()`.
* **Indices:** Composite index on `@@index([department, semester])` and `@@index([subjectCode])`.

#### 7. `IaPaper` (Table: `ia_papers`)
* `id` (`String`): Primary Key, default `cuid()`.
* `subjectCode` (`String`): Course code. Indexed.
* `subjectName` (`String`): Course title.
* `semester` (`Int`): Academic semester.
* `iaType` (`String`): `"IA-1"`, `"IA-2"`, `"IA-3"`, or `"Semester End"`.
* `academicYear` (`String`): e.g., `"2024-25"`.
* `maxMarks` (`Int`): Maximum marks, default `30`.
* `duration` (`String`): Examination duration (e.g., `"60 Mins"`).
* `fileSize` (`String`): File size string.
* `scheme` (`String`): VTU scheme (e.g., `"2022 Scheme"`).
* `hasSolutionKey` (`Boolean`): Indicates if answer blueprint is attached, default `true`.
* `fileUrl` (`String?`): Cloudinary secure URL.
* `filePublicId` (`String?`): Cloudinary public identifier.
* `createdAt` (`DateTime`): Timestamp, default `now()`.
* **Indices:** Composite index on `@@index([scheme, semester])` and `@@index([subjectCode])`.
* **Relation Anomaly:** Does **not** link to any `User` model (no `uploadedById` or creator metadata).

#### 8. `Announcement` (Table: `announcements`)
* `id` (`String`): Primary Key, default `cuid()`.
* `title` (`String`): Notice heading.
* `category` (`String`): Category (`"Academics"`, `"Examinations"`, `"Events"`, `"Sports"`). Indexed.
* `author` (`String`): Author display name (stored as a plain unlinked string).
* `content` (`String`): Body text.
* `isUrgent` (`Boolean`): Priority flag, default `false`.
* `broadcastWhatsApp` (`Boolean`): Flag for triggering WhatsApp notifications, default `false`.
* `attachmentName` (`String?`): Optional display name for circular attachment.
* `attachmentUrl` (`String?`): Cloudinary document URL.
* `createdAt` (`DateTime`): Timestamp, default `now()`. Indexed.
* **Relation Anomaly:** Does **not** link to any `User` model. `author` is a raw string without foreign key integrity.

#### 9. `DocumentEmbedding` (Table: `document_embeddings`)
* `id` (`String`): Primary Key, default `cuid()`.
* `subjectCode` (`String`): Course code. Indexed.
* `sourceTitle` (`String`): Document source title.
* `chunkContent` (`String`): Text chunk stored as PostgreSQL `TEXT`.
* `metadata` (`String?`): Optional JSON string containing page and module details.
* `createdAt` (`DateTime`): Timestamp, default `now()`.
* **RAG Anomaly:** Despite documentation claiming `pgvector` vector chunking, there is **no vector column** (`Unsupported("vector")`) in Prisma. Searches run using raw JavaScript substring checks.

---

## 3. Current Authentication & Authorization Flow

### A. User Registration Flow
1. **Frontend (`AuthPage.tsx` lines 80-104):**
   * The user fills in: Full Name, USN, Institutional Email, Department, Semester, Password, and Confirm Password.
   * On submit, `handleRegisterSubmit` runs basic client validations (checks required fields, password length $\ge 6$, password match).
   * **The Defect:** It does not invoke `authApi.register()` or any API call. It simply sets `isLoading = true` and triggers a 700ms `setTimeout`:
     ```typescript
     setIsLoading(true);
     setTimeout(() => {
       setIsLoading(false);
       setRegSuccess(true); // FAKE SUCCESS - No network call made
     }, 700);
     ```
2. **Backend Endpoint (`POST /api/auth/register` in `auth.controller.ts`):**
   * The backend route is implemented but never called by the UI.
   * Expects: `{ usnOrId, email, password, name, department, semester, section, role, phone }`.
   * Checks for duplicate accounts (`usnOrId` or `email`).
   * Hashes the password using `bcrypt.hash(password, 10)`.
   * Inserts the record into the PostgreSQL `User` table.
   * Signs a JWT using `jwt.sign(payload, ENV.JWT_SECRET, { expiresIn: '7d' })`.
   * Returns `{ message, token, user }`.
   * **Security Vulnerability:** Takes `role` directly from `req.body.role` with no restrictions or permission check! Any client can pass `role: "admin"` or `role: "faculty"` during registration.

### B. User Login Flow
1. **Frontend (`AuthPage.tsx` -> `AuthContext.tsx` -> `api.ts`):**
   * Pre-filled with demo credentials: USN `2JC22CS045` and password `jcet2026`.
   * `handleLoginSubmit` waits 600ms and calls `login(usn, password)` from `AuthContext`.
   * `AuthContext.login()` calls `authApi.login(usn, pass)`.
   * `authApi.login` attempts `POST /api/auth/login`.
   * If the request fails (e.g. backend offline, network error, or invalid credentials):
     ```typescript
     // From Frontend/src/services/api.ts
     catch (err) {
       console.warn('Backend login unavailable, using client session fallback:', err);
       localStorage.setItem('jcet_auth_logged_in', 'true');
       return { token: 'mock_token', user: CURRENT_STUDENT };
     }
     ```
   * And in `Frontend/src/context/AuthContext.tsx`:
     ```typescript
     catch (err) {
       console.warn('API login fallback:', err);
       setIsAuthenticated(true);
       localStorage.setItem('jcet_auth_logged_in', 'true');
       return true;
     }
     ```
   * **Result:** **Any username and password will successfully log into the portal** as `CURRENT_STUDENT` (`Rohan M. Verma`).
   * **Password Mismatch Bug:** The seed script (`seed.ts` line 24) sets the demo password to `JCET@2026`. The login UI pre-fills `jcet2026`. If a real database is connected, login with the pre-filled password will fail on bcrypt comparison, trigger the catch block, and fall back to the mock session.
2. **Backend Endpoint (`POST /api/auth/login` in `auth.controller.ts`):**
   * Looks up user by `usnOrId.toUpperCase()` or `email.toLowerCase()`.
   * Compares password with `bcrypt.compare(password, user.passwordHash)`.
   * Signs a JWT containing:
     ```json
     {
       "userId": "cuid...",
       "usnOrId": "2JC22CS045",
       "email": "rohan.verma@jcet.ac.in",
       "role": "student",
       "name": "Rohan M. Verma",
       "department": "Computer Science & Engineering"
     }
     ```
   * Returns `{ token, user }`.

### C. Role Handling & RBAC
* **Role Representation:** The role is an unvalidated string field in PostgreSQL and inside the JWT payload (`student`, `faculty`, or `admin`).
* **Backend Middleware:** [`requireRole(allowedRoles: string[])`](file:///d:/JCET-Bridge/Backend/src/middleware/auth.middleware.ts#L65-L82) verifies if `req.user.role` is included in `allowedRoles`.
* **RBAC Usage:** In the entire backend, **only a single route** uses `requireRole`:
  * `POST /api/announcements` requires `['faculty', 'admin']`.
  * All other routes (`GET /api/resources`, `POST /api/upload`, `GET /api/assignments`, etc.) require only `requireAuth` without role checks.
* **Frontend Role Awareness:** The frontend has **zero role awareness**. The navigation bar, sidebar, and views display student options exclusively. There is no concept of a Lecturer or Admin dashboard in the UI.

### D. Token Storage & Session Management
* **Storage Location:** Stored in browser `window.localStorage` under key `jcet_auth_token`.
* **Session Flag:** Stored in `window.localStorage` under key `jcet_auth_logged_in = 'true'`.
* **Request Attachment:** `Frontend/src/services/api.ts` attaches `Authorization: Bearer <token>` to outbound requests if the token is found in `localStorage`.
* **Logout:** `AuthContext.logout()` removes both `jcet_auth_token` and `jcet_auth_logged_in` from `localStorage` and redirects to `/auth`.

---

## 4. Complete API Route Matrix

The backend defines **17 API endpoints** mounted under `/api` in [`Backend/src/routes/index.ts`](file:///d:/JCET-Bridge/Backend/src/routes/index.ts):

| # | HTTP Method | Endpoint Path | Authentication | Authorization (Role) | Rate Limiting | Controller / Handler File | Implementation State | Frontend Connected? |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `GET` | `/` | Public | None | None | `app.ts` | Fully Implemented (Welcome payload) | No (Direct browser access) |
| **2** | `GET` | `/api/health` | Public | None | General (10k/15m) | `health.routes.ts` | Fully Implemented (Uptime & telemetry) | No |
| **3** | `POST` | `/api/auth/register` | Public | None | Auth Burst (3.5k/5m) | `auth.controller.ts` | Fully Implemented (Bcrypt + Prisma + JWT) | **No** (Stubbed with `setTimeout` in UI) |
| **4** | `POST` | `/api/auth/login` | Public | None | Auth Burst (3.5k/5m) | `auth.controller.ts` | Fully Implemented (Bcrypt + JWT) | **Partial** (Called by `AuthContext`, but fails open on error) |
| **5** | `GET` | `/api/auth/me` | Bearer JWT | None | General (10k/15m) | `auth.controller.ts` | Fully Implemented (Prisma findUnique) | **No** (Dead code in `api.ts`) |
| **6** | `GET` | `/api/academics/attendance` | Bearer JWT | None | General (10k/15m) | `academics.controller.ts` | Fully Implemented (Prisma query + % aggregation) | **No** (TrackRecordView uses `mockData`) |
| **7** | `GET` | `/api/academics/ia-scores` | Bearer JWT | None | General (10k/15m) | `academics.controller.ts` | Fully Implemented (Prisma query) | **No** (TrackRecordView uses `mockData`) |
| **8** | `GET` | `/api/assignments` | Bearer JWT | None | General (10k/15m) | `assignments.controller.ts` | Fully Implemented (Prisma include submissions) | **No** (AssignmentsView uses `mockData`) |
| **9** | `POST` | `/api/assignments/:id/submit` | Bearer JWT | None | General (10k/15m) | `assignments.controller.ts` | Fully Implemented (Prisma upsert submission) | **No** (AssignmentsView simulates via state) |
| **10** | `GET` | `/api/resources` | Bearer JWT | None | General (10k/15m) | `resources.controller.ts` | Fully Implemented (Prisma query + filters) | **No** (ResourcesView uses `mockData`) |
| **11** | `GET` | `/api/ia-papers` | Bearer JWT | None | General (10k/15m) | `resources.controller.ts` | Fully Implemented (Prisma query + filters) | **No** (IaPapersView uses `mockData`) |
| **12** | `GET` | `/api/announcements` | Bearer JWT | None | General (10k/15m) | `announcements.controller.ts` | Fully Implemented (Prisma query) | **No** (AnnouncementsView uses `mockData`) |
| **13** | `POST` | `/api/announcements` | Bearer JWT | `faculty`, `admin` | General (10k/15m) | `announcements.controller.ts` | Fully Implemented (Prisma create + Socket.io emit) | **No** (No frontend UI to post announcements) |
| **14** | `POST` | `/api/upload` | Bearer JWT | None | General (10k/15m) | `upload.routes.ts` | Implemented (Multer + Cloudinary; fallbacks to mock URL) | **No** (No frontend upload form calls this) |
| **15** | `GET` | `/api/calendar/sync-link` | Bearer JWT | None | General (10k/15m) | `calendar.routes.ts` | Fully Implemented (Google Calendar URL builder) | **No** |
| **16** | `GET` | `/api/calendar/export-ics` | Bearer JWT | None | General (10k/15m) | `calendar.routes.ts` | Fully Implemented (RFC 5545 format generator) | **No** |
| **17** | `POST` | `/api/ai/chat` | Bearer JWT | None | General (10k/15m) | `rag.routes.ts` | Implemented (Ollama HTTP call with static fallback) | **No** (AiAssistantView uses local `mockData`) |

---

## 5. Frontend Pages & Data Wiring Matrix

| # | Page Component | Route Path | API Calls Made | Current Data Source | Actual User Experience / Reality |
| :-: | :--- | :--- | :--- | :--- | :--- |
| **1** | `LandingPage.tsx` | `/` | **None** | Static JSX + `navLinks` array | Navigation links redirect unauthenticated users to `/auth`. Theme toggle and mobile drawer work. |
| **2** | `AuthPage.tsx` | `/auth` | `authApi.login()` | Pre-filled state strings | Login delegates to `AuthContext`, which fails open on errors. Registration form only executes a 700ms `setTimeout` and updates local state. |
| **3** | `DashboardLayout.tsx` | `/dashboard` | **None** | Static props | Passes hardcoded notification badges (`pendingAssignmentsCount={3}`, `unreadAnnouncementsCount={2}`). Houses search query state. |
| **4** | `DashboardHome.tsx` | `/dashboard` (index) | **None** | `Frontend/src/data/mockData.ts` | Completely hardcoded. Quick AI widget runs a 450ms `setTimeout` matching 4 keyword strings. Assignment submission runs a 1.8s `setTimeout`. Attendance percentage is calculated from `ATTENDANCE_LIST`. |
| **5** | `ResourcesView.tsx` | `/dashboard/resources` | **None** | `Frontend/src/data/mockData.ts` | Reads `ACADEMIC_RESOURCES`. Department and type filtering happens in browser memory. Downloads trigger on-demand `.txt` blob fallback. |
| **6** | `AssignmentsView.tsx` | `/dashboard/assignments` | **None** | `Frontend/src/data/mockData.ts` | Reads `ASSIGNMENTS`. Tab switching (All, Pending, Submitted) works in memory. Submitting coursework modifies local state with a 1.2s `setTimeout`. |
| **7** | `IaPapersView.tsx` | `/dashboard/ia-papers` | **None** | `Frontend/src/data/mockData.ts` | Reads `IA_PAPERS`. Scheme/type dropdowns filter in-memory array. Downloads trigger placeholder blob downloader. |
| **8** | `TrackRecordView.tsx` | `/dashboard/track-record` | **None** | `mockData.ts` + in-file array | Reads `CURRENT_STUDENT`, `ATTENDANCE_LIST`, `IA_SCORES`, and in-file `semesterHistory` array. No live database connection. |
| **9** | `AiAssistantView.tsx` | `/dashboard/ai-assistant` | **None** | `Frontend/src/data/mockData.ts` | Reads `INITIAL_CHAT_MESSAGES` and `AI_KNOWLEDGE_BASE`. Queries are matched against 4 hardcoded string branches (`dijkstra`, `syllabus`, `sgpa`, `agile`) with a 550ms `setTimeout`. |
| **10** | `AnnouncementsView.tsx` | `/dashboard/announcements` | **None** | `Frontend/src/data/mockData.ts` | Reads `ANNOUNCEMENTS`. Clicking "Circular PDF" only displays a temporary toast; no PDF is fetched or opened. |
| **11** | `SettingsView.tsx` | `/dashboard/settings` | **None** | `Frontend/src/data/mockData.ts` | Displays `CURRENT_STUDENT`. Saving alerts triggers a 2.5s `setTimeout` showing "Preferences Saved!" without persisting to any API or storage. |
| **12** | `FloatingChatbot.tsx` | Embedded on all pages | **None** | `Frontend/src/data/mockData.ts` | Floating popover with auth check. Queries run against local `AI_KNOWLEDGE_BASE` with 450ms `setTimeout`. |

---

## 6. Security & Vulnerability Analysis

```
┌────────────────────────────────────────────────────────────────────────┐
│                      SECURITY AUDIT FINDINGS                           │
├────────────────────────────────┬─────────────────┬─────────────────────┤
│ Issue                          │ Severity        │ Location            │
├────────────────────────────────┼─────────────────┼─────────────────────┤
│ 1. Privilege Escalation        │ CRITICAL        │ auth.controller.ts  │
│ 2. Hardcoded Fallback Secret   │ HIGH            │ env.ts / .env.ex    │
│ 3. Fail-Open Auth Bypass       │ HIGH            │ AuthContext / api.ts│
│ 4. Plain LocalStorage Token    │ HIGH            │ AuthContext / api.ts│
│ 5. Unsanitized Cloudinary Dir  │ MEDIUM          │ upload.routes.ts    │
│ 6. Zip File Upload Risk        │ MEDIUM          │ upload.middleware.ts│
│ 7. Missing Schema Validation   │ MEDIUM          │ Backend Controllers │
│ 8. Unauthenticated User Read   │ LOW             │ auth.controller.ts  │
└────────────────────────────────┴─────────────────┴─────────────────────┘
```

### 1. [CRITICAL] Privilege Escalation on Registration
* **File:** [`Backend/src/controllers/auth.controller.ts#L68`](file:///d:/JCET-Bridge/Backend/src/controllers/auth.controller.ts#L68)
* **Code:**
  ```typescript
  const newUser = await prisma.user.create({
    data: {
      ...
      role: role || 'student', // Directly trusts user-supplied role!
    }
  });
  ```
* **Impact:** Any unauthenticated attacker registering an account can submit `{"role": "admin"}` or `{"role": "faculty"}` in their JSON body. The backend blindly writes this into the database and issues an Admin/Faculty JWT.

### 2. [HIGH] Hardcoded Fallback JWT Secret & Exposed Keys
* **File:** [`Backend/src/config/env.ts#L10`](file:///d:/JCET-Bridge/Backend/src/config/env.ts#L10) and [`Backend/.env.example#L10`](file:///d:/JCET-Bridge/Backend/.env.example#L10)
* **Code:**
  ```typescript
  JWT_SECRET: process.env.JWT_SECRET || 'jcet_bridge_default_jwt_secret',
  ```
* **Impact:** If `JWT_SECRET` is missing in the production environment, the server silently falls back to a publicly visible default string. Attackers can forge valid JWT tokens for any user or role.

### 3. [HIGH] Client-Side "Fail-Open" Authentication Bypass
* **Files:** [`Frontend/src/context/AuthContext.tsx#L31-L36`](file:///d:/JCET-Bridge/Frontend/src/context/AuthContext.tsx#L31-L36) and [`Frontend/src/services/api.ts#L78-L83`](file:///d:/JCET-Bridge/Frontend/src/services/api.ts#L78-L83)
* **Impact:** Any network failure or HTTP 401 Unauthorized returned by the backend is caught and suppressed, setting `isAuthenticated = true` and `jcet_auth_logged_in = 'true'`. Anyone can type arbitrary strings into the login form and bypass authentication.

### 4. [HIGH] Insecure Token Storage (XSS Vulnerability)
* **Files:** `Frontend/src/services/api.ts` and `Frontend/src/context/AuthContext.tsx`
* **Impact:** Tokens are stored directly in `window.localStorage`. Any third-party dependency injection or Cross-Site Scripting (XSS) vulnerability allows malicious scripts to extract the student's JWT token via `localStorage.getItem('jcet_auth_token')`. Tokens should ideally be stored in `HttpOnly`, `SameSite=Strict`, `Secure` cookies.

### 5. [MEDIUM] Unsanitized Folder Injection in Cloudinary Upload
* **File:** [`Backend/src/routes/upload.routes.ts#L25`](file:///d:/JCET-Bridge/Backend/src/routes/upload.routes.ts#L25)
* **Code:**
  ```typescript
  const folder = (req.body.folder as string) || 'jcet_bridge_docs';
  const cloudinaryResult = await uploadBufferToCloudinary(req.file.buffer, folder);
  ```
* **Impact:** The `folder` parameter is read directly from `req.body.folder` without sanitization. An attacker can pass directory traversal sequences (`../../system_assets`) to pollute or overwrite Cloudinary folders.

### 6. [MEDIUM] Unrestricted Zip File Uploads Without Content Inspection
* **File:** [`Backend/src/middleware/upload.middleware.ts#L19-L20`](file:///d:/JCET-Bridge/Backend/src/middleware/upload.middleware.ts#L19-L20)
* **Impact:** `ALLOWED_MIME_TYPES` includes `application/zip` and `application/x-zip-compressed` up to 15MB. Multer does not inspect the contents of uploaded ZIP files. Malicious binaries, scripts, or zip-bombs could be uploaded and distributed through the student repository.

### 7. [MEDIUM] Absence of Strict Input Validation Schemas
* **Impact:** Neither the backend nor the frontend uses a validation library (such as **Zod**, **Yup**, or **Joi**). Incoming HTTP bodies (`req.body`) in registration, announcement creation, assignment submission, and search queries are read with raw property access without type coercion, length caps, or regex sanitization.

### 8. [LOW] Lack of Database Foreign Key Constraints on Public Announcements
* **File:** [`Backend/prisma/schema.prisma#L202-L217`](file:///d:/JCET-Bridge/Backend/prisma/schema.prisma#L202-L217)
* **Impact:** `Announcement.author` is stored as a raw unlinked `String` rather than referencing `User.id`. Anyone with faculty/admin role can post announcements under any arbitrary faculty name or official title (identity spoofing).

---

## 7. Dead Code, Unused Dependencies, TypeScript & Build Health

### A. Build & Compilation Health
* **Backend Build:**
  * Ran `npx tsc --noEmit` inside `Backend/`: **Passed with 0 errors**.
  * Server entry point [`Backend/src/app.ts`](file:///d:/JCET-Bridge/Backend/src/app.ts) compiles cleanly.
* **Frontend Build:**
  * Ran `npx tsc --noEmit` inside `Frontend/`: **Passed with 0 errors**.
  * Ran `npm run build` (`vite build`) inside `Frontend/`:
    * Transformed 1,689 modules in 1.59s.
    * Emitted `dist/assets/index-BvM7dJ_P.css` (58.85 kB) and `dist/assets/index-77E0d_P9.js` (434.10 kB).
    * Build succeeded with 1 deprecation warning:
      > `(!) Your Vite config uses features that are unsupported by configLoader: 'native': __dirname (vite.config.ts:11:27). Use import.meta.dirname instead.`

### B. Dead Code Audit
1. **`Frontend/src/services/api.ts`:**
   * Contains 246 lines of fetch methods: `academicsApi.getAttendance()`, `academicsApi.getIaScores()`, `assignmentsApi.getAssignments()`, `assignmentsApi.submit()`, `resourcesApi.getResources()`, `resourcesApi.getIaPapers()`, `announcementsApi.getAnnouncements()`, and `aiAssistantApi.askQuestion()`.
   * **Every single one of these methods is dead code**. Not a single page component imports or invokes them.
2. **`Frontend/public/_redirects` vs. `Frontend/vercel.json`:**
   * Both files exist in parallel. `_redirects` is Netlify-specific (`/* /index.html 200`), whereas `vercel.json` contains Vercel route rewrite rules. One of them is dead depending on the chosen host.

### C. Unused & Missing Dependencies

#### Frontend (`Frontend/package.json`):
* **`motion` (`^12.23.24`):** Installed in `dependencies`, but practically unutilized across views (Tailwind CSS standard transition classes like `animate-in fade-in` are used instead).
* **Missing `socket.io-client`:** The backend architecture exposes a WebSocket server on port 5000 (`socket.io`), but the frontend has no WebSocket client package installed to listen for live alerts.

#### Backend (`Backend/package.json`):
* **Redundant `dotenv` Invocations:** `dotenv.config()` is called in `env.ts`, `cloudinary.ts`, and `whatsapp.service.ts` independently. It should be initialized once at server launch in `app.ts`.

---

## 8. Gap Analysis: New Product Vision vs. Current Codebase

Below is an analysis contrasting the **new product vision** against the **current codebase state**, detailing what must be created, modified, or removed.

```mermaid
flowchart TD
    subgraph Current["Current Codebase State"]
        C1["Roles: student, faculty, admin (Single Student UI)"]
        C2["Ollama (Local Llama 3.2) + Naive Text Match"]
        C3["No Library Models or Logic"]
        C4["No QR Code Capabilities"]
        C5["WhatsApp: Attendance alerts only (Simulated)"]
        C6["No Marks Calculator"]
    end

    subgraph Vision["New Product Vision Target"]
        V1["3 Explicit Roles: Student, Lecturer, Librarian"]
        V2["Google Gemini API + Vector RAG over Notes"]
        V3["Library Booking System (Books, Slots, Inventory)"]
        V4["Librarian QR Code Scanner for Book Pickup"]
        V5["WhatsApp Booking Allotment & Return Reminders"]
        V6["Student Internal Marks Calculator"]
    end

    Current -.->|Transform Architecture| Vision
```

### Gap Matrix & Implementation Roadmap

| Vision Requirement | Current Codebase State | Required Architecture & Database Changes | Required Frontend Changes |
| :--- | :--- | :--- | :--- |
| **1. Three Separate Account Types (Student, Lecturer, Librarian)** | Prisma has `role: "student" \| "faculty" \| "admin"`. Frontend has only one single dashboard view designed exclusively for students. | 1. Update `User.role` enum in Prisma: `STUDENT`, `LECTURER`, `LIBRARIAN`.<br>2. Restrict registration so users cannot self-assign Lecturer or Librarian roles.<br>3. Implement role-based route middleware on all endpoints. | 1. Create role-based navigation guards.<br>2. Build 3 distinct dashboard views (`StudentDashboard`, `LecturerDashboard`, `LibrarianDashboard`).<br>3. Update `Sidebar.tsx` to display role-specific links. |
| **2. Public Lecturer Announcements & Notes** | Backend has `POST /api/announcements` (role-checked). Backend **has no endpoint** to upload notes (`Resource` model). Frontend has no UI for lecturers to post anything. All views are blocked behind login. | 1. Add `POST /api/resources` route with Multer + Cloudinary upload, restricted to `LECTURER`.<br>2. Add public read endpoints (`GET /api/public/resources`, `GET /api/public/announcements`) that bypass auth. | 1. Move notes and announcements browsing to a public portal view on `LandingPage.tsx`.<br>2. Build a Lecturer Portal with forms to publish circulars and upload notes. |
| **3. Student IA & Semester Papers Access + Upload** | Only `IaPaper` model exists. No separate Semester Papers table or field. No student upload capability (only pre-seeded mock archive). | 1. Update Prisma schema to add `SemesterPaper` model or add `category: "IA" \| "SEMESTER_END"` with `uploadedByStudentId` relation.<br>2. Add `POST /api/papers/upload` route. | 1. Add upload modal for students in `IaPapersView.tsx`.<br>2. Separate navigation tabs for Internal Assessment Papers vs. VTU Semester Final Papers. |
| **4. Student Internal Marks Calculator** | Completely missing. Only static past marks tables are rendered in `TrackRecordView.tsx`. | 1. Create calculator logic utility with VTU CIE calculation formula:<br>$\text{CIE} = \text{Average}(\text{IA}_1, \text{IA}_2, \text{IA}_3) + \text{Assignment Marks} + \text{Quiz/Lab Marks}$. | 1. Build an interactive calculator component where students can adjust projected IA and assignment scores to predict required semester-end exam marks to achieve target SGPAs. |
| **5. Library Book Booking System** | **Completely missing**. Zero models, zero controllers, zero UI. | 1. Create Prisma models: `Book` (ISBN, title, author, copiesAvailable), `BookBooking` (bookingId, studentId, bookId, status: `BOOKED`, `PICKED_UP`, `RETURNED`, `CANCELLED`, pickupSlot, returnDeadline, qrCodeToken).<br>2. Create `/api/library/books` and `/api/library/book` endpoints. | 1. Build a Library Catalog page with search, availability status, and "Book Now" modal.<br>2. Build a "My Bookings" tab for students showing active bookings and pickup countdowns. |
| **6. Librarian QR Code Pickup Verification** | **Completely missing**. Zero QR scanner logic or librarian interfaces. | 1. Add endpoint `POST /api/library/verify-pickup` that accepts scanned `qrCodeToken`, marks status as `PICKED_UP`, and calculates return date (e.g. +14 days). | 1. Install QR generator (`qrcode.react`) on student booking card.<br>2. Install HTML5 camera scanner (`html5-qrcode`) on Librarian dashboard to scan students' phones at pickup. |
| **7. WhatsApp Booking & Return Reminders** | WhatsApp service only handles attendance drops and assignments. Currently simulated in console. | 1. Add `booking_allotment` and `return_reminder` message types to `whatsapp.service.ts`.<br>2. Integrate with actual Meta Graph API or Twilio WhatsApp API.<br>3. Schedule recurring cron jobs for due-date reminders. | 1. Trigger WhatsApp confirmation automatically upon booking creation and pickup verification. |
| **8. Gemini AI Chatbot with Notes RAG (Replacing Ollama)** | Backend uses local Ollama (`llama3.2`) with text keyword lookup. Frontend uses hardcoded mock data. | 1. Install Google Gen AI SDK (`@google/genai`).<br>2. Replace `rag.service.ts` with Gemini API client (`gemini-2.5-flash` or `gemini-1.5-pro`).<br>3. Implement a proper text extraction and embedding pipeline for uploaded lecturer notes. | 1. Rewire `AiAssistantView.tsx` and `FloatingChatbot.tsx` to call `POST /api/ai/chat`.<br>2. Stream Gemini response tokens to the UI. |

---

## Conclusion & Recommended Next Step

The JCET-Bridge project currently presents an impressive visual facade with modern Tailwind styling and clean React components, but operates entirely detached from its backend. 

To transition this codebase into the new product vision:
1. **First Priority:** Re-architect the Prisma schema with the new roles (`STUDENT`, `LECTURER`, `LIBRARIAN`) and the library models (`Book`, `BookBooking`).
2. **Second Priority:** Replace the local Ollama stub with the official Google Gemini SDK and wire the frontend chat components to the real API.
3. **Third Priority:** Implement the library booking workflow, QR code generation/scanning, and WhatsApp notification dispatchers.
4. **Fourth Priority:** Connect frontend views to `Frontend/src/services/api.ts`, eliminating the mock fallbacks and securing the authentication flow.
