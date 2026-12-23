import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Pause, Play, RotateCcw, Timer } from 'lucide-react';
import { documentsApi, featuresApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { formatDate } from '../../utils/format';
import { Badge, Button, Card, Input, Modal, PageHeader } from '../../components/ui/Primitives';

const STORAGE_KEY = 'knowledgeos_focus_timer_state';

function formatClock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function FocusPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [topic, setTopic] = useState('Deep Study');
  const [documentId, setDocumentId] = useState('');
  const [mode, setMode] = useState<'pomodoro' | 'custom'>('pomodoro');
  const [plannedMinutes, setPlannedMinutes] = useState(25);
  const [remainingSeconds, setRemainingSeconds] = useState(25 * 60);
  const [focusedSeconds, setFocusedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);

  const [completeOpen, setCompleteOpen] = useState(false);
  const [summary, setSummary] = useState('');

  // Restore persisted timer state on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw);
        if (saved.topic) setTopic(saved.topic);
        if (saved.mode) setMode(saved.mode);
        if (typeof saved.plannedMinutes === 'number') setPlannedMinutes(saved.plannedMinutes);
        if (typeof saved.remainingSeconds === 'number') setRemainingSeconds(saved.remainingSeconds);
        if (typeof saved.focusedSeconds === 'number') setFocusedSeconds(saved.focusedSeconds);
        if (saved.documentId) setDocumentId(saved.documentId);
      }
    } catch {
      // ignore corrupted local storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ topic, documentId, mode, plannedMinutes, remainingSeconds, focusedSeconds })
      );
    } catch {
      // ignore storage quota errors
    }
  }, [topic, documentId, mode, plannedMinutes, remainingSeconds, focusedSeconds]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          setCompleteOpen(true);
          return 0;
        }
        return prev - 1;
      });
      setFocusedSeconds((f) => f + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRunning]);

  const { data: focusData } = useQuery({
    queryKey: ['focus-sessions'],
    queryFn: featuresApi.listFocusSessions,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      featuresApi.createFocusSession({
        topic: topic.trim() || 'Focused Study',
        documentId: documentId || undefined,
        mode,
        plannedMinutes,
        focusedSeconds: Math.max(1, focusedSeconds),
        summary: summary.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['focus-sessions'] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      setCompleteOpen(false);
      setSummary('');
      setIsRunning(false);
      setFocusedSeconds(0);
      setRemainingSeconds(plannedMinutes * 60);
      localStorage.removeItem(STORAGE_KEY);
      toast('Focus session saved!', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const handleModeChange = (nextMode: 'pomodoro' | 'custom', mins?: number) => {
    const m = mins ?? (nextMode === 'pomodoro' ? 25 : plannedMinutes);
    setIsRunning(false);
    setMode(nextMode);
    setPlannedMinutes(m);
    setRemainingSeconds(m * 60);
    setFocusedSeconds(0);
  };

  const totalSec = Math.max(1, plannedMinutes * 60);
  const progressPct = Math.min(100, Math.round(((totalSec - remainingSeconds) / totalSec) * 100));
  const stats = focusData?.stats;
  const completedDocs = documents.filter((d) => d.status === 'Completed');

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <PageHeader title="Focus Mode" />

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Card className="p-4">
          <div className="text-[11px] text-slate-500">Total Focused</div>
          <div className="text-xl font-semibold mt-0.5">{stats?.totalFocusedMinutes ?? 0}m</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-slate-500">Sessions</div>
          <div className="text-xl font-semibold mt-0.5">{stats?.completedSessions ?? 0}</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-slate-500">Today</div>
          <div className="text-xl font-semibold mt-0.5">{stats?.todayMinutes ?? 0}m</div>
        </Card>
        <Card className="p-4">
          <div className="text-[11px] text-slate-500">7-Day Focus</div>
          <div className="text-xl font-semibold mt-0.5">{stats?.weeklyMinutes ?? 0}m</div>
        </Card>
      </div>

      {/* Timer Card */}
      <Card className="p-8 text-center space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-left max-w-2xl mx-auto">
          <Input
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Study topic..."
            disabled={isRunning}
          />
          <select
            value={documentId}
            onChange={(e) => setDocumentId(e.target.value)}
            disabled={isRunning}
            className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
          >
            <option value="">Linked document (optional)</option>
            {completedDocs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant={mode === 'pomodoro' ? 'primary' : 'outline'}
              className="flex-1"
              onClick={() => handleModeChange('pomodoro', 25)}
            >
              25m
            </Button>
            <Button
              size="sm"
              variant={mode === 'custom' && plannedMinutes === 50 ? 'primary' : 'outline'}
              className="flex-1"
              onClick={() => handleModeChange('custom', 50)}
            >
              50m
            </Button>
            <Input
              type="number"
              min={1}
              max={180}
              value={plannedMinutes}
              disabled={isRunning}
              onChange={(e) => {
                const v = Math.max(1, Math.min(180, Number(e.target.value) || 1));
                handleModeChange('custom', v);
              }}
              className="w-16 h-8 text-xs text-center"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="inline-flex items-center gap-2 text-xs uppercase tracking-wider text-brand-600 dark:text-brand-400 font-semibold">
            <Timer className="h-4 w-4" />
            <span>{topic || 'Focus Session'}</span>
          </div>
          <div className="text-6xl sm:text-7xl font-bold font-mono tracking-tight">
            {formatClock(remainingSeconds)}
          </div>
          <div className="max-w-md mx-auto h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-600 transition-all"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <div className="text-xs text-slate-500">
            Focused time recorded: {formatClock(focusedSeconds)}
          </div>
        </div>

        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Button size="lg" onClick={() => setIsRunning((r) => !r)}>
            {isRunning ? (
              <>
                <Pause className="h-4 w-4" /> Pause
              </>
            ) : (
              <>
                <Play className="h-4 w-4" /> {focusedSeconds > 0 ? 'Resume' : 'Start'}
              </>
            )}
          </Button>
          <Button
            size="lg"
            variant="outline"
            onClick={() => {
              setIsRunning(false);
              setRemainingSeconds(plannedMinutes * 60);
              setFocusedSeconds(0);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </Button>
          <Button
            size="lg"
            variant="secondary"
            disabled={focusedSeconds < 1}
            onClick={() => {
              setIsRunning(false);
              setCompleteOpen(true);
            }}
          >
            <CheckCircle2 className="h-4 w-4" /> Complete Session
          </Button>
        </div>
      </Card>

      {/* Recent Sessions */}
      {focusData && focusData.sessions.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold">Completed Focus Sessions</h2>
          <Card className="divide-y divide-slate-100 dark:divide-slate-800">
            {focusData.sessions.slice(0, 10).map((s) => (
              <div key={s.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium truncate">{s.topic}</span>
                    <Badge variant="brand">{Math.max(1, Math.round(s.focusedSeconds / 60))}m</Badge>
                  </div>
                  {s.summary && <p className="text-xs text-slate-500 mt-0.5 truncate">{s.summary}</p>}
                </div>
                <span className="text-[11px] text-slate-400 shrink-0">
                  {formatDate(s.completedAt)}
                </span>
              </div>
            ))}
          </Card>
        </section>
      )}

      <Modal
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        title="Complete Focus Session"
      >
        <div className="space-y-4">
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Great work! You focused on <strong>{topic}</strong> for{' '}
            <strong>{formatClock(focusedSeconds)}</strong>.
          </p>
          <div>
            <label className="block text-xs font-medium mb-1">What did you study? (optional)</label>
            <textarea
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setCompleteOpen(false)}>
              Cancel
            </Button>
            <Button isLoading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              Save Session
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
