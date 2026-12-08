# JCET-Bridge Frontend

The frontend is a React 19, TypeScript, Vite, Tailwind CSS application. It contains the public landing page, user authentication screens, role-protected academic dashboards, lecturer resource/moderation workflows, the Gemini RAG chat UI, and light/dark themes.

## Requirements

- Node.js 22.12 or newer
- npm
- The JCET-Bridge backend running for API-backed pages

## Run locally

From `Frontend/`:

```powershell
npm install
Copy-Item .env.example .env.local
npm run dev
```

Vite serves the development app at `http://localhost:3000`. Configure:

| Variable | Purpose | Default |
| --- | --- | --- |
| `VITE_API_URL` | Backend API base URL, including `/api` | `http://localhost:5000/api` |
| `VITE_MAX_UPLOAD_MB` | Client-side upload size limit | `20` |

These are public frontend settings. **Never put Gemini credentials, database URLs, or other secrets in `VITE_*` variables.** Gemini configuration belongs in `Backend/.env`.

## Main routes

- Public: `/`, `/login`, `/signup`
- Separate administrator login and dashboard: `/admin/login`, `/admin`
- Signed-in dashboard: `/dashboard`
- Signed-in academic calendar: `/dashboard/calendar` (students, lecturers, and librarians)
- Global search results: `/dashboard/search` (opened by submitting the header search)
- Student pages: `/dashboard/track-record` (IA scores), `/dashboard/assignments`, `/dashboard/library`
- Librarian-only workspace: `/dashboard/librarian/bookings`, `/dashboard/librarian/scan`, `/dashboard/librarian/catalogue`, `/dashboard/librarian/settings`
- Signed-in resource, paper, announcement, settings, and AI pages: `/dashboard/resources`, `/dashboard/papers`, `/dashboard/announcements`, `/dashboard/settings`, `/dashboard/ai`
- Lecturer-only pages: `/dashboard/resources/upload`, `/dashboard/moderation`

The frontend’s route guards improve navigation but do not replace backend authentication and role checks. User sessions use the user token; administrator authentication uses a separate token scope.

## API integration

`src/services/api.ts` is the shared fetch client. It attaches the appropriate bearer token and exposes API groups for authentication, academics, the academic calendar, subjects, resources, papers, assignments, moderation, announcements, library, and AI chat. The calendar board loads `/api/calendar/academic`, requests Google Calendar links per event, and downloads authenticated ICS files as blobs. The AI assistant calls `POST /api/ai/chat`; the browser never calls Gemini directly.

`src/services/socket.ts` manages the authenticated `socket.io-client` connection (connecting on login and disconnecting on logout) for real-time library booking updates. `src/components/FilePreviewModal.tsx` provides in-app PDF preview and download for resources, papers, and AI chat citations.

The librarian workspace uses the real library API and Socket.IO booking events. Its camera scanner uses `@zxing/browser`; browser camera access works on `http://localhost` or HTTPS after the user grants permission. Scanned QR values are sent directly to the scan endpoint and are not kept in component state or displayed.

Submitting the header search opens `src/pages/SearchResultsView.tsx`. It aggregates matches from the subject catalog, resources, papers, and announcements, and includes assignments for students/lecturers plus IA scores and library books for students. API failures are reported per result source. The query is kept in the URL so results can be reopened in an authenticated session.

Page-level API calls power upcoming academic dates and IA score summaries on the dashboard, the calendar notice board, resources, paper upload/listing, assignments and submissions, announcements, lecturer moderation, subject selectors, student library reservations/QR codes, and the AI assistant. Seeded featured library books use the cover images in `public/books/`; the library view provides fallback covers for other catalog entries.

See the root [project README](../README.md) for user workflows, API examples, and backend setup.

## Checks and production build

```powershell
npm run lint
npm run build
npm run preview
```

`lint` runs the TypeScript compiler without emitting files. `build` creates the static production bundle in `dist/`; `preview` serves that bundle locally.
