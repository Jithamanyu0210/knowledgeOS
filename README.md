# KnowledgeOS

> **Turn scattered information into connected, searchable and actionable knowledge.**

KnowledgeOS is a full-stack, AI-powered personal knowledge management and active learning platform built with React, TypeScript, Express, Transformers.js, and the Google Gemini API.

---

## Problem Statement & Objectives

Students, developers, researchers, and lifelong learners accumulate PDFs, DOCX files, lecture notes, and Markdown documents across scattered folders. Traditional note apps lack semantic understanding, verifiable cross-document Q&A, concept mapping, and adaptive retention workflows.

KnowledgeOS solves this by providing:
- Multi-format document ingestion (PDF, DOCX, TXT, Markdown) with page-level text extraction.
- Local vector embeddings (`@huggingface/transformers`) and cosine similarity ranking for semantic search and grounded RAG.
- Grounded Gemini AI assistant with source citations and follow-up questions.
- AI Knowledge Graph extraction rendered interactively with React Flow.
- Active learning suite: Markdown Notes, AI Quizzes (MCQ, True/False, Fill-in-the-Blank), Flashcards, Knowledge Gap Detector, SM-2 Smart Revision, and Learning Analytics.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, React Router DOM, TanStack Query, Axios, React Hook Form, Zod, Lucide React, Framer Motion, Recharts, React Flow (`@xyflow/react`).
- **Backend:** Node.js, Express.js, TypeScript, JWT (`jsonwebtoken`), `bcrypt`, Zod, Multer, Helmet, CORS, Express Rate Limit, `cookie-parser`.
- **AI & Embeddings:** Official Google GenAI SDK (`@google/genai`), Transformers.js (`@huggingface/transformers` with `Xenova/all-MiniLM-L6-v2`).
- **Document Processing:** `pdf-parse` (PDF), `mammoth` (DOCX), native UTF-8 (TXT/MD).
- **Persistence (Current):** Development-only atomic local JSON repository layer (`@development-only`), abstracted behind repository interfaces ready for **MongoDB Atlas + Mongoose**.

---

## Folder Structure

```text
KnowledgeOS/
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   │   ├── common/
│   │   │   ├── layout/
│   │   │   └── ui/
│   │   ├── context/
│   │   ├── pages/
│   │   │   ├── auth/
│   │   │   ├── dashboard/
│   │   │   ├── knowledge/
│   │   │   ├── assistant/
│   │   │   ├── graph/
│   │   │   ├── notes/
│   │   │   ├── quizzes/
│   │   │   ├── flashcards/
│   │   │   ├── gaps/
│   │   │   ├── revision/
│   │   │   ├── analytics/
│   │   │   └── settings/
│   │   ├── services/
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   ├── vite.config.ts
│   └── .env.example
├── backend/
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   │   ├── ai/
│   │   │   ├── documents/
│   │   │   ├── embeddings/
│   │   │   ├── rag/
│   │   │   ├── graph/
│   │   │   └── revision/
│   │   ├── repositories/
│   │   │   └── local/
│   │   ├── validators/
│   │   ├── utils/
│   │   ├── types/
│   │   ├── app.ts
│   │   └── server.ts
│   ├── package.json
│   ├── tsconfig.json
│   └── .env.example
├── storage/
│   ├── data/
│   ├── uploads/
│   └── processed/
├── docs/
│   ├── architecture.md
│   ├── api-documentation.md
│   ├── database-migration.md
│   └── roadmap.md
├── .gitignore
└── README.md
```

---

## Environment Configuration

### Backend (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure:

```env
PORT=5000
NODE_ENV=development
FRONTEND_URL=http://localhost:5173
JWT_SECRET=replace_with_a_strong_random_secret_at_least_32_chars
JWT_EXPIRES_IN=7d
GEMINI_API_KEY=YOUR_GEMINI_API_KEY
GEMINI_MODEL=gemini-3.5-flash-lite
MAX_FILE_SIZE_MB=15
```

### Frontend (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

```env
VITE_API_URL=http://localhost:5000/api
```

---

## Installation & Startup

### 1. Install Dependencies

```bash
npm install
npm --prefix backend install
npm --prefix frontend install
```

### 2. Start Independently

**Backend (port 5000):**
```bash
cd backend
npm install
npm run dev
```

**Frontend (port 5173):**
```bash
cd frontend
npm install
npm run dev
```

**Or run both concurrently from root:**
```bash
npm run dev
```

---

## Authentication Architecture

KnowledgeOS uses a strict **HttpOnly Cookie JWT** strategy:
- Passwords are hashed with `bcrypt` (12 salt rounds) and never stored or returned in plaintext.
- Sessions are issued via `POST /api/auth/register` (201) and `POST /api/auth/login` (200) inside an `HttpOnly`, `SameSite=Lax`, `Path=/` cookie (`Secure=true` in production).
- Every user carries a `tokenVersion` counter. Logging out (`POST /api/auth/logout`), changing passwords, or resetting passwords clears the cookie and increments `tokenVersion` so captured tokens cannot be replayed.
- `GET /api/auth/me` restores authenticated state on browser refresh while `ProtectedRoute` renders a verification loader to eliminate dashboard flashing.

---

## Temporary Local Persistence & MongoDB Migration

All data is currently persisted locally under `storage/data/*.json` via `JsonStore` (using serialized async write locks and atomic temp-file renames). Storage directories are never served publicly.

Controllers depend exclusively on repository interfaces (`IUserRepository`, `IDocumentRepository`, `INoteRepository`, `IConversationRepository`, `IQuizRepository`, etc.). See [docs/database-migration.md](docs/database-migration.md) for the exact step-by-step guide to drop in MongoDB Atlas + Mongoose repositories without changing controllers or frontend code.
