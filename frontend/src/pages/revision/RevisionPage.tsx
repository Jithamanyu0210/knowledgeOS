import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarClock, CheckCircle2, Clock, Edit3, Plus, Sparkles, Trash2 } from 'lucide-react';
import { aiApi, documentsApi, revisionApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DifficultyLevel, RevisionTask } from '../../types/api';
import { formatDate } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
} from '../../components/ui/Primitives';

export function RevisionPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Manual create / edit modal
  const [createOpen, setCreateOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<RevisionTask | null>(null);
  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [priority, setPriority] = useState<'low' | 'medium' | 'high'>('medium');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [documentId, setDocumentId] = useState('');

  // AI Plan modal
  const [aiPlanOpen, setAiPlanOpen] = useState(false);
  const [aiGoal, setAiGoal] = useState('');
  const [aiTopic, setAiTopic] = useState('');
  const [aiDays, setAiDays] = useState(5);
  const [aiDocId, setAiDocId] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['revisions'],
    queryFn: revisionApi.list,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const completedDocs = documents.filter((d) => d.status === 'Completed');

  const createMutation = useMutation({
    mutationFn: revisionApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      resetForm();
      setCreateOpen(false);
      toast('Revision task scheduled', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const updateTaskMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
      patch: Partial<{
        title: string;
        topic: string;
        description: string;
        dueDate: string;
        priority: 'low' | 'medium' | 'high';
        difficulty: DifficultyLevel;
      }>;
    }) => revisionApi.update(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setEditingTask(null);
      resetForm();
      toast('Revision task updated', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const completeMutation = useMutation({
    mutationFn: ({ id, quality }: { id: string; quality: number }) =>
      revisionApi.update(id, { status: 'completed', quality }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast('Revision completed & next SM-2 session scheduled!', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const aiPlanMutation = useMutation({
    mutationFn: () =>
      aiApi.generateRevisionPlan({
        goal: aiGoal.trim(),
        topic: aiTopic.trim() || undefined,
        days: aiDays,
        documentIds: aiDocId ? [aiDocId] : [],
        noteIds: [],
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['revisions'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setAiPlanOpen(false);
      setAiGoal('');
      setAiTopic('');
      setAiDocId('');
      toast(`Created "${res.planTitle}" with ${res.tasks.length} tasks`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => revisionApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['revisions'] });
      toast('Revision task deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const resetForm = () => {
    setTitle('');
    setTopic('');
    setDescription('');
    setDueDate(new Date().toISOString().slice(0, 10));
    setPriority('medium');
    setDifficulty('medium');
    setDocumentId('');
  };

  const openEditModal = (task: RevisionTask) => {
    setEditingTask(task);
    setTitle(task.title);
    setTopic(task.topic);
    setDescription(task.description);
    setDueDate(new Date(task.dueDate).toISOString().slice(0, 10));
    setPriority(task.priority);
    setDifficulty(task.difficulty ?? 'medium');
    setDocumentId(task.documentId ?? '');
  };

  const renderSourceBadge = (source?: 'manual' | 'ai' | 'sm2') => {
    if (source === 'ai') return <Badge variant="brand">AI Plan</Badge>;
    if (source === 'sm2') return <Badge variant="success">SM-2</Badge>;
    return <Badge variant="neutral">Manual</Badge>;
  };

  const renderTaskCard = (task: RevisionTask, isPending: boolean) => (
    <Card key={task.id} className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="font-display text-[15px] font-bold">{task.title}</span>
          <Badge variant="brand">{task.topic}</Badge>
          <Badge
            variant={
              task.priority === 'high'
                ? 'danger'
                : task.priority === 'medium'
                ? 'warning'
                : 'neutral'
            }
          >
            {task.priority}
          </Badge>
          {renderSourceBadge(task.source)}
        </div>
        {task.description && (
          <p className="text-xs text-slate-500 mt-1">{task.description}</p>
        )}
        <div className="text-[11px] text-slate-400 mt-1.5 flex items-center gap-2">
          <Clock className="h-3 w-3" />
          <span>Due {formatDate(task.dueDate)}</span>
          <span>&middot; Interval {task.intervalDays}d</span>
          <span>&middot; Rep #{task.repetitions}</span>
        </div>
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        {isPending ? (
          <>
            <Button
              size="sm"
              variant="outline"
              onClick={() => completeMutation.mutate({ id: task.id, quality: 2 })}
              title="Hard recall (reschedule sooner)"
            >
              Hard
            </Button>
            <Button
              size="sm"
              onClick={() => completeMutation.mutate({ id: task.id, quality: 5 })}
              title="Easy recall (extend SM-2 interval)"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Complete
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openEditModal(task)}
              title="Edit or reschedule"
            >
              <Edit3 className="h-3.5 w-3.5" />
            </Button>
          </>
        ) : (
          <Badge variant="success">Completed</Badge>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="text-rose-600"
          onClick={() => deleteMutation.mutate(task.id)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </Card>
  );

  const buckets = data?.buckets;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Revision"
        description="Combine manual tasks, AI-generated study plans, and SM-2 spaced repetition."
        stats={[
          { label: 'Due Today', value: buckets?.today.length ?? 0, highlight: true },
          { label: 'Overdue', value: buckets?.overdue.length ?? 0 },
          { label: 'Done', value: buckets?.completed.length ?? 0 },
        ]}
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-[#ffd84d]/70"
              onClick={() => {
                setAiDays(1);
                setAiGoal((g) => g || 'Create a focused daily revision plan for today');
                setAiPlanOpen(true);
              }}
            >
              <Sparkles className="h-4 w-4" />
              Daily Plan
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-[#ffd84d]/70"
              onClick={() => {
                setAiDays(7);
                setAiGoal((g) => g || 'Create a 7-day weekly revision plan');
                setAiPlanOpen(true);
              }}
            >
              <Sparkles className="h-4 w-4" />
              Weekly Plan
            </Button>
            <Button
              variant="highlight"
              size="sm"
              onClick={() => {
                resetForm();
                setCreateOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              Schedule Revision
            </Button>
          </>
        }
      />

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : !buckets || data.tasks.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="No revision tasks scheduled"
          description="Schedule a task manually, generate an AI revision plan, or complete a quiz to auto-schedule weak topics."
          action={
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setAiPlanOpen(true)}>
                <Sparkles className="h-4 w-4" />
                AI Revision Plan
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  resetForm();
                  setCreateOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-6">
          {buckets.overdue.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 ring-4 ring-rose-500/20" />
                <h2 className="font-display text-base font-bold text-rose-600 dark:text-rose-400">
                  Overdue ({buckets.overdue.length})
                </h2>
              </div>
              <div className="space-y-2.5">
                {buckets.overdue.map((t) => renderTaskCard(t, true))}
              </div>
            </section>
          )}

          <section className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#315fe8] ring-4 ring-[#ffd84d]/40" />
              <h2 className="font-display text-base font-bold">
                Today&apos;s Revision ({buckets.today.length})
              </h2>
            </div>
            {buckets.today.length === 0 ? (
              <p className="text-xs text-[var(--kos-muted)]">All caught up for today!</p>
            ) : (
              <div className="space-y-2.5">
                {buckets.today.map((t) => renderTaskCard(t, true))}
              </div>
            )}
          </section>

          <section className="space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ffd84d]" />
              <h2 className="font-display text-base font-bold">
                Upcoming ({buckets.upcoming.length})
              </h2>
            </div>
            {buckets.upcoming.length === 0 ? (
              <p className="text-xs text-[var(--kos-muted)]">No upcoming tasks scheduled yet.</p>
            ) : (
              <div className="space-y-2.5">
                {buckets.upcoming.map((t) => renderTaskCard(t, true))}
              </div>
            )}
          </section>

          {buckets.completed.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                <h2 className="font-display text-base font-bold text-[var(--kos-muted)]">
                  Review History ({buckets.completed.length})
                </h2>
              </div>
              <div className="space-y-2.5">
                {buckets.completed.slice(0, 10).map((t) => renderTaskCard(t, false))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Manual Create / Edit Modal */}
      <Modal
        open={createOpen || Boolean(editingTask)}
        onClose={() => {
          setCreateOpen(false);
          setEditingTask(null);
        }}
        title={editingTask ? 'Edit / Reschedule Task' : 'Schedule Revision Task'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editingTask) {
              updateTaskMutation.mutate({
                id: editingTask.id,
                patch: {
                  title,
                  topic,
                  description,
                  dueDate: new Date(dueDate).toISOString(),
                  priority,
                  difficulty,
                },
              });
            } else {
              createMutation.mutate({
                title,
                topic,
                description,
                dueDate,
                priority,
                difficulty,
                documentId: documentId || undefined,
              });
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Title</label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Review Transformer Attention Mechanism"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Topic</label>
              <Input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
                placeholder="Deep Learning"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date</label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'low' | 'medium' | 'high')}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>
          {!editingTask && (
            <div>
              <label className="block text-xs font-medium mb-1">Related Document (optional)</label>
              <select
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="">None</option>
                {completedDocs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-xs font-medium mb-1">Notes / Focus</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setCreateOpen(false);
                setEditingTask(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createMutation.isPending || updateTaskMutation.isPending}
            >
              {editingTask ? 'Save Changes' : 'Schedule Task'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* AI Revision Plan Modal */}
      <Modal
        open={aiPlanOpen}
        onClose={() => setAiPlanOpen(false)}
        title="Generate AI Revision Plan"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            aiPlanMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Learning / Exam Goal</label>
            <Input
              value={aiGoal}
              onChange={(e) => setAiGoal(e.target.value)}
              required
              placeholder="e.g. Prepare me for a DBMS examination in 5 days"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Topic Focus (optional)</label>
              <Input
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="e.g. SQL & Normalization"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Study Days (1–30)</label>
              <Input
                type="number"
                min={1}
                max={30}
                value={aiDays}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) {
                    setAiDays(Math.max(1, Math.min(30, val)));
                  }
                }}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Source Document (optional)</label>
            <select
              value={aiDocId}
              onChange={(e) => setAiDocId(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">None (use goal/topic)</option>
              {completedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAiPlanOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!aiGoal.trim()}
              isLoading={aiPlanMutation.isPending}
            >
              <Sparkles className="h-4 w-4" />
              Generate Plan
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
