import {
  AnalyticsOverview,
  ChatMessage,
  ConceptEdge,
  ConceptNode,
  Conversation,
  CoverageReportItem,
  DifficultyLevel,
  DocumentPage,
  DocumentRecord,
  Flashcard,
  FlashcardReview,
  Note,
  Quiz,
  QuizAttempt,
  RevisionTask,
  SavedDocumentSummary,
  SemanticSearchResult,
  SummaryDetailLevel,
  SummaryEnhancementMode,
  SummaryFormat,
  SummaryMode,
  UsageSummary,
  User,
  UserSettings,
} from '../types/api';
import { API_BASE_URL, apiClient } from './apiClient';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const healthApi = {
  async check() {
    const res = await apiClient.get<
      ApiEnvelope<{ status: string; aiConfigured: boolean; storageMode: string }>
    >('/health');
    return res.data.data;
  },
};

export const authApi = {
  async register(payload: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }): Promise<User> {
    const res = await apiClient.post<ApiEnvelope<{ user: User }>>('/auth/register', payload);
    return res.data.data.user;
  },

  async login(payload: { email: string; password: string }): Promise<User> {
    const res = await apiClient.post<ApiEnvelope<{ user: User }>>('/auth/login', payload);
    return res.data.data.user;
  },

  async logout(): Promise<void> {
    await apiClient.post('/auth/logout');
  },

  async me(): Promise<User> {
    const res = await apiClient.get<ApiEnvelope<{ user: User }>>('/auth/me');
    return res.data.data.user;
  },

  async updateProfile(name: string): Promise<User> {
    const res = await apiClient.patch<ApiEnvelope<{ user: User }>>('/auth/profile', { name });
    return res.data.data.user;
  },

  async changePassword(payload: {
    currentPassword: string;
    newPassword: string;
    confirmPassword: string;
  }): Promise<void> {
    await apiClient.post('/auth/change-password', payload);
  },

  async forgotPassword(email: string): Promise<{ message: string; devResetToken?: string; devNote?: string }> {
    const res = await apiClient.post<
      ApiEnvelope<{ message: string; devResetToken?: string; devNote?: string }>
    >('/auth/forgot-password', { email });
    return res.data.data;
  },

  async resetPassword(payload: {
    token: string;
    password: string;
    confirmPassword: string;
  }): Promise<{ message: string }> {
    const res = await apiClient.post<ApiEnvelope<{ message: string }>>(
      '/auth/reset-password',
      payload
    );
    return res.data.data;
  },

  async deleteAccount(): Promise<void> {
    await apiClient.delete('/auth/account');
  },
};

export const documentsApi = {
  async list(params?: Record<string, string>): Promise<DocumentRecord[]> {
    const res = await apiClient.get<ApiEnvelope<{ documents: DocumentRecord[] }>>('/documents', {
      params,
    });
    return res.data.data.documents;
  },

  async upload(
    files: File[],
    meta?: { collection?: string; folder?: string; tags?: string }
  ): Promise<DocumentRecord[]> {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    if (meta?.collection) formData.append('collection', meta.collection);
    if (meta?.folder) formData.append('folder', meta.folder);
    if (meta?.tags) formData.append('tags', meta.tags);

    const res = await apiClient.post<ApiEnvelope<{ documents: DocumentRecord[] }>>(
      '/documents/upload',
      formData,
      {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 120000,
      }
    );
    return res.data.data.documents;
  },

  async uploadWithWarnings(
    files: File[],
    meta?: { collection?: string; folder?: string; tags?: string }
  ): Promise<{ documents: DocumentRecord[]; warnings: string[] }> {
    const formData = new FormData();
    files.forEach((f) => formData.append('files', f));
    if (meta?.collection) formData.append('collection', meta.collection);
    if (meta?.folder) formData.append('folder', meta.folder);
    if (meta?.tags) formData.append('tags', meta.tags);

    const res = await apiClient.post<
      ApiEnvelope<{ documents: DocumentRecord[]; warnings?: string[] }>
    >('/documents/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 120000,
    });
    return {
      documents: res.data.data.documents,
      warnings: res.data.data.warnings ?? [],
    };
  },

  async retry(id: string): Promise<DocumentRecord> {
    const res = await apiClient.post<ApiEnvelope<{ document: DocumentRecord }>>(
      `/documents/${id}/retry`,
      {},
      { timeout: 120000 }
    );
    return res.data.data.document;
  },

  async getById(id: string): Promise<{
    document: DocumentRecord;
    content: string;
    pages: DocumentPage[];
  }> {
    const res = await apiClient.get<
      ApiEnvelope<{ document: DocumentRecord; content: string; pages: DocumentPage[] }>
    >(`/documents/${id}`);
    return res.data.data;
  },

  async update(
    id: string,
    patch: Partial<Pick<DocumentRecord, 'title' | 'tags' | 'collection' | 'folder'>>
  ): Promise<DocumentRecord> {
    const res = await apiClient.patch<ApiEnvelope<{ document: DocumentRecord }>>(
      `/documents/${id}`,
      patch
    );
    return res.data.data.document;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/documents/${id}`);
  },

  getDownloadUrl(id: string): string {
    return `${API_BASE_URL}/documents/${id}/download`;
  },

  getSummaryPdfUrl(id: string, mode: SummaryMode): string {
    return `${API_BASE_URL}/documents/${id}/summary/pdf?mode=${encodeURIComponent(mode)}`;
  },

  async downloadSummaryPdf(id: string, title: string, mode: SummaryMode): Promise<void> {
    try {
      const res = await apiClient.get(`/documents/${id}/summary/pdf`, {
        params: { mode },
        responseType: 'blob',
        timeout: 60000,
      });

      const blob = new Blob([res.data], { type: 'application/pdf' });
      if (blob.size === 0) {
        throw new Error('Downloaded PDF file was empty. Please regenerate the summary and retry.');
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 50)}_${mode}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err: unknown) {
      if (
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        (err as { response?: { data?: Blob } }).response?.data instanceof Blob
      ) {
        const text = await (err as { response: { data: Blob } }).response.data.text();
        try {
          const parsed = JSON.parse(text) as { error?: { message?: string } };
          if (parsed?.error?.message) throw new Error(parsed.error.message);
        } catch (parseErr) {
          if (parseErr instanceof Error && parseErr.message !== text) throw parseErr;
        }
      }
      throw err instanceof Error ? err : new Error('Failed to download PDF summary');
    }
  },

  async updateSummary(
    id: string,
    payload: { mode: SummaryMode; content: string; keyTakeaways?: string[] }
  ): Promise<{ document: DocumentRecord; savedSummary: SavedDocumentSummary }> {
    const res = await apiClient.put<
      ApiEnvelope<{ document: DocumentRecord; savedSummary: SavedDocumentSummary }>
    >(`/documents/${id}/summary`, payload);
    return res.data.data;
  },
};

export const aiApi = {
  async listConversations(): Promise<Conversation[]> {
    const res = await apiClient.get<ApiEnvelope<{ conversations: Conversation[] }>>(
      '/ai/conversations'
    );
    return res.data.data.conversations;
  },

  async getConversation(id: string): Promise<Conversation> {
    const res = await apiClient.get<ApiEnvelope<{ conversation: Conversation }>>(
      `/ai/conversations/${id}`
    );
    return res.data.data.conversation;
  },

  async renameConversation(id: string, title: string): Promise<Conversation> {
    const res = await apiClient.patch<ApiEnvelope<{ conversation: Conversation }>>(
      `/ai/conversations/${id}`,
      { title }
    );
    return res.data.data.conversation;
  },

  async deleteConversation(id: string): Promise<void> {
    await apiClient.delete(`/ai/conversations/${id}`);
  },

  async chat(payload: {
    conversationId?: string;
    message: string;
    documentIds?: string[];
    answerMode?: 'standard' | 'marks' | 'topic_summary';
    marks?: number;
  }): Promise<{ conversation: Conversation; reply: ChatMessage }> {
    const res = await apiClient.post<
      ApiEnvelope<{ conversation: Conversation; reply: ChatMessage }>
    >('/ai/chat', payload, { timeout: 120000 });
    return res.data.data;
  },

  async summarize(
    documentId: string,
    mode: SummaryMode = 'detailed',
    options?: {
      format?: SummaryFormat;
      detailLevel?: SummaryDetailLevel;
      enhancementMode?: SummaryEnhancementMode;
      includeSections?: string[];
      outputLanguage?: string;
    }
  ): Promise<{
    mode: SummaryMode;
    summary: string;
    keyTakeaways: string[];
    topics?: string[];
    coverageReport?: CoverageReportItem[];
    savedSummary: SavedDocumentSummary;
  }> {
    const res = await apiClient.post<
      ApiEnvelope<{
        mode: SummaryMode;
        summary: string;
        keyTakeaways: string[];
        topics?: string[];
        coverageReport?: CoverageReportItem[];
        savedSummary: SavedDocumentSummary;
      }>
    >('/ai/summarize', { documentId, mode, ...(options ?? {}) }, { timeout: 300000 });
    return res.data.data;
  },

  async exportPdf(payload: {
    title: string;
    subtitle?: string;
    content: string;
  }): Promise<void> {
    const res = await apiClient.post('/ai/export-pdf', payload, {
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${payload.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async extractAllConcepts(): Promise<{
    documentsProcessed: number;
    nodesAdded: number;
    edgesAdded: number;
  }> {
    const res = await apiClient.post<
      ApiEnvelope<{ documentsProcessed: number; nodesAdded: number; edgesAdded: number }>
    >('/ai/extract-all-concepts', {}, { timeout: 180000 });
    return res.data.data;
  },

  async explain(payload: {
    concept: string;
    documentIds?: string[];
    level?: 'beginner' | 'intermediate' | 'advanced';
  }): Promise<{ explanation: string; analogies: string[]; relatedTopics: string[] }> {
    const res = await apiClient.post<
      ApiEnvelope<{ explanation: string; analogies: string[]; relatedTopics: string[] }>
    >('/ai/explain', payload);
    return res.data.data;
  },

  async generateQuiz(payload: {
    title?: string;
    topic?: string;
    difficulty: DifficultyLevel;
    questionCount: number;
    documentIds: string[];
    noteIds: string[];
  }): Promise<Quiz> {
    const res = await apiClient.post<ApiEnvelope<{ quiz: Quiz }>>('/ai/quiz', payload, {
      timeout: 180000,
    });
    return res.data.data.quiz;
  },

  async generateFlashcards(payload: {
    topic?: string;
    count: number;
    difficulty?: DifficultyLevel;
    coverageMode?: 'key_concepts' | 'comprehensive';
    documentIds: string[];
    noteIds: string[];
  }): Promise<Flashcard[]> {
    const res = await apiClient.post<ApiEnvelope<{ flashcards: Flashcard[] }>>(
      '/ai/flashcards',
      payload,
      { timeout: 180000 }
    );
    return res.data.data.flashcards;
  },

  async generateLastMinuteNotes(payload: {
    topic?: string;
    query?: string;
    documentIds: string[];
    noteIds: string[];
  }): Promise<Note> {
    const res = await apiClient.post<ApiEnvelope<{ note: Note }>>(
      '/ai/last-minute-notes',
      payload,
      { timeout: 120000 }
    );
    return res.data.data.note;
  },

  async generateRevisionPlan(payload: {
    goal: string;
    topic?: string;
    days: number;
    documentIds: string[];
    noteIds: string[];
  }): Promise<{ planTitle: string; tasks: RevisionTask[] }> {
    const res = await apiClient.post<ApiEnvelope<{ planTitle: string; tasks: RevisionTask[] }>>(
      '/ai/revision-plan',
      payload,
      { timeout: 120000 }
    );
    return res.data.data;
  },

  async compareDocuments(payload: {
    documentIdA: string;
    documentIdB: string;
    focusQuestion?: string;
  }): Promise<{
    comparisonMarkdown: string;
    similarities: string[];
    differences: string[];
  }> {
    const res = await apiClient.post<
      ApiEnvelope<{
        comparisonMarkdown: string;
        similarities: string[];
        differences: string[];
      }>
    >('/ai/compare', payload);
    return res.data.data;
  },

  async extractConcepts(documentId: string): Promise<{ nodesAdded: number; edgesAdded: number }> {
    const res = await apiClient.post<ApiEnvelope<{ nodesAdded: number; edgesAdded: number }>>(
      '/ai/extract-concepts',
      { documentId }
    );
    return res.data.data;
  },
};

export const searchApi = {
  async semantic(q: string): Promise<{
    results: SemanticSearchResult[];
    history: Array<{ id: string; query: string; resultCount: number; createdAt: string }>;
  }> {
    const res = await apiClient.get<
      ApiEnvelope<{
        results: SemanticSearchResult[];
        history: Array<{ id: string; query: string; resultCount: number; createdAt: string }>;
      }>
    >('/search/semantic', { params: { q } });
    return res.data.data;
  },
};

export const notesApi = {
  async list(params?: Record<string, string>): Promise<Note[]> {
    const res = await apiClient.get<ApiEnvelope<{ notes: Note[] }>>('/notes', { params });
    return res.data.data.notes;
  },

  async create(payload: {
    title: string;
    content: string;
    tags: string[];
    isPinned: boolean;
    linkedDocumentIds: string[];
  }): Promise<Note> {
    const res = await apiClient.post<ApiEnvelope<{ note: Note }>>('/notes', payload);
    return res.data.data.note;
  },

  async update(
    id: string,
    patch: Partial<Pick<Note, 'title' | 'content' | 'tags' | 'isPinned' | 'linkedDocumentIds'>>
  ): Promise<Note> {
    const res = await apiClient.patch<ApiEnvelope<{ note: Note }>>(`/notes/${id}`, patch);
    return res.data.data.note;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/notes/${id}`);
  },
};

export const graphApi = {
  async get(documentId?: string): Promise<{
    nodes: ConceptNode[];
    edges: ConceptEdge[];
    documents: Array<{ id: string; title: string }>;
  }> {
    const res = await apiClient.get<
      ApiEnvelope<{
        nodes: ConceptNode[];
        edges: ConceptEdge[];
        documents: Array<{ id: string; title: string }>;
      }>
    >('/graph', { params: documentId ? { documentId } : undefined });
    return res.data.data;
  },
};

export const quizzesApi = {
  async list(): Promise<{ quizzes: Quiz[]; attempts: QuizAttempt[] }> {
    const res = await apiClient.get<ApiEnvelope<{ quizzes: Quiz[]; attempts: QuizAttempt[] }>>(
      '/quizzes'
    );
    return res.data.data;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/quizzes/${id}`);
  },

  async submitAttempt(
    quizId: string,
    answers: Array<{ questionId: string; selectedAnswer: string }>
  ): Promise<QuizAttempt> {
    const res = await apiClient.post<ApiEnvelope<{ attempt: QuizAttempt }>>(
      `/quizzes/${quizId}/attempts`,
      { answers }
    );
    return res.data.data.attempt;
  },
};

export const flashcardsApi = {
  async list(): Promise<{ flashcards: Flashcard[]; reviews: FlashcardReview[] }> {
    const res = await apiClient.get<
      ApiEnvelope<{ flashcards: Flashcard[]; reviews: FlashcardReview[] }>
    >('/flashcards');
    return res.data.data;
  },

  async create(payload: {
    front: string;
    back: string;
    topic: string;
    documentId?: string;
    noteId?: string;
  }): Promise<Flashcard> {
    const res = await apiClient.post<ApiEnvelope<{ flashcard: Flashcard }>>('/flashcards', payload);
    return res.data.data.flashcard;
  },

  async update(
    id: string,
    patch: Partial<Pick<Flashcard, 'front' | 'back' | 'topic'>>
  ): Promise<Flashcard> {
    const res = await apiClient.patch<ApiEnvelope<{ flashcard: Flashcard }>>(
      `/flashcards/${id}`,
      patch
    );
    return res.data.data.flashcard;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/flashcards/${id}`);
  },

  async review(id: string, rating: 'easy' | 'difficult'): Promise<Flashcard> {
    const res = await apiClient.post<ApiEnvelope<{ flashcard: Flashcard }>>(
      `/flashcards/${id}/review`,
      { rating }
    );
    return res.data.data.flashcard;
  },
};

export const revisionApi = {
  async list(): Promise<{
    tasks: RevisionTask[];
    buckets: {
      overdue: RevisionTask[];
      today: RevisionTask[];
      upcoming: RevisionTask[];
      completed: RevisionTask[];
    };
  }> {
    const res = await apiClient.get<
      ApiEnvelope<{
        tasks: RevisionTask[];
        buckets: {
          overdue: RevisionTask[];
          today: RevisionTask[];
          upcoming: RevisionTask[];
          completed: RevisionTask[];
        };
      }>
    >('/revision');
    return res.data.data;
  },

  async create(payload: {
    title: string;
    topic: string;
    description?: string;
    dueDate: string;
    priority?: 'low' | 'medium' | 'high';
    difficulty?: DifficultyLevel;
    documentId?: string;
  }): Promise<RevisionTask> {
    const res = await apiClient.post<ApiEnvelope<{ task: RevisionTask }>>('/revision', payload);
    return res.data.data.task;
  },

  async update(
    id: string,
    patch: Partial<{
      title: string;
      topic: string;
      description: string;
      dueDate: string;
      priority: 'low' | 'medium' | 'high';
      difficulty: DifficultyLevel;
      status: 'pending' | 'completed';
      quality: number;
    }>
  ): Promise<RevisionTask> {
    const res = await apiClient.patch<ApiEnvelope<{ task: RevisionTask }>>(
      `/revision/${id}`,
      patch
    );
    return res.data.data.task;
  },

  async delete(id: string): Promise<void> {
    await apiClient.delete(`/revision/${id}`);
  },
};

export const analyticsApi = {
  async overview(): Promise<AnalyticsOverview> {
    const tz =
      typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : undefined;
    const res = await apiClient.get<ApiEnvelope<AnalyticsOverview>>('/analytics/overview', {
      params: tz ? { tz } : undefined,
    });
    return res.data.data;
  },
};

export const settingsApi = {
  async get(): Promise<UserSettings> {
    const res = await apiClient.get<ApiEnvelope<{ settings: UserSettings }>>('/settings');
    return res.data.data.settings;
  },

  async update(patch: Partial<UserSettings>): Promise<UserSettings> {
    const res = await apiClient.patch<ApiEnvelope<{ settings: UserSettings }>>('/settings', patch);
    return res.data.data.settings;
  },
};

export const usageApi = {
  async get(): Promise<UsageSummary> {
    const res = await apiClient.get<ApiEnvelope<UsageSummary>>('/usage');
    return res.data.data;
  },
};

export interface HighlightItem {
  id: string;
  userId: string;
  documentId: string;
  documentTitle: string;
  pageNumber?: number;
  selectedText: string;
  color: 'yellow' | 'green' | 'blue' | 'pink';
  annotation: string;
  createdAt: string;
  updatedAt: string;
}

export interface RoadmapTaskItem {
  id: string;
  dayNumber: number;
  weekNumber: number;
  title: string;
  topic: string;
  description: string;
  prerequisites: string[];
  exercise: string;
  estimatedMinutes: number;
  status: 'pending' | 'completed' | 'skipped';
  dueDate: string;
  completedAt?: string;
}

export interface RoadmapItem {
  id: string;
  title: string;
  goal: string;
  subject: string;
  currentLevel: string;
  targetLevel: string;
  days: number;
  dailyHours: number;
  targetDate: string;
  language: string;
  source?: 'ai' | 'manual';
  status: 'active' | 'paused' | 'completed';
  tasks: RoadmapTaskItem[];
  createdAt: string;
  updatedAt: string;
}

export interface FocusSessionItem {
  id: string;
  topic: string;
  documentId?: string;
  noteId?: string;
  mode: 'pomodoro' | 'custom';
  plannedMinutes: number;
  focusedSeconds: number;
  summary: string;
  completedAt: string;
}

export interface MasteryTopicItem {
  topic: string;
  masteryScore: number | null;
  status: 'strong' | 'developing' | 'needs_improvement' | 'not_assessed';
  lastAssessedAt: string | null;
  assessmentCount: number;
  quizAccuracy: number | null;
  difficultFlashcards: number;
  completedRevisions: number;
  relatedDocuments: Array<{ id: string; title: string }>;
  recommendedAction: string;
}

export const featuresApi = {
  async timeline(params?: { range?: string; type?: string }) {
    const res = await apiClient.get<
      ApiEnvelope<{
        events: Array<{
          id: string;
          type: string;
          title: string;
          metadata?: Record<string, unknown>;
          createdAt: string;
        }>;
      }>
    >('/features/timeline', { params });
    return res.data.data.events;
  },

  async listHighlights(params?: { documentId?: string; color?: string; search?: string }) {
    const res = await apiClient.get<ApiEnvelope<{ highlights: HighlightItem[] }>>(
      '/features/highlights',
      { params }
    );
    return res.data.data.highlights;
  },

  async createHighlight(payload: {
    documentId: string;
    pageNumber?: number;
    selectedText: string;
    color: 'yellow' | 'green' | 'blue' | 'pink';
    annotation?: string;
  }) {
    const res = await apiClient.post<ApiEnvelope<{ highlight: HighlightItem }>>(
      '/features/highlights',
      payload
    );
    return res.data.data.highlight;
  },

  async updateHighlight(
    id: string,
    patch: Partial<{ color: 'yellow' | 'green' | 'blue' | 'pink'; annotation: string }>
  ) {
    const res = await apiClient.patch<ApiEnvelope<{ highlight: HighlightItem }>>(
      `/features/highlights/${id}`,
      patch
    );
    return res.data.data.highlight;
  },

  async deleteHighlight(id: string) {
    await apiClient.delete(`/features/highlights/${id}`);
  },

  async listRoadmaps() {
    const res = await apiClient.get<ApiEnvelope<{ roadmaps: RoadmapItem[] }>>(
      '/features/roadmaps'
    );
    return res.data.data.roadmaps;
  },

  async generateRoadmap(payload: {
    goal: string;
    subject: string;
    currentLevel: 'beginner' | 'intermediate' | 'advanced';
    targetLevel: 'intermediate' | 'advanced' | 'expert';
    days: number;
    dailyHours: number;
    targetDate?: string;
    language?: string;
  }) {
    const res = await apiClient.post<ApiEnvelope<{ roadmap: RoadmapItem }>>(
      '/features/roadmaps/generate',
      payload,
      { timeout: 120000 }
    );
    return res.data.data.roadmap;
  },

  async createManualRoadmap(payload: {
    title: string;
    description?: string;
    subject: string;
    targetDate?: string;
    tasks: Array<{
      title: string;
      topic?: string;
      description?: string;
      dayNumber?: number;
      estimatedMinutes?: number;
    }>;
  }) {
    const res = await apiClient.post<ApiEnvelope<{ roadmap: RoadmapItem }>>(
      '/features/roadmaps/manual',
      payload
    );
    return res.data.data.roadmap;
  },

  async updateRoadmap(
    id: string,
    patch: {
      status?: 'active' | 'paused' | 'completed';
      taskId?: string;
      taskStatus?: 'pending' | 'completed' | 'skipped';
      addTask?: {
        title: string;
        topic?: string;
        description?: string;
        dayNumber?: number;
        estimatedMinutes?: number;
      };
      deleteTaskId?: string;
    }
  ) {
    const res = await apiClient.patch<ApiEnvelope<{ roadmap: RoadmapItem }>>(
      `/features/roadmaps/${id}`,
      patch
    );
    return res.data.data.roadmap;
  },

  async deleteRoadmap(id: string) {
    await apiClient.delete(`/features/roadmaps/${id}`);
  },

  async listFocusSessions() {
    const res = await apiClient.get<
      ApiEnvelope<{
        sessions: FocusSessionItem[];
        stats: {
          totalFocusedMinutes: number;
          completedSessions: number;
          averageSessionMinutes: number;
          todayMinutes: number;
          weeklyMinutes: number;
          topTopics: Array<{ topic: string; minutes: number }>;
        };
      }>
    >('/features/focus-sessions');
    return res.data.data;
  },

  async createFocusSession(payload: {
    topic: string;
    documentId?: string;
    noteId?: string;
    mode: 'pomodoro' | 'custom';
    plannedMinutes: number;
    focusedSeconds: number;
    summary?: string;
  }) {
    const res = await apiClient.post<ApiEnvelope<{ session: FocusSessionItem }>>(
      '/features/focus-sessions',
      payload
    );
    return res.data.data.session;
  },

  async getMasteryMap() {
    const res = await apiClient.get<ApiEnvelope<{ topics: MasteryTopicItem[] }>>(
      '/features/mastery-map'
    );
    return res.data.data.topics;
  },
};
