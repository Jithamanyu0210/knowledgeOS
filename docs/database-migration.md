# Migrating KnowledgeOS from Local JSON Storage to MongoDB Atlas

KnowledgeOS uses a clean **Repository Pattern** (`backend/src/repositories/interfaces.ts`) so that the temporary local JSON persistence layer (`backend/src/repositories/local/`) can be replaced with MongoDB Atlas + Mongoose without rewriting controllers, validators, or frontend code.

---

## Step 1: Install Mongoose

```bash
cd backend
npm install mongoose
```

## Step 2: Add Environment Variable

Add `MONGODB_URI` to `backend/.env` and `backend/src/config/env.ts`:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/knowledgeos?retryWrites=true&w=majority
```

Connect on startup in `backend/src/server.ts` using `mongoose.connect(env.MONGODB_URI)`.

## Step 3: Create Mongoose Schemas

Create `backend/src/repositories/mongo/schemas/` matching the exact domain interfaces in `backend/src/types/models.ts`:
- `UserSchema` (unique index on `email`, `tokenVersion` integer)
- `PasswordResetTokenSchema` (TTL index on `expiresAt`)
- `DocumentSchema` (indexed by `userId`, `status`, `collection`)
- `DocumentChunkSchema` (indexed by `userId`, `documentId`; optional Atlas Vector Search index on `embedding`)
- `NoteSchema`, `ConversationSchema`, `ConceptNodeSchema`, `ConceptEdgeSchema`
- `QuizSchema`, `QuizAttemptSchema`, `FlashcardSchema`, `FlashcardReviewSchema`
- `RevisionTaskSchema`, `ActivityLogSchema`, `UserSettingsSchema`, `UsageRecordSchema`, `SearchHistorySchema`

Ensure `toJSON` transforms `_id` to `id` (or store string UUID `id` directly for 1:1 parity).

## Step 4: Implement Mongo Repositories

Create `backend/src/repositories/mongo/` classes implementing each interface from `backend/src/repositories/interfaces.ts`:
- `MongoUserRepository implements IUserRepository`
- `MongoDocumentRepository implements IDocumentRepository`
- `MongoChunkRepository implements IChunkRepository`
- `MongoNoteRepository implements INoteRepository`
- `MongoConversationRepository implements IConversationRepository`
- `MongoGraphRepository implements IGraphRepository`
- `MongoQuizRepository implements IQuizRepository`
- `MongoFlashcardRepository implements IFlashcardRepository`
- `MongoRevisionRepository implements IRevisionRepository`
- `MongoActivityRepository implements IActivityRepository`
- `MongoSettingsRepository implements ISettingsRepository`
- `MongoUsageRepository implements IUsageRepository`
- `MongoSearchHistoryRepository implements ISearchHistoryRepository`

## Step 5: Swap the Container Binding

In `backend/src/repositories/index.ts`, replace the `Local*Repository` instantiations with `Mongo*Repository` instantiations.

No controller, route, middleware, or frontend file needs modification.

## Step 6: Optional Upgrade to Supabase Storage & Atlas Vector Search

- **File Storage:** Replace local disk Multer destination (`storage/uploads/`) with Supabase Storage signed uploads/downloads inside `documents.controller.ts` and `processor.service.ts`.
- **Vector Search:** Replace in-memory `cosineSimilarity` in `rag.service.ts` with MongoDB Atlas `$vectorSearch` aggregation over `DocumentChunk.embedding` (`384` dimensions for `all-MiniLM-L6-v2`).
