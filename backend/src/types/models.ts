export type DocumentStatus = 'Uploaded' | 'Processing' | 'Completed' | 'Failed';

export interface User {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: 'user';
  tokenVersion: number;
  createdAt: string;
  updatedAt: string;
}

export type UserPublic = Omit<User, 'passwordHash' | 'tokenVersion'>;

export interface PasswordResetToken {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: string;
  used: boolean;
  createdAt: string;
}

export interface DocumentPage {
  pageNumber: number;
  text: string;
}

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
  storagePath: string;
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

export interface DocumentChunk {
  id: string;
  documentId: string;
  userId: string;
  chunkIndex: number;
  pageNumber: number;
  content: string;
  embedding: number[];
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

export interface QuizAnswerSubmission {
  questionId: string;
  selectedAnswer: string;
  isCorrect: boolean;
}

export interface QuizAttempt {
  id: string;
  quizId: string;
  userId: string;
  quizTitle: string;
  topic: string;
  difficulty: DifficultyLevel;
  answers: QuizAnswerSubmission[];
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
  flashcardId?: string;
  quizId?: string;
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

export type ActivityType =
  | 'document_uploaded'
  | 'document_processed'
  | 'note_created'
  | 'chat_message'
  | 'quiz_completed'
  | 'flashcard_reviewed'
  | 'revision_completed'
  | 'concepts_extracted';

export interface ActivityLog {
  id: string;
  userId: string;
  type: ActivityType;
  title: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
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

export interface UsageRecord {
  id: string;
  userId: string;
  operation: string;
  model: string;
  promptTokens: number;
  candidatesTokens: number;
  totalTokens: number;
  createdAt: string;
}

export interface SearchHistoryItem {
  id: string;
  userId: string;
  query: string;
  resultCount: number;
  createdAt: string;
}
