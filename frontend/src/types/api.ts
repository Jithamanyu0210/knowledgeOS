export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user';
  createdAt: string;
  updatedAt: string;
}

export type DocumentStatus = 'Uploaded' | 'Processing' | 'Completed' | 'Failed';

export type SummaryMode =
  | 'quick'
  | 'detailed'
  | 'exam_prep'
  | 'chapter_wise'
  | 'complete_notes'
  | 'custom';

export type SummaryFormat =
  | 'detailed_notes'
  | 'paragraphs'
  | 'bullets'
  | 'definitions_only'
  | 'qa'
  | 'exam_prep'
  | 'quick_revision'
  | 'custom';

export type SummaryDetailLevel = 'short' | 'medium' | 'detailed' | 'very_detailed';
export type SummaryEnhancementMode = 'source_only' | 'ai_enhanced';

export interface CoverageReportItem {
  sectionTitle: string;
  pageRange: string;
  extracted: boolean;
  generated: boolean;
  includedInDownload: boolean;
  topics: string[];
}

export interface SavedDocumentSummary {
  mode: SummaryMode;
  content: string;
  keyTakeaways: string[];
  coverageReport?: CoverageReportItem[];
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  userId: string;
  title: string;
  originalName: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  contentHash?: string;
  status: DocumentStatus;
  errorMessage?: string;
  pageCount: number;
  processedPages?: number;
  wordCount: number;
  chunkCount: number;
  emptyPages?: number[];
  extractionWarning?: string;
  extractedTopics?: string[];
  lastProcessedAt?: string;
  extractedTextPreview: string;
  tags: string[];
  collection: string;
  folder: string;
  summary?: string;
  summaries?: Partial<Record<SummaryMode, SavedDocumentSummary>>;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

export interface Note {
  id: string;
  userId: string;
  title: string;
  content: string;
  tags: string[];
  isPinned: boolean;
  linkedDocumentIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Citation {
  documentId: string;
  documentTitle: string;
  pageNumber: number;
  excerpt: string;
  score: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: Citation[];
  followUpQuestions?: string[];
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  documentIds: string[];
  messages: ChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export interface ConceptNode {
  id: string;
  userId: string;
  label: string;
  description: string;
  category: string;
  documentIds: string[];
  importance: number;
  createdAt: string;
}

export interface ConceptEdge {
  id: string;
  userId: string;
  source: string;
  target: string;
  relation: string;
  documentId: string;
  createdAt: string;
}

export type QuestionType = 'mcq' | 'true_false' | 'fill_blank';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';

export interface QuizQuestion {
  id: string;
  type: QuestionType;
  topic: string;
  question: string;
  options?: string[];
  correctAnswer: string;
  explanation: string;
}

export interface Quiz {
  id: string;
  userId: string;
  title: string;
  topic: string;
  difficulty: DifficultyLevel;
  sourceDocumentIds: string[];
  sourceNoteIds: string[];
  questions: QuizQuestion[];
  createdAt: string;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  userId: string;
  quizTitle: string;
  topic: string;
  difficulty: DifficultyLevel;
  answers: Array<{
    questionId: string;
    selectedAnswer: string;
    isCorrect: boolean;
  }>;
  score: number;
  totalQuestions: number;
  percentage: number;
  topicBreakdown: Record<string, { correct: number; total: number }>;
  incorrectConcepts: string[];
  completedAt: string;
}

export interface Flashcard {
  id: string;
  userId: string;
  front: string;
  back: string;
  topic: string;
  documentId?: string;
  noteId?: string;
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: string;
  lastDifficulty?: 'easy' | 'difficult';
  reviewCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FlashcardReview {
  id: string;
  flashcardId: string;
  userId: string;
  rating: 'easy' | 'difficult';
  reviewedAt: string;
}

export interface RevisionTask {
  id: string;
  userId: string;
  title: string;
  topic: string;
  description: string;
  documentId?: string;
  dueDate: string;
  status: 'pending' | 'completed';
  priority: 'low' | 'medium' | 'high';
  difficulty?: DifficultyLevel;
  source?: 'manual' | 'ai' | 'sm2';
  intervalDays: number;
  repetitions: number;
  easeFactor: number;
  lastScore?: number;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ActivityLog {
  id: string;
  userId: string;
  type: string;
  title: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

export interface TopicMasteryItem {
  topic: string;
  masteryScore: number;
  quizAccuracy: number | null;
  questionsAnswered: number;
  incorrectCount: number;
  difficultFlashcards: number;
  status: 'strong' | 'developing' | 'weak';
}

export interface AnalyticsOverview {
  totals: {
    documents: number;
    completedDocuments: number;
    notes: number;
    concepts: number;
    quizzes: number;
    quizAttempts: number;
    averageQuizScore: number;
    flashcards: number;
    flashcardReviews: number;
    pendingRevisions: number;
    completedRevisions: number;
    conversations: number;
  };
  recentDocuments: DocumentRecord[];
  recentConversations: Conversation[];
  recentActivity: ActivityLog[];
  upcomingRevisions: RevisionTask[];
  topicMastery: TopicMasteryItem[];
  dueReassessments?: Array<{
    topic: string;
    masteryScore: number;
    daysSinceLastAssessment: number | null;
    intervalLabel: string;
    priority: 'high' | 'medium' | 'low';
    recommendedAction: 'quiz' | 'flashcards';
  }>;
  gamification?: {
    currentStreak: number;
    longestStreak: number;
    totalActiveDays: number;
    lastActivityDate: string | null;
    activeToday?: boolean;
    totalXp: number;
    level: number;
    levelTitle?: string;
    xpInCurrentLevel: number;
    xpForNextLevel: number;
    badges: Array<{
      id: string;
      name: string;
      category: string;
      description?: string;
      unlockCondition?: string;
      dateEarned?: string | null;
      progress: number;
      target: number;
      unlocked: boolean;
    }>;
    levelMilestones?: Array<{
      level: number;
      title: string;
      minXp: number;
      maxXp: number;
      reached: boolean;
    }>;
    xpBreakdown?: Array<{
      key: string;
      label: string;
      count: number;
      xpPerUnit: number;
      xp: number;
    }>;
    xpHistory?: Array<{
      id: string;
      type: string;
      title: string;
      xp: number;
      createdAt: string;
    }>;
  };
  knowledgeGaps: {
    weakTopics: TopicMasteryItem[];
    strongTopics: TopicMasteryItem[];
    frequentlyIncorrectConcepts: Array<{ topic: string; incorrectCount: number }>;
    recommendedTopics: string[];
    areasRequiringRevision: RevisionTask[];
  };
  weeklyActivity: Array<{
    date: string;
    label: string;
    activities: number;
    quizzes: number;
    reviews: number;
    revisions: number;
  }>;
  monthlyActivity: Array<{
    date: string;
    label: string;
    activities: number;
    quizzes: number;
    reviews: number;
    revisions: number;
  }>;
  quizScoreTrend: Array<{
    date: string;
    title: string;
    score: number;
  }>;
}

export interface UserSettings {
  userId: string;
  theme: 'light' | 'dark' | 'system';
  aiPreferredTone: 'concise' | 'detailed' | 'academic';
  aiMaxCitations: number;
  dailyRevisionGoal: number;
  aiResponseLanguage?: string;
  summaryOutputLanguage?: string;
  updatedAt: string;
}

export interface UsageSummary {
  aiConfigured: boolean;
  model: string;
  totals: {
    requests: number;
    promptTokens: number;
    candidatesTokens: number;
    totalTokens: number;
  };
  recent: Array<{
    id: string;
    operation: string;
    model: string;
    promptTokens: number;
    candidatesTokens: number;
    totalTokens: number;
    createdAt: string;
  }>;
}

export interface SemanticSearchResult {
  id: string;
  sourceType: 'document' | 'note';
  sourceId: string;
  title: string;
  excerpt: string;
  pageNumber?: number;
  score: number;
  tags: string[];
}
