import { z } from 'zod';
import { JsonStore } from './jsonStore.js';

export const highlightColorSchema = z.enum(['yellow', 'green', 'blue', 'pink']);

export const highlightSchema = z.object({
  id: z.string(),
  userId: z.string(),
  documentId: z.string(),
  documentTitle: z.string(),
  pageNumber: z.number().int().positive().optional(),
  selectedText: z.string(),
  color: highlightColorSchema,
  annotation: z.string(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type HighlightRecord = z.infer<typeof highlightSchema>;

export const roadmapTaskSchema = z.object({
  id: z.string(),
  dayNumber: z.number().int().positive(),
  weekNumber: z.number().int().positive(),
  title: z.string(),
  topic: z.string(),
  description: z.string(),
  prerequisites: z.array(z.string()),
  exercise: z.string(),
  estimatedMinutes: z.number().int().positive(),
  status: z.enum(['pending', 'completed', 'skipped']),
  dueDate: z.string(),
  completedAt: z.string().optional(),
});

export type RoadmapTask = z.infer<typeof roadmapTaskSchema>;

export const roadmapSchema = z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string(),
  goal: z.string(),
  subject: z.string(),
  currentLevel: z.string(),
  targetLevel: z.string(),
  days: z.number().int().positive(),
  dailyHours: z.number().positive(),
  targetDate: z.string(),
  language: z.string(),
  source: z.enum(['ai', 'manual']).optional(),
  status: z.enum(['active', 'paused', 'completed']),
  tasks: z.array(roadmapTaskSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type RoadmapRecord = z.infer<typeof roadmapSchema>;

export const focusSessionSchema = z.object({
  id: z.string(),
  userId: z.string(),
  topic: z.string(),
  documentId: z.string().optional(),
  noteId: z.string().optional(),
  mode: z.enum(['pomodoro', 'custom']),
  plannedMinutes: z.number().int().positive(),
  focusedSeconds: z.number().int().nonnegative(),
  summary: z.string(),
  completedAt: z.string(),
  createdAt: z.string(),
});

export type FocusSessionRecord = z.infer<typeof focusSessionSchema>;

export const highlightsStore = new JsonStore<HighlightRecord>('highlights.json', highlightSchema);
export const roadmapsStore = new JsonStore<RoadmapRecord>('roadmaps.json', roadmapSchema);
export const focusSessionsStore = new JsonStore<FocusSessionRecord>(
  'focus-sessions.json',
  focusSessionSchema
);
