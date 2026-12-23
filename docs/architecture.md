# KnowledgeOS System Architecture

## 1. High-Level Overview

KnowledgeOS follows a clean, layered client-server architecture separating presentation, API routing, domain services, AI orchestration, and data persistence.

```text
React Frontend (localhost:5173)
   │  Axios (withCredentials: true, HttpOnly JWT cookie)
   ▼
Express REST API (localhost:5000)
   ├── Security Middleware (Helmet, CORS, Rate Limit, Cookie Parser, Zod)
   ├── Auth & Ownership Middleware (requireAuth, tokenVersion check)
   ├── Controllers & Validators
   ├── Domain Services
   │     ├── Document Processing (pdf-parse, mammoth, chunker)
   │     ├── Embeddings (@huggingface/transformers Xenova/all-MiniLM-L6-v2)
   │     ├── RAG Pipeline (cosine similarity ranking -> Gemini grounded prompt)
   │     ├── Gemini Service (@google/genai, retry, timeout, token usage logging)
   │     ├── Graph Service (AI concept & relationship extraction)
   │     └── Revision Scheduler (SM-2 spaced repetition)
   └── Repository Abstraction Layer
         └── Local JSON Repositories (@development-only -> MongoDB Atlas later)
```

## 2. Document Processing & RAG Pipeline

1. **Upload:** Multer validates extensions (`.pdf`, `.docx`, `.txt`, `.md`), MIME types, and size limits (`15 MB` default), writing to `storage/uploads/<userId>/`.
2. **Extraction:** `extractor.service.ts` extracts text while tracking page numbers (`DocumentPage[]`) and cleans whitespace/control characters.
3. **Chunking:** `chunker.service.ts` splits pages into ~750-character overlapping chunks (`120` chars overlap) while preserving sentence boundaries and `pageNumber`.
4. **Vectorization:** `embedding.service.ts` embeds chunks locally via `TransformersEmbeddingProvider` (`Xenova/all-MiniLM-L6-v2` with mean pooling and normalization).
5. **Storage:** Processed full text is saved to `storage/processed/<documentId>.json`; chunks and embeddings are stored in `IChunkRepository`.
6. **RAG Retrieval:** On `POST /api/ai/chat`, the user's question is embedded, ranked via `cosineSimilarity` against their completed document chunks (optionally filtered by `documentIds`), and top-K passages are passed to Gemini with inline citation instructions.

## 3. Security Controls

- **Zero Client Secrets:** `GEMINI_API_KEY` and `JWT_SECRET` exist strictly in `backend/.env`.
- **Ownership Enforcement:** Every repository query for documents, notes, conversations, quizzes, flashcards, and revisions scopes by `req.user.id`.
- **Path Traversal Prevention:** File downloads resolve `storagePath` and verify containment within `storage/uploads/<userId>/`.
- **Token Revocation:** `tokenVersion` on the User record invalidates prior JWTs immediately upon logout or password change.
