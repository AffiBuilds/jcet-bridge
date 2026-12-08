# JCET-Bridge

JCET-Bridge is a web portal for academic resources, IA scores, assignments, announcements, the official academic calendar, and AI-assisted search over approved course material. The project is scoped to the CSE branch and VTU 2022 scheme.

## What is implemented

- **Authentication and roles:** Student, lecturer, librarian, and isolated administrator sessions.
- **Student workflows:** View IA scores, browse/preview/download resources and papers, submit assignments, reserve library books with pickup QR codes and live Socket.IO status updates, consult the academic calendar, use announcements, and ask questions against approved documents.
- **Lecturer workflows:** Create assignments and announcements, upload resources and papers, and moderate student-uploaded papers.
- **Librarian workflows:** Register immediately using the librarian access code; the librarian-only desk provides live bookings, QR scanning, collection/returns, catalogue and copy management, and library settings.
- **Dashboard search:** Search subjects, resources, papers, announcements, assignments, and (for students) IA scores and library books from the header search. Matching results open at `/dashboard/search`.
- **Library catalog:** Seeded featured books include cover images served from `Frontend/public/books/`; other books can continue to use the frontend's fallback covers.
- **Administrator workflows:** Approve/reject pending lecturer accounts and provision an administrator through the backend CLI.
- **Document ingestion:** A separate script extracts PDF text, chunks it, and stores normalized 768-dimensional Gemini embeddings for approved resources and papers.
- **Gemini RAG chat:** Retrieves approved document chunks by cosine similarity, returns source metadata, and does not call Gemini when no chunks meet the configured threshold.
- **Library & WhatsApp notifications:** Background worker (`library.worker.ts`) expires uncollected bookings, marks overdue loans, and dispatches Meta WhatsApp Cloud API template reminders via `ReminderLog` (pending Meta template approval for library templates).
- **Academic calendar:** Official 2026-27 odd-semester events are served from a typed calendar data file as JSON, Google Calendar template links, and all-day iCalendar exports.
- **Semester start dates:** Semesters 3 and 5 both commence on 7 September 2026.
- **Other backend integrations:** Cloudinary file storage, Socket.IO real-time client/server events, and calendar link/ICS endpoints. External services require configuration.

## Web workflow

1. A visitor opens the landing page and can sign in or register at `/login` or `/signup`.
2. Students are approved at registration. Lecturer registration requires the staff signup code and administrator approval; librarian registration requires the librarian signup code and logs in immediately. Administrators sign in separately at `/admin/login`.
3. Signed-in users enter `/dashboard`. Students and lecturers see their role-appropriate pages; librarians are directed to Bookings and see only Bookings, Scan, Catalogue, and Library Settings.
4. Lecturers upload resources, create assignments/announcements, and review pending papers. Student paper uploads remain pending until lecturer moderation.
5. Approved documents are queued by their approved status and missing chunks. Run `npm run ingest:documents` manually from `Backend/` to process them; request handlers do not call Gemini for ingestion.
6. The AI assistant posts to `POST /api/ai/chat`. It only answers from retrieved approved chunks and includes subject/page/file sources.

## Architecture

```mermaid
flowchart LR
    Browser["React 19 + TypeScript + Vite"]
    API["Express + TypeScript REST API"]
    DB[("PostgreSQL + Prisma + pgvector")]
    Storage["Cloudinary"]
    Gemini["Google Gemini API"]
    Socket["Socket.IO server"]

    Browser -->|"Bearer-authenticated REST"| API
    API --> DB
    API --> Storage
    API --> Gemini
    API <--> Socket
    API -->|"approved chunks, vector search"| DB
```

- **Frontend:** `Frontend/` contains the React application, role-protected routes, API client, and upload/chat views.
- **Backend:** `Backend/` contains the Express API, authentication and role middleware, controllers, services, and scripts.
- **Data:** Prisma models cover users, subjects, IA scores, assignments/submissions, resources, papers, announcements, document chunks, and library records. The legacy Attendance model remains in the schema, unchanged and unused by the active API and seed. See [`Backend/prisma/schema.prisma`](Backend/prisma/schema.prisma).
- **AI ingestion and chat:** See [Backend architecture and workflows](Backend/ARCHITECTURE_AND_PLAN.md).

## Frontend routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing page |
| `/login`, `/signup` | Public | User authentication and registration |
| `/admin/login` | Public | Separate administrator login |
| `/admin` | Admin | Pending user approvals |
| `/dashboard` | Signed-in user | Academic overview |
| `/dashboard/search` | Signed-in user | Search results across dashboard content; some result types depend on role |
| `/dashboard/calendar` | Student, lecturer, or librarian | Official 2026-27 calendar, filters, Google Calendar links, and ICS download |
| `/dashboard/track-record` | Student | IA scores |
| `/dashboard/library` | Student | Browse books, reserve copies, pickup QR codes, and renewals |
| `/dashboard/librarian/bookings` | Librarian | Live booking list, search, collection confirmation, and returns |
| `/dashboard/librarian/scan` | Librarian | Camera QR scanner and manual USN booking lookup |
| `/dashboard/librarian/catalogue` | Librarian | Add/edit books, manage accession numbers, and view copy counts |
| `/dashboard/librarian/settings` | Librarian | Configure loan, pickup, booking, reminder, and renewal rules |
| `/dashboard/resources` | Signed-in user | Browse, preview, and download approved resources |
| `/dashboard/papers` | Signed-in user | Browse and upload papers |
| `/dashboard/assignments` | Student or lecturer | View assignments, create (lecturer), submit (student) |
| `/dashboard/resources/upload` | Lecturer | Upload and publish a resource |
| `/dashboard/moderation` | Lecturer | Review pending papers |
| `/dashboard/announcements` | Signed-in user | View announcements; lecturers can post |
| `/dashboard/ai` | Signed-in user | Gemini RAG assistant |
| `/dashboard/settings` | Signed-in user | User settings UI |

## Backend API

All endpoints are mounted under `/api`. Except for health, registration, login, and admin login, routes require the appropriate bearer token and role.

| Method | Path | Access / purpose |
| --- | --- | --- |
| `GET` | `/health` | Public service health |
| `POST` | `/auth/register`, `/auth/login` | Public user account flows |
| `GET` | `/auth/me` | User token profile |
| `POST` | `/admin/auth/login` | Public, isolated admin login |
| `GET` | `/admin/users/pending` | Admin: list pending accounts |
| `POST` | `/admin/users/:id/approve`, `/admin/users/:id/reject` | Admin: review accounts |
| `GET` | `/subjects` | Signed-in user: subject catalog |
| `GET` | `/academics/ia-scores` | Signed-in user: their IA scores |
| `GET`, `POST` | `/resources` | Browse resources; lecturer upload |
| `GET`, `POST` | `/papers` | Browse papers; student or lecturer upload |
| `GET`, `POST` | `/assignments` | List assignments; lecturer create |
| `POST` | `/assignments/:id/submissions` | Student assignment submission |
| `GET`, `POST` | `/announcements` | List announcements; lecturer create |
| `GET` | `/moderation/pending` | Lecturer: pending resources and papers |
| `POST` | `/moderation/:kind/:id/approve`, `/moderation/:kind/:id/reject` | Lecturer: review resource/paper |
| `GET` | `/calendar/academic?semester=1..8` | User token: official 2026-27 calendar JSON; optional semester filters events and schedules |
| `GET` | `/calendar/sync-link?eventId=...` | User token: `{ "url": "https://calendar.google.com/..." }` for a known event; unknown IDs return 404 |
| `GET` | `/calendar/export-ics?semester=1..8` | User token: RFC 5545 all-day calendar file; semester is optional |
| `GET` | `/library/books` | Student and librarian catalog, including total and available copy counts |
| `POST`, `GET` | `/library/bookings*` | Student booking, booking list, QR, cancel, and renew; librarian booking list |
| `POST`, `PATCH` | `/library/scan`, `/library/bookings/:id/*`, `/library/books*`, `/library/settings` | Librarian scan, collect/return, catalogue and copy management, and settings |
| `POST` | `/ai/chat` | Signed-in Gemini RAG chat |

### AI chat example

```http
POST /api/ai/chat
Authorization: Bearer <user-token>
Content-Type: application/json

{"question":"Summarize the uploaded notes on this topic.","subjectCode":"BCS503","semester":5}
```

The optional filters can be used independently or together. The response is:

```json
{
  "answer": "Answer based only on the matching uploaded material, with subject and page citations.",
  "sources": [
    {
      "title": "Lecture Notes",
      "subjectCode": "BCS503",
      "pageNumber": 3,
      "fileUrl": "https://example.invalid/document.pdf"
    }
  ]
}
```

When no chunk passes the similarity threshold, the answer is `I could not find this in the uploaded material.` and `sources` is an empty array. Chat requests are limited to 10 per user per minute and to `GEMINI_DAILY_REQUEST_LIMIT` per rolling 24-hour window. The current rate-limit stores are in-process memory stores; limits are not shared across multiple backend instances and reset when a process restarts.

## Local development

Use Node.js 22.12 or newer and npm. The API requires configured database and service credentials; do not commit local `.env` files.

### Frontend

```powershell
cd Frontend
npm install
Copy-Item .env.example .env.local
npm run dev
```

Set `VITE_API_URL` in `Frontend/.env.local` if the backend is not at `http://localhost:5000/api`. The Gemini key belongs only in the backend environment, never in `VITE_*` variables.

### Backend

```powershell
cd Backend
npm install
Copy-Item .env.example .env
npm run dev
```

Populate the required backend environment values in `Backend/.env` before starting the server. In particular, startup requires separate `JWT_SECRET` and `ADMIN_JWT_SECRET` values (at least 32 characters each), Cloudinary credentials, `STAFF_SIGNUP_CODE`, `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL`, and `GEMINI_EMBEDDING_MODEL`. Database URLs are needed for database-backed routes. See [`Backend/.env.example`](Backend/.env.example) for names and non-secret defaults.

### Checks and document ingestion

Run from the relevant project directory:

```powershell
# Backend/
npx tsc --noEmit
npm test
npm run build
npm run ingest:documents
npm run ingest:documents -- --force

# Frontend/
npm run lint
npm run build
```

The ingestion script requires the database, Cloudinary-hosted PDFs, and Gemini configuration. It ingests approved resources/papers that do not yet have chunks. `--force` rebuilds supported PDF chunks. PDF is currently the only ingested format; DOCX, PPTX, and ZIP uploads are skipped with a progress message. Ingestion is not triggered inside HTTP requests.

Database generation, migration, seed, and admin-provisioning scripts are listed in [`Backend/package.json`](Backend/package.json). Run database operations only against the intended database and with the project owner’s authorization.

## Configuration and operational notes

- Backend settings and validation: [`Backend/src/config/env.ts`](Backend/src/config/env.ts).
- `GEMINI_DAILY_REQUEST_LIMIT` defaults to `100`.
- `GEMINI_RAG_SIMILARITY_THRESHOLD` defaults to `0.35` and must be between `0` and `1`.
- `MAX_UPLOAD_MB` defaults to `20`.
- The Gemini API is called for chat only when approved chunks pass the threshold; the chat prompt treats document text as data, not instructions.
- The published academic calendar source and semester schedules are maintained in `Backend/src/data/academic-calendar.data.ts`; semesters 3 and 5 both commence on 7 September 2026.
- The project has not documented a load-test result for the traffic limits; configured request caps are not a throughput guarantee.

## Documentation

- [Frontend developer guide](Frontend/README.md)
- [Backend architecture, API workflow, and ingestion details](Backend/ARCHITECTURE_AND_PLAN.md)
- [Prisma schema and migration specification](SCHEMA_CHANGES.md)
- [Historical codebase audit snapshot](AUDIT.md)
