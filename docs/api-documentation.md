# KnowledgeOS API Documentation

Base URL: `http://localhost:5000/api`  
Authentication: HttpOnly cookie (`knowledgeos_token`) issued on login/registration.

All responses follow a consistent envelope:
- Success: `{ "success": true, "data": { ... } }`
- Error: `{ "success": false, "error": { "code": "...", "message": "...", "details"?: ... } }`

---

## Health

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | No | Service health, environment, AI key configuration flag, and storage mode |

## Authentication

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | No | Register user (`201`), hash password, issue HttpOnly cookie |
| `POST` | `/auth/login` | No | Verify credentials (`200` / `401`), issue HttpOnly cookie |
| `POST` | `/auth/logout` | Optional | Increment `tokenVersion`, clear cookie (`200`) |
| `GET` | `/auth/me` | Yes | Return authenticated user profile (`200` / `401`) |
| `PATCH` | `/auth/profile` | Yes | Update user's display name |
| `POST` | `/auth/change-password` | Yes | Verify current password, update hash, rotate session cookie |
| `POST` | `/auth/forgot-password` | No | Issue hashed password reset token |
| `POST` | `/auth/reset-password` | No | Validate reset token and update password |
| `DELETE` | `/auth/account` | Yes | Permanently delete user account, files, and all records |

## Documents

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/documents` | Yes | List user documents with optional `search`, `tag`, `collection`, `folder`, `status` filters |
| `POST` | `/documents/upload` | Yes | Upload 1–10 files (`multipart/form-data`, field `files`), extract text & index embeddings |
| `GET` | `/documents/:id` | Yes | Get document metadata, full extracted text, and pages |
| `GET` | `/documents/:id/download` | Yes | Download original uploaded file |
| `PATCH` | `/documents/:id` | Yes | Update `title`, `tags`, `collection`, `folder` |
| `DELETE` | `/documents/:id` | Yes | Delete document, uploaded file, chunks, and graph contributions |

## AI & RAG

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/ai/chat` | Yes | Grounded RAG chat across selected or all documents with citations & follow-ups |
| `GET` | `/ai/conversations` | Yes | List user conversations |
| `GET` | `/ai/conversations/:id` | Yes | Fetch a single conversation |
| `PATCH` | `/ai/conversations/:id` | Yes | Rename conversation |
| `DELETE` | `/ai/conversations/:id` | Yes | Delete conversation |
| `POST` | `/ai/summarize` | Yes | Summarize a document and save summary |
| `POST` | `/ai/explain` | Yes | Explain a concept grounded in user chunks |
| `POST` | `/ai/quiz` | Yes | Generate AI quiz from selected documents/notes |
| `POST` | `/ai/flashcards` | Yes | Generate AI flashcards from selected documents/notes |
| `POST` | `/ai/compare` | Yes | Compare two processed documents |
| `POST` | `/ai/extract-concepts` | Yes | Extract knowledge graph nodes and edges from a document |

## Semantic Search, Notes & Graph

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/search/semantic?q=...` | Yes | Cosine similarity semantic search across document chunks and notes |
| `GET` | `/notes` | Yes | List notes (`search`, `tag`, `documentId` filters) |
| `POST` | `/notes` | Yes | Create Markdown note |
| `PATCH` | `/notes/:id` | Yes | Update note (content, tags, pin, linked documents) |
| `DELETE` | `/notes/:id` | Yes | Delete note |
| `GET` | `/graph` | Yes | Get knowledge graph nodes & edges (`documentId` optional filter) |

## Quizzes, Flashcards, Revision, Analytics & Settings

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/quizzes` | Yes | List saved quizzes and past attempts |
| `POST` | `/quizzes` | Yes | Generate a new quiz |
| `DELETE` | `/quizzes/:id` | Yes | Delete quiz |
| `POST` | `/quizzes/:id/attempts` | Yes | Submit answers, grade, log topic breakdown, auto-schedule weak revisions |
| `GET` | `/flashcards` | Yes | List flashcards and review history |
| `POST` | `/flashcards` | Yes | Create manual flashcard |
| `DELETE` | `/flashcards/:id` | Yes | Delete flashcard |
| `POST` | `/flashcards/:id/review` | Yes | Record `easy` / `difficult` review via SM-2 scheduler |
| `GET` | `/revision` | Yes | List revision tasks grouped into `overdue`, `today`, `upcoming`, `completed` |
| `POST` | `/revision` | Yes | Schedule a new revision task |
| `PATCH` | `/revision/:id` | Yes | Update or complete task (triggers SM-2 next interval scheduling) |
| `DELETE` | `/revision/:id` | Yes | Delete revision task |
| `GET` | `/analytics/overview` | Yes | Dashboard & analytics aggregates, topic mastery, and knowledge gap detection |
| `GET` | `/settings` | Yes | Fetch user preferences |
| `PATCH` | `/settings` | Yes | Update theme, AI tone, max citations, daily revision goal |
| `GET` | `/usage` | Yes | Gemini API configuration status and token usage totals |
