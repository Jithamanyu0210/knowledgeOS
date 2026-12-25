<div align="center">

<img src="./frontend/public/mindmap-logo.png" alt="MindMap Logo" width="84" />

# MindMap

### AI-Powered Personal Knowledge Management & Active Learning Platform

*Transform scattered PDFs, documents, notes, and study images into structured, searchable, connected, and exam-ready knowledge.*

![React](https://img.shields.io/badge/React-19.0-61DAFB?style=flat-square&logo=react&logoColor=10182B)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7%20%7C%205.8-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express%204.21-339933?style=flat-square&logo=node.js&logoColor=white)
![Gemini](https://img.shields.io/badge/Google%20GenAI-3.12%20(Interactions%20API)-315FE8?style=flat-square)
![TailwindCSS](https://img.shields.io/badge/Tailwind%20CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Persistence](https://img.shields.io/badge/Storage-Local%20JSON%20(Repository%20Pattern)-FFD84D?style=flat-square&logoColor=10182B)

</div>

---

## Table of Contents

- [Overview](#overview)
- [Problem Statement](#problem-statement)
- [Proposed Solution](#proposed-solution)
- [What Makes MindMap Different?](#what-makes-mindmap-different)
- [Implemented Modules & Features](#implemented-modules--features)
- [Technology Stack](#technology-stack)
- [System Architecture](#system-architecture)
- [AI & Document Processing Pipeline](#ai--document-processing-pipeline)
- [Database & Data Management](#database--data-management)
- [Security & Authentication](#security--authentication)
- [Installation & Local Setup](#installation--local-setup)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Project Directory Structure](#project-directory-structure)
- [Screenshots](#screenshots)
- [Testing & Build](#testing--build)
- [Future Enhancements & Roadmap](#future-enhancements--roadmap)
- [Use Cases & Target Users](#use-cases--target-users)
- [Engineering Highlights](#engineering-highlights)
- [Contributing & License](#contributing--license)

---

## Overview

**MindMap** (repository folder: `knowledgeOS`) is a full-stack AI-powered personal knowledge management and active learning workspace. It guides learners through the complete knowledge lifecycle in one cohesive application:

> **Upload → Extract → Understand → Organize → Connect → Practice → Identify Gaps → Revise → Retain**

Instead of treating AI chat, PDF summarization, note-taking, flashcards, and revision scheduling as disconnected tools, MindMap links every document, concept, quiz attempt, flashcard review, and study session inside a single user-isolated workspace with both **Light** and **Dark** themes.

---

## Problem Statement

Learners and professionals commonly face recurring challenges when studying complex material:

- **Scattered resources:** PDFs, Word documents, Markdown notes, screenshots, and highlights live across disconnected folders and apps.
- **Long, dense documents:** Multi-chapter textbooks and placement handbooks are slow to read, organize, and condense without losing important subtopics.
- **Passive reading does not build retention:** Reading summaries alone rarely translates into exam recall or long-term understanding.
- **Hidden knowledge gaps:** Without structured quiz/flashcard diagnostics, learners struggle to know *which* specific topics need attention.
- **Inefficient manual revision:** Tracking what to revise today versus next week becomes unsustainable across multiple subjects.
- **Disconnected AI tools:** Standalone chatbots lack persistent grounding in a learner's own uploaded library and study history.

---

## Proposed Solution

MindMap connects **personal knowledge management** with **active learning** in one workflow:

1. Users upload multi-format study material (**PDF, DOCX, TXT, MD, JPG, PNG, WEBP**).
2. The backend extracts page-level text (or runs Gemini multimodal OCR on standalone images), chunks it with overlap, and generates local vector embeddings via **Transformers.js** (`@huggingface/transformers`).
3. **Google Gemini** (`@google/genai` Interactions API) generates structured study notes across 6 modes, marks-based RAG answers with inline citations, concept graphs, non-repetitive quizzes, flashcards, and study roadmaps.
4. Real quiz attempts, flashcard difficulty ratings, completed revisions, and focus sessions feed **Gap Detector**, **Knowledge Mastery Map**, **Analytics**, and **timezone-aware daily streaks**.

---

## What Makes MindMap Different?

- **Not just a PDF summarizer or chatbot:** Summarization, grounded Q&A, knowledge graphing, quizzes, flashcards, spaced repetition, and analytics share one source library and persistence layer.
- **Lossless multi-stage summarization for large PDFs:** Instead of compressing an entire large PDF in one prompt, MindMap splits documents into page-tagged chunks, generates unabridged sections in order, tracks a real per-section **Coverage Report**, and exports compact validated PDFs with **zero accidental blank pages**.
- **Grounded RAG with marks-based exam mode:** Answers retrieve top-matching chunks from the user's own authorized documents, cite source titles and page numbers inline, and adapt depth for **2, 5, 8, 10, 15, or custom (1–20) marks**.
- **Section-rotating, duplicate-aware quiz generation:** Uses normalized text, token Jaccard, overlap coefficient, and bigram similarity—while rotating starting document sections across regenerations—to reduce repeated and paraphrased questions.
- **Activity-based, timezone-aware streak tracking:** Streaks increment strictly on qualifying learning activities (never on login, logout, or page views) and respect the user's IANA timezone.
- **Local embeddings with repository-pattern persistence:** Semantic search and RAG chunk retrieval run locally via `@huggingface/transformers`, and data access goes through clean repository interfaces designed for future database migration (e.g., MongoDB).

---

## Implemented Modules & Features

### Workspace
| Module | Purpose | Key Capabilities |
|---|---|---|
| **Dashboard** | Daily learning command center | Personalized greeting, date pill, overdue/reassessment alerts, learning overview metrics, Weekly Activity chart (Recharts), Today's Learning Plan, Continue Learning, Knowledge Overview, Recent Activity |
| **My Knowledge** | Document hub & study-note studio | Drag-and-drop multi-file upload, SHA-256 duplicate warnings, search/filter/sort, retry/reprocess failed docs, page-by-page extraction view, 6 summary modes (`Quick Summary`, `Detailed Summary`, `Exam Prep`, `Chapter-wise`, `Complete Notes`, `Custom`), Summary editing, **PDF export** with Coverage Report, Highlights & Annotations, Document Comparison, Marks-Based Q&A |
| **Notes** | Structured Markdown editor | Create/edit/delete Markdown notes with KaTeX math (`remark-math` + `rehype-katex`), pinning, tags, search, and document linking |

### AI & Discovery
| Module | Purpose | Key Capabilities |
|---|---|---|
| **AI Assistant** | Source-grounded RAG chatbot | Multi-conversation history, document scoping, inline citations, follow-up questions, `standard` / `marks` / `topic_summary` modes, PDF answer export, **Voice AI Learning** (browser SpeechRecognition + SpeechSynthesis) |
| **Knowledge Graph** | Concept relationship explorer | Interactive React Flow (`@xyflow/react`) graph, AI concept/edge extraction per document, view modes (`All Knowledge`, `Individual Document`, `Topic & Connections`), search & node highlighting |

### Active Learning
| Module | Purpose | Key Capabilities |
|---|---|---|
| **Quizzes** | Active recall assessment studio | Generate 1–40 questions (`mcq`, `true_false`, `fill_blank`), difficulty levels, section rotation, near-duplicate filtering, scoring, explanations, attempt history |
| **Flashcards** | Spaced recall deck & revision notes | Manual & AI-generated flashcards, flip-card study interface, Easy/Difficult ratings, **Last-Minute Notes** generator & editor |
| **Gap Detector** | Weak-topic diagnostics | Derived from real quiz attempts, flashcard ratings, and revision history; highlights Weak, Developing, Strong, Due Reassessment, and Recommended Focus topics |
| **Smart Revision** | SM-2 spaced repetition planner | Overdue / Today / Upcoming / Review History buckets, manual scheduling, AI Daily/Weekly revision plans, SM-2 interval updates on completion |
| **Study Roadmap** | Structured goal planning | Both **AI-Generated** and **Manual** roadmaps (manual mode makes zero AI calls), progress bars, day-by-day tasks, pause/resume/delete |

### Learning Experience
| Module | Purpose | Key Capabilities |
|---|---|---|
| **Learning Journey** | Chronological activity timeline | Filter by time range (`All Time`, `Today`, `7 Days`, `30 Days`) and category; links directly to related modules |
| **Voice AI Learning** | Hands-free AI Q&A | Integrated inside AI Assistant (`/assistant?feature=voice`) using browser Web Speech API |
| **Focus Mode** | Distraction-free study timer | Pomodoro (`25m`), deep focus (`50m`), or custom duration (`1–180m`), linked topic/document, persistent focus session history |
| **Mastery Map** | Topic mastery heatmap | Real assessment accuracy across extracted topics, status badges (`Strong`, `Developing`, `Needs Work`, `Not Assessed`), detail modal linking to Quizzes, Flashcards, and Graph |

### Insights & Account Management
| Module | Purpose | Key Capabilities |
|---|---|---|
| **Analytics** | Real learning telemetry | Weekly/Monthly Area chart, Quiz Score Trend Line chart, Topic Mastery Bar chart, KPI tiles, Achievements & Streaks |
| **Profile & Progress** | Account + gamification hub | Moved out of the left sidebar into `/profile`: Personal Info, Learning Progress overview, **Badges**, **Levels**, and **XP** (old `/progress`, `/badges`, `/levels`, `/xp` URLs redirect cleanly) |
| **Settings** | Preferences & security | AI/summary language preferences, response tone, RAG citation limits, daily revision goal, password change, account deletion (theme toggle stays exclusively in the top taskbar) |

---

## Technology Stack

| Layer | Technology | Version | Purpose |
|---|---|---|---|
| **Frontend** | React, TypeScript, Vite | `19.0` / `5.7` / `6.2` | SPA architecture and fast bundling |
| **Routing & State** | React Router, TanStack Query, React Hook Form, Zod | `7.2` / `5.66` / `7.54` / `3.24` | Protected routes, API caching, form validation |
| **Styling & Motion** | Tailwind CSS, Framer Motion, Lucide React | `3.4` / `12.4` / `0.477` | Daybreak blue/yellow design system, Light/Dark themes |
| **Markdown & Math** | `react-markdown`, `remark-gfm`, `remark-math`, `rehype-katex`, `katex` | `10.0` / `4.0` / `6.0` / `7.0` / `0.19` | Formatted notes, tables, code, and LaTeX equations |
| **Visualization** | Recharts, `@xyflow/react` | `2.15` / `12.4` | Analytics charts and interactive Knowledge Graph |
| **Backend** | Node.js, Express, TypeScript | `4.21` / `5.8` | REST API server and business logic |
| **AI / LLM** | `@google/genai` (Interactions API) | `3.12` | Summarization, RAG Q&A, quizzes, flashcards, graphs, roadmaps |
| **Embeddings** | `@huggingface/transformers` | `3.4` | Local text embeddings for semantic chunk retrieval |
| **Document Processing** | `pdf-parse`, `mammoth`, `pdfkit`, `multer` | `1.1` / `1.9` / `0.21` / `1.4` | Upload handling, extraction, and formatted study PDF export |
| **Security & Auth** | `bcrypt`, `jsonwebtoken`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit` | `5.1` / `9.0` / `1.4` / `8.1` / `2.8` / `7.5` | Password hashing, JWT cookies, headers, rate limiting |
| **Persistence (Current)** | Local JSON Store (`storage/data/*.json`) | Built-in | User-isolated file-backed repository persistence |

---

## System Architecture

```mermaid
flowchart TB
    U["User (Browser — Light / Dark Theme)"] --> FE["React 19 + Vite + TypeScript Frontend"]
    FE -->|"Axios (withCredentials) + TanStack Query"| API["Express REST API (/api/*)"]

    subgraph BE["Backend Services"]
        API --> MW["Helmet · CORS · Rate Limiter · JWT Auth · Zod"]
        MW --> DOC["Document Pipeline (pdf-parse · mammoth · multer)"]
        MW --> EMB["Local Embeddings (@huggingface/transformers)"]
        MW --> AI["Centralized Gemini Service (@google/genai Interactions API)"]
        MW --> PDF["PDF Exporter (pdfkit + LRU Cache + Validation)"]
        MW --> STR["Streak Service (Timezone-Aware Qualifying Activities)"]
        DOC --> EMB
        AI --> REPO["Repository Layer (User-Isolated)"]
        DOC --> REPO
        STR --> REPO
    end

    REPO --> STORE[("Local JSON Store (storage/data/*.json) & File Storage (storage/uploads, storage/processed)")]
```

### Document & Active Learning Workflow

```mermaid
flowchart LR
    A["Upload File\n(PDF/DOCX/TXT/MD/Image)"] --> B["Validate Type, Size & SHA-256"]
    B --> C["Extract Text / Image OCR"]
    C --> D["Chunk with Page Refs"]
    D --> E["Generate Local Embeddings"]
    E --> F["Index for RAG & Semantic Search"]
    F --> G["Summaries & Validated PDF Export"]
    F --> H["RAG Chat & Marks-Based Answers"]
    F --> I["Knowledge Graph · Quizzes · Flashcards"]
    I --> J["Gap Detector · Smart Revision · Analytics & Streaks"]
```

---

## AI & Document Processing Pipeline

1. **Upload & Validation:** `multer` validates extensions (`.pdf`, `.docx`, `.txt`, `.md`, `.jpg`, `.jpeg`, `.png`, `.webp`), MIME types, and file size (`MAX_FILE_SIZE_MB`, default `15 MB`). SHA-256 hashes detect duplicate uploads and return non-blocking warnings.
2. **Extraction:**
   - **PDF:** Page-by-page extraction via `pdf-parse` capturing real page counts, `emptyPages`, and `extractionWarning` for scanned/image-only pages. Normalizes Wingdings/Symbol bullet artifacts safely.
   - **DOCX:** Raw text extraction via `mammoth`.
   - **TXT / MD:** UTF-8 read split into logical pages.
   - **Images (`.jpg`, `.jpeg`, `.png`, `.webp`):** Multimodal analysis & OCR via Gemini.
3. **Chunking & Local Embeddings:** Extracted pages are split into overlapping chunks (`maxChunkChars = 750`, `overlapChars = 120`) and embedded locally with `@huggingface/transformers`.
4. **Centralized Gemini Client:** All AI calls pass through `backend/src/services/ai/gemini.service.ts` using `@google/genai` `client.interactions.create(...)` with `store: false`, structured JSON schemas, timeout/retry handling (no retries on permanent `400/401/403/404/429` errors), and safe startup diagnostics (never prints API keys).
5. **Lossless Multi-Stage Summarization:** Documents larger than the direct limit are split into `10,000`-char page-tagged chunks, summarized in order, combined with a Table of Contents, and persisted with a real `coverageReport`.
6. **PDF Export:** `pdfkit` renders headings, inline bold/italic/code, shaded code blocks, bordered Markdown tables, Key Takeaways, and the Source Coverage Report table. Footers temporarily disable bottom-margin auto-pagination so **zero blank trailing pages** are generated, guarded by a post-footer page count assertion and a bounded user-scoped in-memory cache (`12` entries).
7. **Quiz Deduplication:** `generateQuiz` rotates the starting section across the document (`sectionOffset = matchingQuizzes.length`), excludes up to `200` prior questions from matching sources, and filters near-duplicates using combined token Jaccard, overlap coefficient, and bigram similarity.

---

## Database & Data Management

- **Current implementation:** Local file-backed repository pattern (`JsonStore`) storing user-isolated collections under `storage/data/*.json`, original uploads under `storage/uploads/<userId>/`, and processed page JSON under `storage/processed/<documentId>.json`.
- **Planned migration:** `MONGODB_URI` is already declared in `backend/.env.example`, and repository interfaces isolate persistence logic so MongoDB can replace `JsonStore` without rewriting controllers or frontend services. See [docs/database-migration.md](./docs/database-migration.md).
- **Important:** MongoDB is **not** wired up as the active runtime store yet—do not expect data to be written to MongoDB unless you implement the Mongo repository adapter.

---

## Security & Authentication

- **Password hashing:** `bcrypt`
- **Sessions:** `jsonwebtoken` stored in HTTP-only cookies (`cookie-parser`) with `tokenVersion` invalidation support
- **Route protection:** `requireAuth` middleware enforces user ownership across documents, notes, quizzes, flashcards, revisions, roadmaps, highlights, and analytics
- **Validation:** `zod` request validation middleware
- **HTTP hardening:** `helmet`, strict `cors` (`FRONTEND_URL` + `credentials: true`), and `express-rate-limit` (`600` req/15m API limiter, `100` req/15m auth limiter)
- **Upload safety:** Extension, MIME, and file-size restrictions plus path-traversal check on file downloads

---

## Installation & Local Setup

### Prerequisites
- **Node.js** `20+` (tested on Node `v24.22.0`)
- **npm** `10+`
- A valid **Google Gemini API key** from Google AI Studio

### 1. Clone the repository
```bash
git clone <your-repo-url>
cd knowledgeOS
```

### 2. Install dependencies
```bash
npm install
npm run install:all
```

### 3. Configure environment variables
Copy `backend/.env.example` to `backend/.env` and fill in your values (never commit `backend/.env`):

```powershell
# Windows PowerShell
Copy-Item backend\.env.example backend\.env
```

```bash
# macOS / Linux
cp backend/.env.example backend/.env
```

### 4. Start development servers
Run both API (`http://localhost:5000`) and web app (`http://localhost:5173`) together:
```bash
npm run dev
```

Or separately:
```bash
npm run dev:backend
npm run dev:frontend
```

### 5. Health check
```bash
curl http://localhost:5000/api/health
```
Returns `status`, `aiConfigured`, and `storageMode: "local-json-dev"`.

---

## Environment Variables

Defined in `backend/.env.example` (use placeholders only in version control):

| Variable | Purpose | Example / Format |
|---|---|---|
| `PORT` | Backend server port | `5000` |
| `NODE_ENV` | Runtime environment | `development` |
| `FRONTEND_URL` | Allowed CORS origin | `http://localhost:5173` |
| `JWT_SECRET` | Secret for signing JWT session tokens | Strong random string (32+ chars) |
| `JWT_EXPIRES_IN` | JWT expiration window | `7d` |
| `GEMINI_API_KEY` | Google Gemini API key | Your key from Google AI Studio |
| `GEMINI_MODEL` | Configured Gemini model ID | `gemini-3.5-flash-lite` |
| `MONGODB_URI` | Reserved for planned MongoDB migration | `YOUR_MONGODB_URI` |
| `MAX_FILE_SIZE_MB` | Per-file upload limit | `15` |

---

## API Documentation

Base URL: `http://localhost:5000/api` (see [docs/api-documentation.md](./docs/api-documentation.md) for extended reference).

| Group | Base Path | Key Endpoints |
|---|---|---|
| **Health** | `/health` | `GET /health` |
| **Auth** | `/auth` | `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `PATCH /profile`, `POST /change-password`, `POST /forgot-password`, `POST /reset-password`, `DELETE /account` |
| **Documents** | `/documents` | `GET /`, `POST /upload`, `GET /:id`, `POST /:id/retry`, `GET /:id/download`, `GET /:id/summary/pdf`, `PUT /:id/summary`, `PATCH /:id`, `DELETE /:id` |
| **AI & RAG** | `/ai` | `GET /conversations`, `GET /conversations/:id`, `PATCH /conversations/:id`, `DELETE /conversations/:id`, `POST /chat`, `POST /summarize`, `POST /quiz`, `POST /flashcards`, `POST /extract-concepts`, `POST /explain`, `POST /compare`, `POST /export-pdf` |
| **Notes** | `/notes` | CRUD endpoints for Markdown notes |
| **Knowledge Graph** | `/graph` | Concept nodes & relationship retrieval |
| **Quizzes** | `/quizzes` | `GET /`, `POST /` (AI generation), attempt submission & history |
| **Flashcards** | `/flashcards` | CRUD, review rating, SM-2 tracking |
| **Revision** | `/revision` | Bucketed tasks (`overdue`, `today`, `upcoming`, `completed`), create/update/complete/delete |
| **Analytics & Streaks** | `/analytics` | `GET /overview?tz=<IANA_TZ>` |
| **Features** | `/features` | Highlights, Study Roadmaps (AI & manual), Learning Journey Timeline, Focus Mode sessions, Mastery Map |
| **Search / Settings / Usage** | `/search`, `/settings`, `/usage` | Semantic search, user preferences, AI token usage stats |

All routes except `/api/health`, `/api/auth/register`, `/api/auth/login`, `/api/auth/forgot-password`, and `/api/auth/reset-password` require authentication.

---

## Project Directory Structure

```text
knowledgeOS/
├── backend/
│   ├── src/
│   │   ├── config/          # Environment loading & validation
│   │   ├── controllers/     # Route handlers (auth, documents, ai, analytics, etc.)
│   │   ├── middleware/      # JWT auth, Zod validation, error handling
│   │   ├── repositories/    # User-isolated data access layer (JsonStore)
│   │   ├── routes/          # Express route definitions
│   │   ├── services/
│   │   │   ├── ai/          # Centralized Gemini Interactions API service
│   │   │   ├── documents/   # Extraction, chunking, pipeline, PDF exporter
│   │   │   ├── embeddings/  # Local Transformers.js embedding provider
│   │   │   ├── graph/       # Concept extraction & graph builder
│   │   │   ├── rag/         # Semantic retrieval & RAG orchestration
│   │   │   └── streak.service.ts
│   │   ├── types/           # TypeScript domain models
│   │   └── utils/           # Similarity, errors, logger, param helpers
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── public/              # Static assets (mindmap-logo.png)
│   ├── src/
│   │   ├── components/      # AppLayout, Primitives, MarkdownView, modals
│   │   ├── context/         # AuthContext, ThemeContext, ToastContext
│   │   ├── pages/           # Landing, Auth, Dashboard, Knowledge, Assistant, Graph,
│   │   │                    # Notes, Quizzes, Flashcards, Gaps, Revision, Roadmap,
│   │   │                    # Timeline, Focus, Mastery, Analytics, Settings, Gamification
│   │   ├── services/        # Axios client & typed API modules
│   │   ├── types/           # Shared frontend API types
│   │   └── utils/           # Formatting helpers
│   └── package.json
├── docs/                    # Architecture, API, migration & roadmap docs
├── storage/                 # Runtime local JSON data, uploads & processed text
└── package.json             # Root scripts (install:all, dev, build)
```

---

## Screenshots

No committed screenshot directory exists in this repository yet. To add screenshots to your GitHub page, place PNG/JPG captures inside `docs/screenshots/` and embed them here:

- Landing Page (Light & Dark)
- Dashboard
- My Knowledge & Study PDF Preview
- AI Assistant (Marks-Based & Voice Mode)
- Knowledge Graph
- Quizzes & Flashcard Studio
- Study Roadmap & Smart Revision
- Analytics & Profile Progress

---

## Testing & Build

```bash
# Type-check and build both backend and frontend
npm run build

# Individual checks
npm --prefix backend run typecheck
npm --prefix backend run build
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

Verified locally:
- Production builds for both `backend` (`tsc`) and `frontend` (`tsc -b && vite build`) pass with zero errors.
- Unit checks executed on `streak.service.ts` (consecutive days, missed-day reset, same-day deduplication, IST/UTC timezone boundary) and `similarity.ts` (exact/paraphrase duplicate detection).
- PDF export verified against the real 73-page handbook (`80` content pages, `0` blank/tiny pages, valid `%PDF-` header, Source Coverage Report included).

---

## Future Enhancements & Roadmap

### Completed
- Multi-format document upload, extraction, chunking, and local embedding indexing
- Centralized `@google/genai` Interactions API service with structured JSON responses
- Lossless multi-stage document summarization, Coverage Report, and validated PDF export
- Grounded RAG AI Assistant with marks-based answers and browser voice learning
- Knowledge Graph, deduplicated Quizzes, Flashcards + Last-Minute Notes, Gap Detector, SM-2 Smart Revision
- AI & Manual Study Roadmaps, Learning Journey Timeline, Focus Mode, Mastery Map, Analytics
- Timezone-aware, activity-only daily streak tracking and Profile-integrated Progress hub
- Daybreak-inspired Blue & Yellow UI across Light and Dark themes

### In Progress / Planned
- Wire `MONGODB_URI` to a full MongoDB repository implementation alongside `JsonStore`
- Bundle Unicode TTF fonts (e.g., Noto Sans Telugu) in `pdfkit` for Indic script PDF exports
- Add OCR fallback for scanned image-only PDFs (beyond standalone image uploads)
- Add `.pptx` presentation extraction support
- Add automated iterative re-summarization to enforce a user-specified maximum PDF page limit

---

## Use Cases & Target Users

- **College Students:** Upload lecture PDFs and generate structured exam-prep notes, marks-based answers, and revision plans.
- **Competitive Exam Learners:** Build deduplicated question banks, review flashcards daily, and track weak concepts via Gap Detector.
- **Self-Learners:** Follow AI-generated or manual study roadmaps with Focus Mode sessions and timeline tracking.
- **Researchers & Professionals:** Search across personal document libraries semantically and connect concepts visually in the Knowledge Graph.

---

## Engineering Highlights

- **Full-Stack TypeScript Architecture:** Shared domain models across React 19, Express 4, and typed Axios services.
- **Repository Pattern & User Isolation:** Strict per-user scoping ready for database migration.
- **Local Vector Embeddings & RAG:** Semantic similarity retrieval with inline source citations.
- **Production-Safe PDF Pipeline:** Multi-stage summarization, coverage reporting, footer pagination guard, and bounded LRU caching.
- **Algorithmic Active Learning:** SM-2 spaced repetition, Jaccard/overlap/bigram duplicate detection, and timezone-aware streak math.
- **Design System Engineering:** Reusable theme tokens (`--kos-*`), Light/Dark parity, `Source Serif 4` / `Instrument Sans` / `Spline Sans Mono` typography, and responsive layouts.

---

## Contributing & License

### Contributing
1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Keep changes scoped and follow existing TypeScript and component conventions.
3. Run `npm run build` to verify zero type or build errors before opening a pull request.
4. Never commit `.env` files, API keys, or personal files inside `storage/`.

### License
No license file has been added to this repository yet. Add a `LICENSE` file (e.g., MIT) before public distribution if you intend to open-source the project.
