# KnowledgeOS Roadmap

## Phase 1 — Core Platform (Completed)
- Full-stack TypeScript monorepo (`frontend/` + `backend/`)
- HttpOnly Cookie JWT authentication with `bcrypt` hashing and `tokenVersion` revocation
- Multi-format document ingestion (PDF, DOCX, TXT, Markdown)
- Local Transformers.js embeddings (`Xenova/all-MiniLM-L6-v2`) & cosine similarity search
- Grounded Gemini RAG assistant with inline page citations
- Interactive AI Knowledge Graph (React Flow)
- Notes CRUD, AI Quizzes, Flashcards, Knowledge Gap Detector, SM-2 Smart Revision, Recharts Analytics

## Phase 2 — Cloud Persistence & Scale (Next)
- Swap `Local*Repository` to `Mongo*Repository` on MongoDB Atlas
- Migrate local file uploads to Supabase Storage buckets with signed URLs
- Add MongoDB Atlas Vector Search (`$vectorSearch`) for large document libraries
- Configure transactional SMTP email delivery for password resets

## Phase 3 — Collaboration & Multi-Modal Intelligence
- Shared collections and team study workspaces
- Streaming Server-Sent Events (SSE) for AI responses
- Audio lecture transcription & slide image OCR ingestion
- Browser extension web-clipper directly into KnowledgeOS notes and collections
