import {
  ActivityLog,
  ConceptEdge,
  ConceptNode,
  Conversation,
  DocumentChunk,
  DocumentRecord,
  Flashcard,
  FlashcardReview,
  Note,
  PasswordResetToken,
  Quiz,
  QuizAttempt,
  RevisionTask,
  SearchHistoryItem,
  UsageRecord,
  User,
  UserSettings,
} from '../types/models.js';

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  create(user: User): Promise<User>;
  update(id: string, patch: Partial<User>): Promise<User | null>;
  delete(id: string): Promise<boolean>;
}

export interface IPasswordResetRepository {
  create(token: PasswordResetToken): Promise<PasswordResetToken>;
  findValidByTokenHash(tokenHash: string): Promise<PasswordResetToken | null>;
  markUsed(id: string): Promise<void>;
  deleteByUserId(userId: string): Promise<void>;
}

export interface IDocumentRepository {
  findByUser(userId: string): Promise<DocumentRecord[]>;
  findById(id: string, userId: string): Promise<DocumentRecord | null>;
  create(doc: DocumentRecord): Promise<DocumentRecord>;
  update(id: string, userId: string, patch: Partial<DocumentRecord>): Promise<DocumentRecord | null>;
  delete(id: string, userId: string): Promise<boolean>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IChunkRepository {
  findByUser(userId: string, documentIds?: string[]): Promise<DocumentChunk[]>;
  findByDocument(documentId: string, userId: string): Promise<DocumentChunk[]>;
  replaceForDocument(documentId: string, userId: string, chunks: DocumentChunk[]): Promise<void>;
  deleteByDocument(documentId: string, userId: string): Promise<void>;
  deleteByUser(userId: string): Promise<void>;
}

export interface INoteRepository {
  findByUser(userId: string): Promise<Note[]>;
  findById(id: string, userId: string): Promise<Note | null>;
  create(note: Note): Promise<Note>;
  update(id: string, userId: string, patch: Partial<Note>): Promise<Note | null>;
  delete(id: string, userId: string): Promise<boolean>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IConversationRepository {
  findByUser(userId: string): Promise<Conversation[]>;
  findById(id: string, userId: string): Promise<Conversation | null>;
  create(conversation: Conversation): Promise<Conversation>;
  update(id: string, userId: string, patch: Partial<Conversation>): Promise<Conversation | null>;
  delete(id: string, userId: string): Promise<boolean>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IGraphRepository {
  getNodes(userId: string): Promise<ConceptNode[]>;
  getEdges(userId: string): Promise<ConceptEdge[]>;
  upsertNodesAndEdges(
    userId: string,
    documentId: string,
    nodes: ConceptNode[],
    edges: ConceptEdge[]
  ): Promise<void>;
  deleteByDocument(userId: string, documentId: string): Promise<void>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IQuizRepository {
  findQuizzesByUser(userId: string): Promise<Quiz[]>;
  findQuizById(id: string, userId: string): Promise<Quiz | null>;
  createQuiz(quiz: Quiz): Promise<Quiz>;
  deleteQuiz(id: string, userId: string): Promise<boolean>;
  findAttemptsByUser(userId: string): Promise<QuizAttempt[]>;
  createAttempt(attempt: QuizAttempt): Promise<QuizAttempt>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IFlashcardRepository {
  findByUser(userId: string): Promise<Flashcard[]>;
  findById(id: string, userId: string): Promise<Flashcard | null>;
  create(card: Flashcard): Promise<Flashcard>;
  createMany(cards: Flashcard[]): Promise<Flashcard[]>;
  update(id: string, userId: string, patch: Partial<Flashcard>): Promise<Flashcard | null>;
  delete(id: string, userId: string): Promise<boolean>;
  addReview(review: FlashcardReview): Promise<FlashcardReview>;
  findReviewsByUser(userId: string): Promise<FlashcardReview[]>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IRevisionRepository {
  findByUser(userId: string): Promise<RevisionTask[]>;
  findById(id: string, userId: string): Promise<RevisionTask | null>;
  create(task: RevisionTask): Promise<RevisionTask>;
  update(id: string, userId: string, patch: Partial<RevisionTask>): Promise<RevisionTask | null>;
  delete(id: string, userId: string): Promise<boolean>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IActivityRepository {
  findByUser(userId: string, limit?: number): Promise<ActivityLog[]>;
  create(log: ActivityLog): Promise<ActivityLog>;
  deleteByUser(userId: string): Promise<void>;
}

export interface ISettingsRepository {
  getByUser(userId: string): Promise<UserSettings>;
  upsert(settings: UserSettings): Promise<UserSettings>;
  deleteByUser(userId: string): Promise<void>;
}

export interface IUsageRepository {
  findByUser(userId: string): Promise<UsageRecord[]>;
  create(record: UsageRecord): Promise<UsageRecord>;
  deleteByUser(userId: string): Promise<void>;
}

export interface ISearchHistoryRepository {
  findByUser(userId: string, limit?: number): Promise<SearchHistoryItem[]>;
  create(item: SearchHistoryItem): Promise<SearchHistoryItem>;
  deleteByUser(userId: string): Promise<void>;
}
