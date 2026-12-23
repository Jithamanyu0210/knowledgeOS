import { z } from 'zod';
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
} from '../../types/models.js';
import {
  IActivityRepository,
  IChunkRepository,
  IConversationRepository,
  IDocumentRepository,
  IFlashcardRepository,
  IGraphRepository,
  INoteRepository,
  IPasswordResetRepository,
  IQuizRepository,
  IRevisionRepository,
  ISearchHistoryRepository,
  ISettingsRepository,
  IUsageRepository,
  IUserRepository,
} from '../interfaces.js';
import { JsonStore } from './jsonStore.js';

const anyRecordSchema = z.record(z.unknown()) as unknown as z.ZodType<never>;

function createStore<T>(fileName: string): JsonStore<T> {
  return new JsonStore<T>(fileName, anyRecordSchema as unknown as z.ZodType<T>);
}

/** @development-only */
export class LocalUserRepository implements IUserRepository {
  private readonly store = createStore<User>('users.json');

  async findById(id: string): Promise<User | null> {
    const users = await this.store.readAll();
    return users.find((u) => u.id === id) ?? null;
  }

  async findByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    const users = await this.store.readAll();
    return users.find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  async create(user: User): Promise<User> {
    return this.store.mutate((items) => {
      const exists = items.some((u) => u.email.toLowerCase() === user.email.toLowerCase());
      if (exists) {
        throw new Error('DUPLICATE_EMAIL');
      }
      return { items: [...items, user], result: user };
    });
  }

  async update(id: string, patch: Partial<User>): Promise<User | null> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((u) => u.id === id);
      if (idx === -1) return { items, result: null };
      const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
      const next = [...items];
      next[idx] = updated;
      return { items: next, result: updated };
    });
  }

  async delete(id: string): Promise<boolean> {
    return this.store.mutate((items) => {
      const next = items.filter((u) => u.id !== id);
      return { items: next, result: next.length !== items.length };
    });
  }
}

/** @development-only */
export class LocalPasswordResetRepository implements IPasswordResetRepository {
  private readonly store = createStore<PasswordResetToken>('password-resets.json');

  async create(token: PasswordResetToken): Promise<PasswordResetToken> {
    return this.store.mutate((items) => ({
      items: [...items, token],
      result: token,
    }));
  }

  async findValidByTokenHash(tokenHash: string): Promise<PasswordResetToken | null> {
    const items = await this.store.readAll();
    const now = Date.now();
    return (
      items.find(
        (t) => t.tokenHash === tokenHash && !t.used && new Date(t.expiresAt).getTime() > now
      ) ?? null
    );
  }

  async markUsed(id: string): Promise<void> {
    await this.store.mutate((items) => {
      const next = items.map((t) => (t.id === id ? { ...t, used: true } : t));
      return { items: next, result: undefined };
    });
  }

  async deleteByUserId(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((t) => t.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalDocumentRepository implements IDocumentRepository {
  private readonly store = createStore<DocumentRecord>('documents.json');

  async findByUser(userId: string): Promise<DocumentRecord[]> {
    const docs = await this.store.readAll();
    return docs
      .filter((d) => d.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findById(id: string, userId: string): Promise<DocumentRecord | null> {
    const docs = await this.store.readAll();
    return docs.find((d) => d.id === id && d.userId === userId) ?? null;
  }

  async create(doc: DocumentRecord): Promise<DocumentRecord> {
    return this.store.mutate((items) => ({
      items: [...items, doc],
      result: doc,
    }));
  }

  async update(
    id: string,
    userId: string,
    patch: Partial<DocumentRecord>
  ): Promise<DocumentRecord | null> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((d) => d.id === id && d.userId === userId);
      if (idx === -1) return { items, result: null };
      const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
      const next = [...items];
      next[idx] = updated;
      return { items: next, result: updated };
    });
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return this.store.mutate((items) => {
      const next = items.filter((d) => !(d.id === id && d.userId === userId));
      return { items: next, result: next.length !== items.length };
    });
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((d) => d.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalChunkRepository implements IChunkRepository {
  private readonly store = createStore<DocumentChunk>('document-chunks.json');

  async findByUser(userId: string, documentIds?: string[]): Promise<DocumentChunk[]> {
    const chunks = await this.store.readAll();
    const idSet = documentIds && documentIds.length > 0 ? new Set(documentIds) : null;
    return chunks.filter((c) => c.userId === userId && (!idSet || idSet.has(c.documentId)));
  }

  async findByDocument(documentId: string, userId: string): Promise<DocumentChunk[]> {
    const chunks = await this.store.readAll();
    return chunks
      .filter((c) => c.documentId === documentId && c.userId === userId)
      .sort((a, b) => a.chunkIndex - b.chunkIndex);
  }

  async replaceForDocument(
    documentId: string,
    userId: string,
    chunks: DocumentChunk[]
  ): Promise<void> {
    await this.store.mutate((items) => {
      const filtered = items.filter((c) => !(c.documentId === documentId && c.userId === userId));
      return { items: [...filtered, ...chunks], result: undefined };
    });
  }

  async deleteByDocument(documentId: string, userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((c) => !(c.documentId === documentId && c.userId === userId)),
      result: undefined,
    }));
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((c) => c.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalNoteRepository implements INoteRepository {
  private readonly store = createStore<Note>('notes.json');

  async findByUser(userId: string): Promise<Note[]> {
    const notes = await this.store.readAll();
    return notes
      .filter((n) => n.userId === userId)
      .sort((a, b) => {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
  }

  async findById(id: string, userId: string): Promise<Note | null> {
    const notes = await this.store.readAll();
    return notes.find((n) => n.id === id && n.userId === userId) ?? null;
  }

  async create(note: Note): Promise<Note> {
    return this.store.mutate((items) => ({ items: [...items, note], result: note }));
  }

  async update(id: string, userId: string, patch: Partial<Note>): Promise<Note | null> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((n) => n.id === id && n.userId === userId);
      if (idx === -1) return { items, result: null };
      const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
      const next = [...items];
      next[idx] = updated;
      return { items: next, result: updated };
    });
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return this.store.mutate((items) => {
      const next = items.filter((n) => !(n.id === id && n.userId === userId));
      return { items: next, result: next.length !== items.length };
    });
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((n) => n.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalConversationRepository implements IConversationRepository {
  private readonly store = createStore<Conversation>('conversations.json');

  async findByUser(userId: string): Promise<Conversation[]> {
    const items = await this.store.readAll();
    return items
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  async findById(id: string, userId: string): Promise<Conversation | null> {
    const items = await this.store.readAll();
    return items.find((c) => c.id === id && c.userId === userId) ?? null;
  }

  async create(conversation: Conversation): Promise<Conversation> {
    return this.store.mutate((items) => ({
      items: [...items, conversation],
      result: conversation,
    }));
  }

  async update(
    id: string,
    userId: string,
    patch: Partial<Conversation>
  ): Promise<Conversation | null> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((c) => c.id === id && c.userId === userId);
      if (idx === -1) return { items, result: null };
      const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
      const next = [...items];
      next[idx] = updated;
      return { items: next, result: updated };
    });
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return this.store.mutate((items) => {
      const next = items.filter((c) => !(c.id === id && c.userId === userId));
      return { items: next, result: next.length !== items.length };
    });
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((c) => c.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalGraphRepository implements IGraphRepository {
  private readonly nodesStore = createStore<ConceptNode>('graph-nodes.json');
  private readonly edgesStore = createStore<ConceptEdge>('graph-edges.json');

  async getNodes(userId: string): Promise<ConceptNode[]> {
    const nodes = await this.nodesStore.readAll();
    return nodes.filter((n) => n.userId === userId);
  }

  async getEdges(userId: string): Promise<ConceptEdge[]> {
    const edges = await this.edgesStore.readAll();
    return edges.filter((e) => e.userId === userId);
  }

  async upsertNodesAndEdges(
    userId: string,
    documentId: string,
    nodes: ConceptNode[],
    edges: ConceptEdge[]
  ): Promise<void> {
    // Replace existing edges for this document and merge concept nodes by normalized label
    const labelToId = new Map<string, string>();

    await this.nodesStore.mutate((existing) => {
      const userNodes = existing.filter((n) => n.userId === userId);
      const otherNodes = existing.filter((n) => n.userId !== userId);

      // Remove documentId from existing user nodes first
      const cleanedUserNodes = userNodes
        .map((n) => ({
          ...n,
          documentIds: n.documentIds.filter((id) => id !== documentId),
        }))
        .filter((n) => n.documentIds.length > 0);

      for (const n of cleanedUserNodes) {
        labelToId.set(n.label.trim().toLowerCase(), n.id);
      }

      for (const incoming of nodes) {
        const key = incoming.label.trim().toLowerCase();
        const existingId = labelToId.get(key);
        if (existingId) {
          const target = cleanedUserNodes.find((n) => n.id === existingId);
          if (target) {
            if (!target.documentIds.includes(documentId)) {
              target.documentIds.push(documentId);
            }
            if (incoming.description && incoming.description.length > target.description.length) {
              target.description = incoming.description;
            }
            target.importance = Math.max(target.importance, incoming.importance);
          }
        } else {
          labelToId.set(key, incoming.id);
          cleanedUserNodes.push(incoming);
        }
      }

      return { items: [...otherNodes, ...cleanedUserNodes], result: undefined };
    });

    // Remap incoming edge source/target IDs if merged with existing nodes
    const incomingIdToLabel = new Map(nodes.map((n) => [n.id, n.label.trim().toLowerCase()]));
    const normalizedEdges = edges
      .map((e) => {
        const srcLabel = incomingIdToLabel.get(e.source);
        const tgtLabel = incomingIdToLabel.get(e.target);
        const mappedSource = srcLabel ? labelToId.get(srcLabel) ?? e.source : e.source;
        const mappedTarget = tgtLabel ? labelToId.get(tgtLabel) ?? e.target : e.target;
        return { ...e, source: mappedSource, target: mappedTarget };
      })
      .filter((e) => e.source !== e.target);

    await this.edgesStore.mutate((existing) => {
      const filtered = existing.filter(
        (e) => !(e.userId === userId && e.documentId === documentId)
      );
      return { items: [...filtered, ...normalizedEdges], result: undefined };
    });
  }

  async deleteByDocument(userId: string, documentId: string): Promise<void> {
    await this.nodesStore.mutate((existing) => {
      const next = existing
        .map((n) => {
          if (n.userId !== userId) return n;
          return { ...n, documentIds: n.documentIds.filter((id) => id !== documentId) };
        })
        .filter((n) => n.userId !== userId || n.documentIds.length > 0);
      return { items: next, result: undefined };
    });

    await this.edgesStore.mutate((existing) => ({
      items: existing.filter((e) => !(e.userId === userId && e.documentId === documentId)),
      result: undefined,
    }));
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.nodesStore.mutate((items) => ({
      items: items.filter((n) => n.userId !== userId),
      result: undefined,
    }));
    await this.edgesStore.mutate((items) => ({
      items: items.filter((e) => e.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalQuizRepository implements IQuizRepository {
  private readonly quizzesStore = createStore<Quiz>('quizzes.json');
  private readonly attemptsStore = createStore<QuizAttempt>('quiz-attempts.json');

  async findQuizzesByUser(userId: string): Promise<Quiz[]> {
    const items = await this.quizzesStore.readAll();
    return items
      .filter((q) => q.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async findQuizById(id: string, userId: string): Promise<Quiz | null> {
    const items = await this.quizzesStore.readAll();
    return items.find((q) => q.id === id && q.userId === userId) ?? null;
  }

  async createQuiz(quiz: Quiz): Promise<Quiz> {
    return this.quizzesStore.mutate((items) => ({ items: [...items, quiz], result: quiz }));
  }

  async deleteQuiz(id: string, userId: string): Promise<boolean> {
    return this.quizzesStore.mutate((items) => {
      const next = items.filter((q) => !(q.id === id && q.userId === userId));
      return { items: next, result: next.length !== items.length };
    });
  }

  async findAttemptsByUser(userId: string): Promise<QuizAttempt[]> {
    const items = await this.attemptsStore.readAll();
    return items
      .filter((a) => a.userId === userId)
      .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime());
  }

  async createAttempt(attempt: QuizAttempt): Promise<QuizAttempt> {
    return this.attemptsStore.mutate((items) => ({
      items: [...items, attempt],
      result: attempt,
    }));
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.quizzesStore.mutate((items) => ({
      items: items.filter((q) => q.userId !== userId),
      result: undefined,
    }));
    await this.attemptsStore.mutate((items) => ({
      items: items.filter((a) => a.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalFlashcardRepository implements IFlashcardRepository {
  private readonly store = createStore<Flashcard>('flashcards.json');
  private readonly reviewStore = createStore<FlashcardReview>('flashcard-reviews.json');

  async findByUser(userId: string): Promise<Flashcard[]> {
    const items = await this.store.readAll();
    return items
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(a.nextReviewAt).getTime() - new Date(b.nextReviewAt).getTime());
  }

  async findById(id: string, userId: string): Promise<Flashcard | null> {
    const items = await this.store.readAll();
    return items.find((c) => c.id === id && c.userId === userId) ?? null;
  }

  async create(card: Flashcard): Promise<Flashcard> {
    return this.store.mutate((items) => ({ items: [...items, card], result: card }));
  }

  async createMany(cards: Flashcard[]): Promise<Flashcard[]> {
    return this.store.mutate((items) => ({ items: [...items, ...cards], result: cards }));
  }

  async update(id: string, userId: string, patch: Partial<Flashcard>): Promise<Flashcard | null> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((c) => c.id === id && c.userId === userId);
      if (idx === -1) return { items, result: null };
      const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
      const next = [...items];
      next[idx] = updated;
      return { items: next, result: updated };
    });
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return this.store.mutate((items) => {
      const next = items.filter((c) => !(c.id === id && c.userId === userId));
      return { items: next, result: next.length !== items.length };
    });
  }

  async addReview(review: FlashcardReview): Promise<FlashcardReview> {
    return this.reviewStore.mutate((items) => ({
      items: [...items, review],
      result: review,
    }));
  }

  async findReviewsByUser(userId: string): Promise<FlashcardReview[]> {
    const items = await this.reviewStore.readAll();
    return items
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(b.reviewedAt).getTime() - new Date(a.reviewedAt).getTime());
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((c) => c.userId !== userId),
      result: undefined,
    }));
    await this.reviewStore.mutate((items) => ({
      items: items.filter((r) => r.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalRevisionRepository implements IRevisionRepository {
  private readonly store = createStore<RevisionTask>('revisions.json');

  async findByUser(userId: string): Promise<RevisionTask[]> {
    const items = await this.store.readAll();
    return items
      .filter((r) => r.userId === userId)
      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  }

  async findById(id: string, userId: string): Promise<RevisionTask | null> {
    const items = await this.store.readAll();
    return items.find((r) => r.id === id && r.userId === userId) ?? null;
  }

  async create(task: RevisionTask): Promise<RevisionTask> {
    return this.store.mutate((items) => ({ items: [...items, task], result: task }));
  }

  async update(
    id: string,
    userId: string,
    patch: Partial<RevisionTask>
  ): Promise<RevisionTask | null> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((r) => r.id === id && r.userId === userId);
      if (idx === -1) return { items, result: null };
      const updated = { ...items[idx], ...patch, updatedAt: new Date().toISOString() };
      const next = [...items];
      next[idx] = updated;
      return { items: next, result: updated };
    });
  }

  async delete(id: string, userId: string): Promise<boolean> {
    return this.store.mutate((items) => {
      const next = items.filter((r) => !(r.id === id && r.userId === userId));
      return { items: next, result: next.length !== items.length };
    });
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((r) => r.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalActivityRepository implements IActivityRepository {
  private readonly store = createStore<ActivityLog>('activities.json');

  async findByUser(userId: string, limit = 50): Promise<ActivityLog[]> {
    const items = await this.store.readAll();
    return items
      .filter((a) => a.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async create(log: ActivityLog): Promise<ActivityLog> {
    return this.store.mutate((items) => ({ items: [...items, log], result: log }));
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((a) => a.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalSettingsRepository implements ISettingsRepository {
  private readonly store = createStore<UserSettings>('settings.json');

  async getByUser(userId: string): Promise<UserSettings> {
    const items = await this.store.readAll();
    const existing = items.find((s) => s.userId === userId);
    if (existing) return existing;
    return {
      userId,
      theme: 'system',
      aiPreferredTone: 'detailed',
      aiMaxCitations: 5,
      dailyRevisionGoal: 5,
      updatedAt: new Date().toISOString(),
    };
  }

  async upsert(settings: UserSettings): Promise<UserSettings> {
    return this.store.mutate((items) => {
      const idx = items.findIndex((s) => s.userId === settings.userId);
      const next = [...items];
      if (idx === -1) {
        next.push(settings);
      } else {
        next[idx] = settings;
      }
      return { items: next, result: settings };
    });
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((s) => s.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalUsageRepository implements IUsageRepository {
  private readonly store = createStore<UsageRecord>('usage.json');

  async findByUser(userId: string): Promise<UsageRecord[]> {
    const items = await this.store.readAll();
    return items
      .filter((u) => u.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }

  async create(record: UsageRecord): Promise<UsageRecord> {
    return this.store.mutate((items) => ({ items: [...items, record], result: record }));
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((u) => u.userId !== userId),
      result: undefined,
    }));
  }
}

/** @development-only */
export class LocalSearchHistoryRepository implements ISearchHistoryRepository {
  private readonly store = createStore<SearchHistoryItem>('search-history.json');

  async findByUser(userId: string, limit = 15): Promise<SearchHistoryItem[]> {
    const items = await this.store.readAll();
    return items
      .filter((s) => s.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit);
  }

  async create(item: SearchHistoryItem): Promise<SearchHistoryItem> {
    return this.store.mutate((items) => ({ items: [...items, item], result: item }));
  }

  async deleteByUser(userId: string): Promise<void> {
    await this.store.mutate((items) => ({
      items: items.filter((s) => s.userId !== userId),
      result: undefined,
    }));
  }
}
