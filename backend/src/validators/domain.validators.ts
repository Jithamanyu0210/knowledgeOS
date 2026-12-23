import { z } from 'zod';

export const updateDocumentSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).optional(),
  collection: z.string().trim().min(1).max(60).optional(),
  folder: z.string().trim().min(1).max(60).optional(),
});

export const noteCreateSchema = z.object({
  title: z.string().trim().min(1, 'Note title is required').max(160),
  content: z.string().min(1, 'Note content is required').max(50000),
  tags: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
  isPinned: z.boolean().default(false),
  linkedDocumentIds: z.array(z.string().uuid()).default([]),
});

export const noteUpdateSchema = noteCreateSchema.partial();

export const aiChatSchema = z.object({
  conversationId: z.string().uuid().optional(),
  message: z.string().trim().min(1, 'Message cannot be empty').max(4000),
  documentIds: z.array(z.string().uuid()).optional(),
  answerMode: z.enum(['standard', 'marks', 'topic_summary']).default('standard'),
  marks: z.coerce.number().int().min(1).max(20).optional(),
});

export const conversationRenameSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(120),
});

export const summaryModeEnum = z.enum([
  'quick',
  'detailed',
  'exam_prep',
  'chapter_wise',
  'complete_notes',
  'custom',
]);

export const aiSummarizeSchema = z.object({
  documentId: z.string().uuid(),
  mode: summaryModeEnum.default('detailed'),
  format: z
    .enum([
      'detailed_notes',
      'paragraphs',
      'bullets',
      'definitions_only',
      'qa',
      'exam_prep',
      'quick_revision',
      'custom',
    ])
    .optional(),
  detailLevel: z.enum(['short', 'medium', 'detailed', 'very_detailed']).optional(),
  enhancementMode: z.enum(['source_only', 'ai_enhanced']).optional(),
  includeSections: z.array(z.string().trim().min(1).max(60)).max(20).optional(),
  outputLanguage: z.string().trim().min(1).max(40).optional(),
});

export const aiExtractConceptsSchema = z.object({
  documentId: z.string().uuid(),
});

export const updateDocumentSummarySchema = z.object({
  mode: summaryModeEnum,
  content: z.string().trim().min(1, 'Summary content cannot be empty').max(80000),
  keyTakeaways: z.array(z.string().trim().min(1).max(500)).max(20).optional(),
});

export const aiExportPdfSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subtitle: z.string().trim().max(200).optional(),
  content: z.string().trim().min(1).max(100000),
});

export const aiExplainSchema = z.object({
  concept: z.string().trim().min(1, 'Concept is required').max(200),
  documentIds: z.array(z.string().uuid()).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).default('intermediate'),
});

export const aiQuizSchema = z.object({
  title: z.string().trim().max(160).optional(),
  topic: z.string().trim().max(120).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  questionCount: z.coerce.number().int().min(1).max(40).default(5),
  documentIds: z.array(z.string().uuid()).default([]),
  noteIds: z.array(z.string().uuid()).default([]),
});

export const aiFlashcardsSchema = z.object({
  topic: z.string().trim().max(120).optional(),
  count: z.coerce.number().int().min(1).max(30).default(8),
  difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
  coverageMode: z.enum(['key_concepts', 'comprehensive']).default('comprehensive'),
  documentIds: z.array(z.string().uuid()).default([]),
  noteIds: z.array(z.string().uuid()).default([]),
});

export const aiLastMinuteNotesSchema = z.object({
  topic: z.string().trim().max(200).optional(),
  query: z.string().trim().max(1000).optional(),
  documentIds: z.array(z.string().uuid()).default([]),
  noteIds: z.array(z.string().uuid()).default([]),
});

export const aiRevisionPlanSchema = z.object({
  goal: z.string().trim().min(3, 'Please describe your revision goal').max(500),
  topic: z.string().trim().max(120).optional(),
  days: z.coerce.number().int().min(1).max(30).default(5),
  documentIds: z.array(z.string().uuid()).default([]),
  noteIds: z.array(z.string().uuid()).default([]),
});

export const aiCompareSchema = z.object({
  documentIdA: z.string().uuid(),
  documentIdB: z.string().uuid(),
  focusQuestion: z.string().trim().max(300).optional(),
});

export const quizAttemptSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().min(1),
        selectedAnswer: z.string(),
      })
    )
    .min(1, 'At least one answer is required'),
});

export const flashcardCreateSchema = z.object({
  front: z.string().trim().min(1, 'Front content is required').max(1000),
  back: z.string().trim().min(1, 'Back content is required').max(2000),
  topic: z.string().trim().min(1, 'Topic is required').max(100),
  documentId: z.string().uuid().optional(),
  noteId: z.string().uuid().optional(),
});

export const flashcardUpdateSchema = z.object({
  front: z.string().trim().min(1).max(1000).optional(),
  back: z.string().trim().min(1).max(2000).optional(),
  topic: z.string().trim().min(1).max(100).optional(),
});

export const flashcardReviewSchema = z.object({
  rating: z.enum(['easy', 'difficult']),
});

export const revisionCreateSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(160),
  topic: z.string().trim().min(1, 'Topic is required').max(100),
  description: z.string().trim().max(1000).default(''),
  dueDate: z.string().min(1, 'Due date is required'),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  documentId: z.string().uuid().optional(),
});

export const revisionUpdateSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  topic: z.string().trim().min(1).max(100).optional(),
  description: z.string().trim().max(1000).optional(),
  dueDate: z.string().optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  difficulty: z.enum(['easy', 'medium', 'hard']).optional(),
  status: z.enum(['pending', 'completed']).optional(),
  quality: z.coerce.number().int().min(1).max(5).optional(),
});

export const settingsUpdateSchema = z.object({
  theme: z.enum(['light', 'dark', 'system']).optional(),
  aiPreferredTone: z.enum(['concise', 'detailed', 'academic']).optional(),
  aiMaxCitations: z.coerce.number().int().min(1).max(10).optional(),
  dailyRevisionGoal: z.coerce.number().int().min(1).max(50).optional(),
  aiResponseLanguage: z.string().trim().min(1).max(40).optional(),
  summaryOutputLanguage: z.string().trim().min(1).max(40).optional(),
});
