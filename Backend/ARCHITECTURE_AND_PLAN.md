# JCET Bridge Backend Architecture & Implementation Plan

A comprehensive, beginner-friendly guide to building a scalable REST API + WebSocket backend with **PostgreSQL**, **Socket.io**, **Local RAG / Local LLM**, and production-grade third-party integrations (**WhatsApp Business API**, **Cloudinary**, **Google Calendar API**) tailored for the **JCET Bridge** portal.

---

## 1. System Architecture Overview

```mermaid
flowchart TD
    subgraph Clients["Multi-Device Clients (Mobile, Tablet, Laptop)"]
        Mobile["📱 Mobile Phones\n(360px - 480px)"]
        Tablet["💻 Tablets\n(768px - 1024px)"]
        Laptop["🖥️ Laptops / Desktops\n(1024px - 1440px+)"]
    end

    subgraph Server["Backend Server (Node.js + Express + TypeScript)"]
        HTTP["Express REST Routers\n(/api/auth, /api/academics, etc.)"]
        WSS["Socket.io WebSocket Server\n(Live Announcements, Alerts, Live Chat)"]
        MW["Middleware\n(JWT Auth, Error Handler, Cloudinary Multer)"]
        RAG["Local RAG & Local LLM Service\n(Ollama + LangChain / pgvector)"]
    end

    subgraph DB["PostgreSQL Database (Prisma ORM)"]
        PG[("PostgreSQL\n- Users & Auth\n- Attendance & IA Marks\n- Assignments & Papers\n- Vector Embeddings (pgvector)")]
    end

    subgraph Integrations["Third-Party APIs & Services"]
        Cloudinary["☁️ Cloudinary API\n(PDF Notes, IA Papers, Submissions, Avatars)"]
        WhatsApp["💬 WhatsApp Business API\n(Attendance & Urgency Alerts)"]
        GCal["📅 Google Calendar API\n(Exam & Assignment Sync)"]
        Ollama["🦙 Local Ollama Engine\n(Llama 3.2 / Mistral on localhost:11434)"]
    end

    Mobile & Tablet & Laptop -->|REST API Requests| HTTP
    Mobile & Tablet & Laptop -->|WebSockets Bi-directional| WSS
    HTTP & WSS --> MW
    MW --> DB
    HTTP --> Cloudinary
    HTTP --> WhatsApp
    HTTP --> GCal
    HTTP --> RAG
    RAG --> Ollama
    RAG --> PG
```

---

## 2. Technology Stack & Integrations

| Component | Technology | Role & Purpose |
| :--- | :--- | :--- |
| **Runtime & Language** | **Node.js + TypeScript** | Matches frontend TypeScript directly for shared type safety. |
| **API Architecture** | **REST API (Express)** | Standard CRUD endpoints for users, attendance, marks, and resources. |
| **Real-Time Layer** | **WebSockets ([Socket.io](https://socket.io/))** | Instant broadcasting for emergency notices, live attendance updates, and streaming AI tokens. |
| **Database & ORM** | **PostgreSQL + Prisma ORM** | Relational ACID database with Prisma Studio for visual table inspection. |
| **File & Media Storage** | **[Cloudinary](https://cloudinary.com/)** | CDN-accelerated cloud storage for student notes, question paper PDFs, and assignment submissions. |
| **Messaging & Alerts** | **WhatsApp Business API** | Automated alerts for critical attendance (< 75%), exam timetables, and assignment deadlines. |
| **Calendar Sync** | **Google Calendar API** | Allows students to sync exam schedules and assignment due dates with one click. |
| **AI / Assistant** | **Local RAG + Local LLM (Ollama)** | 100% private, zero-cost AI running Llama 3.2 on your machine with college notes retrieval via `pgvector`. |

---

## 3. Responsive Multi-Device Design Strategy

To ensure seamless performance across **phones, tablets, and laptops**:

```mermaid
flowchart LR
    subgraph Mobile["📱 Mobile (< 768px)"]
        M1["Collapsible Hamburger Drawer"]
        M2["Single Column Stacking (grid-cols-1)"]
        M3["Horizontal Scrollable Attendance Tables"]
        M4["Bottom Floating AI Assistant"]
    end

    subgraph Tablet["📱 Tablet (768px - 1024px)"]
        T1["2-Column Grids (md:grid-cols-2)"]
        T2["Compact Icon + Label Sidebar"]
        T3["Quick Filter Dropdowns Wrap"]
    end

    subgraph Laptop["🖥️ Laptop / Desktop (> 1024px)"]
        L1["Fixed Persistent 72-unit Sidebar"]
        L2["3-Column Grids (lg:grid-cols-3)"]
        L3["Full Screen Resource Previews"]
    end
```

- **Touch Targets:** Minimum 44×44px button sizing for easy tapping on mobile phones.
- **Table Containment:** Tables use `<div className="overflow-x-auto">` with rounded containers so mobile screens don't overflow horizontally.
- **Adaptive Breakpoints:**
  - `sm:` (640px) - Mobile landscape & small tablets
  - `md:` (768px) - iPads & standard tablets
  - `lg:` (1024px) - Laptops & desktop monitors
  - `xl:` (1280px+) - Wide monitor displays

---

## 4. PostgreSQL Database Schema (Prisma ORM)

> [!NOTE]
> The **Internship** and **InternshipApplication** tables have been removed, and the schema has been finalized for **CSE / VTU 2022** with `idNumber`, `Subject`, `Paper` (replaces `IaPaper`), `DocumentChunk` (`pgvector` 768-dim, replaces `DocumentEmbedding`), Library models (`Book`, `BookCopy`, `Booking`, `ReminderLog`, `LibrarySettings`), `InternalMarksConfig`, and `AdminAuditLog`.

```mermaid
erDiagram
    User ||--o{ Attendance : has
    User ||--o{ IaScore : has
    User ||--o{ Assignment : creates
    User ||--o{ AssignmentSubmission : submits
    User ||--o{ Resource : uploads
    User ||--o{ Paper : uploads
    User ||--o{ Announcement : publishes
    User ||--o{ Booking : reserves
    User ||--o{ AdminAuditLog : audits

    Assignment ||--o{ AssignmentSubmission : receives
    Resource ||--o{ DocumentChunk : chunks
    Paper ||--o{ DocumentChunk : chunks
    Book ||--o{ BookCopy : copies
    BookCopy ||--o{ Booking : bookings

    User {
        string id PK
        string idNumber UK
        string email UK
        string passwordHash
        string name
        Role role "STUDENT | LECTURER | LIBRARIAN | ADMIN"
        string phone "WhatsApp verified phone"
        boolean whatsappAlertsEnabled
        int semester
        string section
        int admissionYear
        string avatarUrl
        boolean isApproved
        boolean isActive
        datetime lastLoginAt
        datetime createdAt
    }

    Subject {
        string code PK
        string name
        int semester
        SubjectCategory category
        boolean isLab
        boolean hasIaCalculator
    }

    Attendance {
        string id PK
        string userId FK
        string subjectCode
        int attended
        int total
        float percentage
        AttendanceStatus status "SAFE | WARNING | CRITICAL"
    }

    IaScore {
        string id PK
        string userId FK
        string subjectCode
        float ia1
        float ia2
    }

    Assignment {
        string id PK
        string title
        string subjectCode
        string subjectName
        datetime dueDate
        Priority priority "HIGH | MEDIUM | LOW"
        int maxScore
        string description
        string attachedFileUrl "Cloudinary URL"
        string attachedFilePublicId
        string createdById FK
    }

    AssignmentSubmission {
        string id PK
        string assignmentId FK
        string studentId FK
        string fileUrl "Cloudinary URL"
        string filePublicId
        datetime submittedAt
        SubmissionStatus status "PENDING | SUBMITTED | GRADED"
        float score
        string feedback
    }

    Resource {
        string id PK
        string title
        string subjectCode
        string subjectName
        int semester
        ResourceType type
        string format
        int fileSizeBytes
        string mimeType
        string fileUrl "Cloudinary URL"
        string filePublicId
        ModerationStatus status "PENDING | APPROVED | REJECTED"
        int downloadsCount
        string uploadedById FK
        datetime uploadDate
    }

    Paper {
        string id PK
        string subjectCode
        string subjectName
        int semester
        PaperCategory category "IA_1 | IA_2 | SEMESTER_END"
        string academicYear
        int maxMarks
        string duration
        boolean hasSolution
        string fileUrl "Cloudinary URL"
        string filePublicId
        ModerationStatus status "PENDING | APPROVED | REJECTED"
        string uploadedById FK
    }

    Announcement {
        string id PK
        string title
        string category
        string content
        boolean isUrgent
        boolean broadcastWhatsApp
        boolean isPinned
        string authorId FK
        string attachmentUrl "Cloudinary URL"
        datetime createdAt
    }

    DocumentChunk {
        string id PK
        string resourceId FK
        string paperId FK
        string subjectCode
        string sourceTitle
        int semester
        int chunkIndex
        string content
        vector embedding "vector(768)"
    }
```

---

## 5. Third-Party Integrations Architecture

### 1. Cloudinary File Uploads
- **Workflow:** 
  1. Student or faculty uploads a PDF/Doc in the frontend.
  2. Multer receives the file in Express memory.
  3. Uploaded directly to Cloudinary using the official SDK (`cloudinary.v2.uploader.upload_stream`).
  4. Secure HTTPS download URL and Cloudinary `public_id` are saved in PostgreSQL.

### 2. WhatsApp Business API (Automated Student Alerts)
- **Triggers:**
  - **Critical Attendance Warning:** If a student's percentage drops below 75%, an automated WhatsApp warning template is delivered:
    ```
    🚨 JCET-Bridge Alert: Rohan Verma (2JC22CS045), your attendance in Cloud Computing (21CS641) has dropped to 77.8% (Critical threshold: 75%). Please meet Prof. Geeta Joshi.
    ```
  - **Urgent Examination Notices:** Broadcasted directly to students whenever an urgent announcement is posted.
  - **Assignment Deadlines:** 24-hour reminder before due dates.

### 3. Google Calendar API (Schedule Sync)
- **Features:**
  - **One-Click Sync:** Generates `.ics` calendar subscriptions or synchronizes directly via Google Calendar OAuth2 API.
  - Students can add IA-1, IA-2, and IA-3 examination timetables and assignment submission deadlines directly to their personal Google Calendars with reminder notifications.

### 4. Local RAG & Local LLM (Ollama)
- **How it works:**
  - **Ollama Engine:** Runs locally on `http://localhost:11434` with `llama3.2:3b` or `mistral`.
  - **Document Ingestion:** When academic notes or syllabus PDFs are uploaded, text is chunked and stored in PostgreSQL (`pgvector`) or a local vector store.
  - **Query Pipeline:** When a student asks a doubt in the AI Assistant:
    1. The question is matched against relevant syllabus chunks.
    2. The matched notes + question are sent to Ollama.
    3. Ollama answers with factual context directly from JCET course material, streamed back via **WebSockets / Server-Sent Events**.

---

## 6. Backend Project Directory Structure

```
Backend/
├── src/
│   ├── config/             # DB, Cloudinary, WhatsApp, Ollama configs
│   │   ├── db.ts           # Prisma client
│   │   ├── cloudinary.ts   # Cloudinary SDK credentials
│   │   ├── whatsapp.ts     # WhatsApp Business API client
│   │   ├── calendar.ts     # Google Calendar API client
│   │   └── socket.ts       # Socket.io server instance
│   ├── controllers/        # Express handlers
│   │   ├── auth.controller.ts
│   │   ├── academics.controller.ts
│   │   ├── assignments.controller.ts
│   │   ├── resources.controller.ts
│   │   ├── announcements.controller.ts
│   │   └── rag.controller.ts        # Local RAG Q&A handler
│   ├── middleware/         # Security, JWT, Multer
│   │   ├── auth.middleware.ts
│   │   ├── upload.middleware.ts     # Cloudinary Multer handler
│   │   └── error.middleware.ts
│   ├── routes/             # REST route endpoints
│   │   ├── auth.routes.ts
│   │   ├── academics.routes.ts
│   │   ├── assignments.routes.ts
│   │   ├── resources.routes.ts
│   │   ├── announcements.routes.ts
│   │   ├── calendar.routes.ts
│   │   ├── rag.routes.ts
│   │   └── index.ts
│   ├── services/           # Business logic & 3rd party APIs
│   │   ├── whatsapp.service.ts
│   │   ├── calendar.service.ts
│   │   ├── rag.service.ts           # Ollama client + chunk search
│   │   └── socket.service.ts        # Socket event emitters
│   ├── types/
│   └── app.ts              # Express + HTTP Server + Socket.io entry
├── prisma/
│   ├── schema.prisma       # Database schema (no internships)
│   └── seed.ts             # Seeds initial student & academic data
├── .env                    # Cloudinary, WhatsApp, Postgres credentials
├── package.json
└── tsconfig.json
```

---

## 7. Step-by-Step Implementation Roadmap

```mermaid
flowchart TD
    P1["Phase 1: Backend Scaffolding\nExpress + TypeScript + Socket.io Server"]
    P2["Phase 2: PostgreSQL & Prisma\nSchema setup without Internships, Migrations & Seed"]
    P3["Phase 3: Auth & Core REST APIs\nJWT Auth, Attendance, IA Marks, Assignments"]
    P4["Phase 4: Cloudinary Storage\nSecure PDF uploads for Notes & Papers"]
    P5["Phase 5: Real-time Socket.io & WhatsApp\nInstant notice broadcasts & WhatsApp attendance alerts"]
    P6["Phase 6: Google Calendar Sync\nOne-click exam & assignment sync"]
    P7["Phase 7: Local RAG with Ollama\nPrivate syllabus Q&A with pgvector"]
    P8["Phase 8: Frontend Connection\nReplace mock data with live APIs & test all device viewports"]

    P1 --> P2 --> P3 --> P4 --> P5 --> P6 --> P7 --> P8
```

### Action Checklist
- [x] **Frontend:** Completely removed `InternshipsView`, sidebar links, routes, mock data, and types.
- [x] **Frontend:** Added Google Calendar & Exam Schedules widget to the dashboard.
- [x] **Frontend:** Confirmed responsive design (phones, tablets, laptops) with clean `npm run build` and `tsc` checks.
- [x] **Frontend:** Implemented lazy image loading (`loading="lazy"`, `decoding="async"`) and on-demand lazy PDF streaming downloads.
- [x] **Backend Phase 1:** Scaffold Node.js + TypeScript + Express + Socket.io in `Backend/`.
- [x] **Backend Phase 2:** Initialize Prisma with PostgreSQL, define relational models (no internships), and author comprehensive seed script.
- [x] **Backend Phase 3:** Build Auth, Attendance, IA Marks, Assignments, and Announcements REST APIs with 3,000-user traffic throttling.
- [x] **Backend Phase 4:** Integrate Cloudinary and Multer memory streaming for academic file uploads.
- [x] **Backend Phase 5:** Connect Socket.io for live announcements and WhatsApp Business API for attendance alerts.
- [x] **Backend Phase 6:** Implement Google Calendar sync and RFC 5545 `.ics` export endpoints.
- [x] **Backend Phase 7:** Setup Local RAG engine connecting Ollama with syllabus notes and curriculum fallback.
- [x] **Backend Phase 8:** Wire up frontend API client with automatic token injection and offline resilience.
