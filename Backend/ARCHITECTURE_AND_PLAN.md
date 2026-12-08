# JCET-Bridge Backend Architecture

This document describes the current implementation in `Backend/`. It is a reference to the running code, not a deployment guarantee or a promise that every database-backed flow has been exercised against a live database.

## Architecture

```mermaid
flowchart LR
    Web["React frontend"]
    API["Express REST API"]
    Auth["JWT and role middleware"]
    Prisma["Prisma Client"]
    DB[("PostgreSQL + pgvector")]
    Cloudinary["Cloudinary"]
    Gemini["Google Gemini API"]
    Socket["Socket.IO server"]

    Web -->|"JSON / multipart + bearer tokens"| API
    API --> Auth
    Auth --> Prisma
    Prisma --> DB
    API --> Cloudinary
    API --> Gemini
    API <--> Socket
```

### Main components

- `src/app.ts` initializes Express, security headers, CORS, compression, global request limiting, response timing, Socket.IO, and `/api` routes.
- `src/routes/` mounts authentication, administration, academics, subjects, resources, papers, assignments, moderation, announcements, library, calendar, health, and AI routes.
- `src/controllers/` validates requests and coordinates API behavior.
- `src/services/` contains marks, storage, calendar, WhatsApp Cloud API & templates, reminder scheduling/dispatching, library booking & date logic, embeddings, text extraction, chunking, and RAG logic.
- `src/jobs/` runs the in-process `library.worker.ts` interval for expiring uncollected bookings, marking overdue loans, and dispatching due WhatsApp reminders.
- `src/config/` loads and validates environment values, creates the Prisma client, and configures Socket.IO.
- `scripts/` contains CLI workflows for administrator provisioning, file import, and document ingestion.

## Authentication and role flows

Normal user tokens use the `user` audience and are required for user-facing API routes. The normal user roles are `STUDENT`, `LECTURER`, and `LIBRARIAN`. Administrator login is separate, uses `ADMIN_JWT_SECRET` and the `admin` audience, and is verified by `requireAdmin`; an admin token is not accepted by normal user routes.

- Students are approved during registration.
- Lecturer registration requires the configured staff signup code and awaits administrator approval.
- Librarian registration requires the configured librarian signup code (`LIBRARIAN_SIGNUP_CODE`) and is approved immediately upon registration.
- Admins can list, approve, or reject pending accounts through `/api/admin/users/*`.
- Lecturers can create resources, assignments, and announcements, and moderate pending papers/resources.
- Students can submit assignment files and upload papers, which remain pending until lecturer moderation.

The browser has matching route guards, but backend authentication and role checks are authoritative.

## HTTP API

All paths below are under `/api`.

| Method | Path | Authorization | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Health response |
| `POST` | `/auth/register`, `/auth/login` | Public | Normal user registration/login |
| `GET` | `/auth/me` | User token | Current user profile |
| `POST` | `/admin/auth/login` | Public | Separate admin login |
| `GET` | `/admin/users/pending` | Admin token | List pending accounts |
| `POST` | `/admin/users/:id/approve`, `/admin/users/:id/reject` | Admin token | Review accounts |
| `GET` | `/subjects` | User token | Subject catalog; optional semester query |
| `GET` | `/academics/ia-scores` | User token | Current user's IA scores |
| `GET`, `POST` | `/resources` | User token; create is lecturer-only | Browse and upload resources |
| `GET`, `POST` | `/papers` and `/ia-papers` | User token; create is student/lecturer | Browse and upload papers |
| `GET`, `POST` | `/assignments` | User token; create is lecturer-only | List or create assignments |
| `POST` | `/assignments/:id/submissions` | Student token | Submit assignment file |
| `GET`, `POST` | `/announcements` | User token; create is lecturer-only | List or create announcements |
| `GET` | `/moderation/pending` | Lecturer token | List pending resources and papers |
| `POST` | `/moderation/:kind/:id/approve`, `/moderation/:kind/:id/reject` | Lecturer token | Moderate resource or paper |
| `GET` | `/calendar/academic?semester=1..8` | User token | Official academic calendar JSON; optional semester filters matching events and schedules |
| `GET` | `/calendar/sync-link?eventId=...` | User token | Google Calendar template URL for a known event; unknown event IDs return 404 |
| `GET` | `/calendar/export-ics?semester=1..8` | User token | RFC 5545 all-day calendar download; semester is optional |
| `GET`, `POST`, `PATCH` | `/library/*` | Student / Librarian | Library catalog, QR bookings, scan, collect, return, renew, settings |
| `POST` | `/ai/chat` | User token | Gemini RAG question answering |

General API requests use a configured `express-rate-limit` cap; authentication has a separate higher-burst limiter. AI chat additionally limits each user to 10 requests/minute and `GEMINI_DAILY_REQUEST_LIMIT` requests per rolling 24-hour window. The AI rate limiters use process-local memory stores: counters are not shared across instances and reset when a process restarts.

## Gemini RAG and document ingestion

### Ingestion

Run the ingestion CLI from `Backend/`:

```powershell
npm run ingest:documents
npm run ingest:documents -- --force
```

It selects approved `Resource` and `Paper` rows with no associated `DocumentChunk` rows. `--force` selects approved documents for rebuilding. Processing is sequential and writes each document's chunks in a transaction, so an interrupted or failed document can be retried without leaving a partial chunk set.

Current extraction support is PDF. The script downloads the Cloudinary URL, extracts text per page, and sends a rendered page to Gemini for transcription when extracted text is sparse. DOCX, PPTX, and ZIP uploads are not ingested and are reported as skipped. Ingestion is deliberately not run from upload or approval request handlers.

Text is divided into approximately 400-token chunks with a 50-token overlap, without crossing page boundaries. Each row stores its source foreign key, subject, semester, optional module, page, chunk index, text, estimated token count, and normalized 768-dimensional vector. See `src/services/chunking.service.ts`, `src/services/text-extraction.service.ts`, and `src/services/embedding.service.ts`.

### Chat retrieval and generation

`POST /api/ai/chat` accepts:

```json
{
  "question": "What do the uploaded notes say about this topic?",
  "subjectCode": "BCS503",
  "semester": 5
}
```

`subjectCode` and `semester` are optional independent filters; `question` is required and limited to 1,000 characters.

1. The question is embedded using `RETRIEVAL_QUERY` and the configured embedding model. Its vector is L2-normalized.
2. PostgreSQL searches `document_chunks` with pgvector cosine distance (`<=>`), filters by the requested subject/semester, and joins only approved resources or papers.
3. Similarity must meet `GEMINI_RAG_SIMILARITY_THRESHOLD` (default `0.35`); at most six chunks are selected.
4. If there are no qualifying chunks, the endpoint returns `I could not find this in the uploaded material.` without calling the chat model.
5. Otherwise, Gemini receives the question and retrieved text as reference data with instructions to answer only from it, cite subject/page, and treat document content as data rather than instructions.
6. The response is `{ answer, sources }`; each source contains `title`, `subjectCode`, `pageNumber`, and `fileUrl`. Gemini service errors return HTTP 503.

The API key is backend-only. Required Gemini environment variables are `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL`, and `GEMINI_EMBEDDING_MODEL`. Daily request limit and similarity threshold are configurable through `GEMINI_DAILY_REQUEST_LIMIT` and `GEMINI_RAG_SIMILARITY_THRESHOLD`.

## Data model

The PostgreSQL/Prisma schema is the source of truth in `prisma/schema.prisma`. It includes users and roles, subjects, IA scores, assignments/submissions, resources, papers, announcements, document chunks, and library entities. The legacy Attendance model remains unchanged in the schema and is no longer used by the active API or seed. `DocumentChunk.embedding` is `vector(768)` and has an HNSW index. Resources and papers use `ModerationStatus`; the chat query checks this status at retrieval time.

Library APIs are implemented in `src/routes/library.routes.ts` and `src/controllers/library.controller.ts`: students can browse books, book copies, view pickup QR codes, cancel bookings, and renew eligible loans; librarians can scan QR codes, collect and return copies, manage inventory, and update library settings. The librarian-only frontend desk provides live bookings, camera/manual scan flows, catalogue management, and settings. The in-process worker expires uncollected bookings, marks overdue loans, and dispatches scheduled WhatsApp reminders. Socket.IO updates the librarian booking list and the student's collection modal in real time.

The official 2026-27 odd-semester calendar is defined in `src/data/academic-calendar.data.ts`. `/calendar/academic` serves its typed events and semester schedules; `/calendar/export-ics` exports all-day RFC 5545 events, and `/calendar/sync-link` creates a Google Calendar template URL without API credentials. Semesters 3 and 5 both commence on 7 September 2026.

The global dashboard search is a frontend aggregation flow, not a new backend endpoint. It queries the existing subject, resource, paper, announcement, assignment, academics, and student library APIs, with role-specific result sources. For the schema, enum, migration, and seed details, see [`../SCHEMA_CHANGES.md`](../SCHEMA_CHANGES.md). Database migrations are separate from application startup.

## Environment and local development

Copy `Backend/.env.example` to `Backend/.env` and set values privately. Startup requires:

- `JWT_SECRET` and `ADMIN_JWT_SECRET` (distinct, each at least 32 characters)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET`
- `STAFF_SIGNUP_CODE` (at least 12 characters)
- `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL`, and `GEMINI_EMBEDDING_MODEL`

Database-backed operations also require valid `DATABASE_URL` and `DIRECT_URL` values. `MAX_UPLOAD_MB` defaults to 20; `CLIENT_URL` defaults to `http://localhost:3000`; `PORT` defaults to 5000.

From `Backend/`:

```powershell
npm install
npm run dev
npx tsc --noEmit
npm test
npm run build
```

The browser client defaults to `http://localhost:5000/api`; set `VITE_API_URL` in `Frontend/.env.local` when the API is hosted elsewhere. Do not expose backend secrets through frontend `VITE_*` variables.

## Current limitations

- PDF is the only supported ingestion format; non-PDF files can be uploaded but are skipped by the ingestion script.
- Chat, resource, and paper operations require a reachable configured database; Gemini chat and PDF transcription require valid Gemini configuration.
- AI rate-limit counters are process-local and are not a distributed quota mechanism.
- The calendar data is the published 2026-27 schedule; semesters 3 and 5 share a 7 September 2026 commencement date.
- The library backend APIs, student catalog/booking UI, and librarian desk UI are implemented; live multi-session acceptance testing remains an operational verification.
- Library WhatsApp templates require Meta approval before production delivery.
- Configured request limits have not been presented as load-test results.

## Related documentation

- [Root project guide](../README.md)
- [Frontend guide](../Frontend/README.md)
- [Schema and migration specification](../SCHEMA_CHANGES.md)
- [Historical audit snapshot](../AUDIT.md)
