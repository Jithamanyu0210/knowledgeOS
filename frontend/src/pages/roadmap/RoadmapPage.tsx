import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Compass, Pause, Play, Plus, SkipForward, Sparkles, Trash2 } from 'lucide-react';
import { featuresApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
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

export function RoadmapPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [createOpen, setCreateOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualDesc, setManualDesc] = useState('');
  const [manualSubject, setManualSubject] = useState('');
  const [manualTargetDate, setManualTargetDate] = useState('');
  const [manualTasksInput, setManualTasksInput] = useState('');
  const [addTaskRoadmapId, setAddTaskRoadmapId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskMinutes, setNewTaskMinutes] = useState(30);
  const [goal, setGoal] = useState('');
  const [subject, setSubject] = useState('');
  const [currentLevel, setCurrentLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('beginner');
  const [targetLevel, setTargetLevel] = useState<'intermediate' | 'advanced' | 'expert'>('advanced');
  const [days, setDays] = useState(14);
  const [dailyHours, setDailyHours] = useState(1.5);
  const [language, setLanguage] = useState('English');

  const { data: roadmaps = [], isLoading } = useQuery({
    queryKey: ['roadmaps'],
    queryFn: featuresApi.listRoadmaps,
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      featuresApi.generateRoadmap({
        goal,
        subject,
        currentLevel,
        targetLevel,
        days,
        dailyHours,
        language,
      }),
    onSuccess: (rm) => {
      queryClient.invalidateQueries({ queryKey: ['roadmaps'] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      setCreateOpen(false);
      setGoal('');
      setSubject('');
      toast(`Created "${rm.title}"`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const createManualMutation = useMutation({
    mutationFn: () => {
      const parsedTasks = manualTasksInput
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((title, idx) => ({ title, dayNumber: idx + 1, estimatedMinutes: 30 }));
      return featuresApi.createManualRoadmap({
        title: manualTitle.trim(),
        description: manualDesc.trim() || undefined,
        subject: manualSubject.trim(),
        targetDate: manualTargetDate || undefined,
        tasks: parsedTasks,
      });
    },
    onSuccess: (rm) => {
      queryClient.invalidateQueries({ queryKey: ['roadmaps'] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      setManualOpen(false);
      setManualTitle('');
      setManualDesc('');
      setManualSubject('');
      setManualTargetDate('');
      setManualTasksInput('');
      toast(`Created manual roadmap "${rm.title}"`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({
      id,
      patch,
    }: {
      id: string;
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
      };
    }) => featuresApi.updateRoadmap(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roadmaps'] });
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => featuresApi.deleteRoadmap(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['roadmaps'] });
      toast('Roadmap deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Study Roadmap"
        description="Follow structured manual or AI-generated milestones toward your learning goals."
        stats={[
          { label: 'Roadmaps', value: roadmaps.length, highlight: true },
          {
            label: 'Active',
            value: roadmaps.filter((r) => r.status === 'active').length,
          },
        ]}
        actions={
          <>
            <Button
              size="md"
              variant="outline"
              className="bg-white/10 border-white/25 text-white hover:bg-white/20"
              onClick={() => setManualOpen(true)}
            >
              <Plus className="h-4 w-4" />
              Manual Roadmap
            </Button>
            <Button size="md" variant="highlight" onClick={() => setCreateOpen(true)}>
              <Sparkles className="h-4 w-4" />
              AI Roadmap
            </Button>
          </>
        }
      />

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : roadmaps.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-6 w-6" />}
          title="No study roadmaps yet"
          description="Set a learning goal, target timeline, and daily study time to generate an AI-powered roadmap."
          action={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <Sparkles className="h-4 w-4" /> Create Roadmap
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {roadmaps.map((rm) => {
            const total = rm.tasks.length;
            const completed = rm.tasks.filter((t) => t.status === 'completed').length;
            const skipped = rm.tasks.filter((t) => t.status === 'skipped').length;
            const pct = total > 0 ? Math.round(((completed + skipped) / total) * 100) : 0;

            return (
              <Card key={rm.id} className="p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="h-10 w-10 rounded-xl bg-[#10182b] text-[#ffd84d] flex items-center justify-center shrink-0 ring-2 ring-[#315fe8]/30">
                      <Compass className="h-5 w-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-display text-lg font-bold">{rm.title}</h2>
                        <Badge variant={rm.source === 'manual' ? 'neutral' : 'yellow'}>
                          {rm.source === 'manual' ? 'Manual Roadmap' : 'AI-Generated'}
                        </Badge>
                        <Badge
                          variant={
                            rm.status === 'completed'
                              ? 'success'
                              : rm.status === 'paused'
                              ? 'warning'
                              : 'brand'
                          }
                        >
                          {rm.status}
                        </Badge>
                      </div>
                      <p className="font-mono text-[11px] text-[var(--kos-muted)] mt-1">
                        {rm.subject} · {rm.currentLevel} → {rm.targetLevel} · {rm.days}d ({rm.dailyHours}h/day) · Target {formatDate(rm.targetDate)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        updateMutation.mutate({
                          id: rm.id,
                          patch: { status: rm.status === 'paused' ? 'active' : 'paused' },
                        })
                      }
                    >
                      {rm.status === 'paused' ? (
                        <>
                          <Play className="h-3.5 w-3.5" /> Resume
                        </>
                      ) : (
                        <>
                          <Pause className="h-3.5 w-3.5" /> Pause
                        </>
                      )}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={() => {
                        if (window.confirm(`Delete roadmap "${rm.title}"?`)) {
                          deleteMutation.mutate(rm.id);
                        }
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div>
                  <div className="flex justify-between font-mono text-[11px] text-[var(--kos-muted)] mb-1.5">
                    <span>
                      {completed} completed · {total - completed - skipped} pending · {skipped}{' '}
                      skipped
                    </span>
                    <span className="font-bold text-[#315fe8] dark:text-[#ffd84d]">{pct}%</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-[#dce2f0] dark:bg-[#222838] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#315fe8] to-[#ffd84d] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                  {rm.tasks.map((task) => (
                    <div
                      key={task.id}
                      className={`p-3 rounded-xl border text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        task.status === 'completed'
                          ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <Badge>Day {task.dayNumber}</Badge>
                          <span
                            className={`font-semibold ${
                              task.status === 'completed' ? 'line-through opacity-75' : ''
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="text-slate-400">~{task.estimatedMinutes}m</span>
                        </div>
                        <p className="text-slate-600 dark:text-slate-400 mt-1">
                          {task.description}
                        </p>
                        {task.exercise && (
                          <p className="text-brand-600 dark:text-brand-400 mt-1">
                            Practice: {task.exercise}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        {task.status !== 'completed' ? (
                          <Button
                            size="sm"
                            onClick={() =>
                              updateMutation.mutate({
                                id: rm.id,
                                patch: { taskId: task.id, taskStatus: 'completed' },
                              })
                            }
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Done
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              updateMutation.mutate({
                                id: rm.id,
                                patch: { taskId: task.id, taskStatus: 'pending' },
                              })
                            }
                          >
                            Reopen
                          </Button>
                        )}
                        {task.status === 'pending' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() =>
                              updateMutation.mutate({
                                id: rm.id,
                                patch: { taskId: task.id, taskStatus: 'skipped' },
                              })
                            }
                            title="Skip task"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-rose-500"
                          onClick={() =>
                            updateMutation.mutate({
                              id: rm.id,
                              patch: { deleteTaskId: task.id },
                            })
                          }
                          title="Delete task"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {addTaskRoadmapId === rm.id ? (
                  <form
                    className="flex flex-wrap gap-2 pt-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newTaskTitle.trim()) return;
                      updateMutation.mutate({
                        id: rm.id,
                        patch: {
                          addTask: {
                            title: newTaskTitle.trim(),
                            estimatedMinutes: newTaskMinutes,
                          },
                        },
                      });
                      setNewTaskTitle('');
                      setAddTaskRoadmapId(null);
                    }}
                  >
                    <Input
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="New task title..."
                      className="flex-1 min-w-[180px] h-8 text-xs"
                      required
                    />
                    <Input
                      type="number"
                      min={5}
                      max={480}
                      value={newTaskMinutes}
                      onChange={(e) => setNewTaskMinutes(Number(e.target.value) || 30)}
                      className="w-20 h-8 text-xs"
                    />
                    <Button type="submit" size="sm">Add</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setAddTaskRoadmapId(null)}>
                      Cancel
                    </Button>
                  </form>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setAddTaskRoadmapId(rm.id)}
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Task
                  </Button>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Manual Roadmap Modal (zero Gemini calls) */}
      <Modal open={manualOpen} onClose={() => setManualOpen(false)} title="Create Manual Roadmap">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createManualMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Roadmap Title</label>
            <Input
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              required
              placeholder="e.g. Semester Exam Prep Plan"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Subject / Goal</label>
              <Input
                value={manualSubject}
                onChange={(e) => setManualSubject(e.target.value)}
                required
                placeholder="e.g. DBMS"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Target Date (optional)</label>
              <Input
                type="date"
                value={manualTargetDate}
                onChange={(e) => setManualTargetDate(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Description (optional)</label>
            <Input
              value={manualDesc}
              onChange={(e) => setManualDesc(e.target.value)}
              placeholder="Short description of your plan..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tasks (one per line, optional)</label>
            <textarea
              value={manualTasksInput}
              onChange={(e) => setManualTasksInput(e.target.value)}
              rows={5}
              placeholder={'Read ER diagrams\nPractice normalization (1NF-BCNF)\nSolve SQL joins'}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setManualOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createManualMutation.isPending}>
              Create Manual Roadmap
            </Button>
          </div>
        </form>
      </Modal>

      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Create AI Study Roadmap">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            generateMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Learning Goal</label>
            <Input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              required
              placeholder="e.g. Prepare for Java placements"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Subject / Topic</label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                placeholder="e.g. Core Java & DSA"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Language</label>
              <Input
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                placeholder="English"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Current Level</label>
              <select
                value={currentLevel}
                onChange={(e) =>
                  setCurrentLevel(e.target.value as 'beginner' | 'intermediate' | 'advanced')
                }
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Target Level</label>
              <select
                value={targetLevel}
                onChange={(e) =>
                  setTargetLevel(e.target.value as 'intermediate' | 'advanced' | 'expert')
                }
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
                <option value="expert">Expert</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Duration (days)</label>
              <Input
                type="number"
                min={1}
                max={90}
                value={days}
                onChange={(e) => setDays(Math.max(1, Math.min(90, Number(e.target.value) || 1)))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Daily Study Hours</label>
              <Input
                type="number"
                step={0.5}
                min={0.5}
                max={12}
                value={dailyHours}
                onChange={(e) => setDailyHours(Math.max(0.5, Math.min(12, Number(e.target.value) || 1)))}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={generateMutation.isPending}>
              <Sparkles className="h-4 w-4" />
              Generate Roadmap
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
