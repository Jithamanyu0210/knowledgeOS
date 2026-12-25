import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Compass,
  FileQuestion,
  FileText,
  Flame,
  History,
  Layers,
  MessageSquare,
  Network,
  Plus,
  Sparkles,
  Timer,
  TrendingUp,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../../context/AuthContext';
import { analyticsApi, featuresApi, revisionApi } from '../../services/api';
import { formatRelativeTime } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Skeleton,
} from '../../components/ui/Primitives';

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: analyticsApi.overview,
  });

  const { data: revisionData } = useQuery({
    queryKey: ['revisions'],
    queryFn: revisionApi.list,
  });

  const { data: roadmaps = [] } = useQuery({
    queryKey: ['roadmaps'],
    queryFn: featuresApi.listRoadmaps,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-24 w-full" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Skeleton className="h-72 lg:col-span-7" />
          <Skeleton className="h-72 lg:col-span-5" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <Card className="p-6 text-sm text-rose-600 dark:text-rose-400">
        Failed to load dashboard overview: {error instanceof Error ? error.message : 'Unknown error'}
      </Card>
    );
  }

  const overdueTasks = revisionData?.buckets?.overdue ?? [];
  const todayTasks = revisionData?.buckets?.today ?? [];
  const completedRevisionsToday = (revisionData?.buckets?.completed ?? []).filter((t) =>
    t.completedAt?.startsWith(new Date().toISOString().slice(0, 10))
  ).length;
  const totalTodayCount = todayTasks.length + completedRevisionsToday;
  const todayCompletionPct =
    totalTodayCount > 0 ? Math.round((completedRevisionsToday / totalTodayCount) * 100) : 0;

  const activeRoadmap = roadmaps.find((r) => r.status === 'active');
  const roadmapTotal = activeRoadmap?.tasks.length ?? 0;
  const roadmapDone = activeRoadmap
    ? activeRoadmap.tasks.filter((t) => t.status === 'completed').length
    : 0;
  const roadmapPct = roadmapTotal > 0 ? Math.round((roadmapDone / roadmapTotal) * 100) : 0;

  const g = data.gamification;
  const levelPct = g
    ? Math.min(100, Math.round((g.xpInCurrentLevel / Math.max(1, g.xpForNextLevel)) * 100))
    : 0;

  const overallMastery =
    data.topicMastery.length > 0
      ? Math.round(
          data.topicMastery.reduce((sum, t) => sum + t.masteryScore, 0) / data.topicMastery.length
        )
      : data.totals.averageQuizScore;

  const dateLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  const quickActions = [
    { label: 'Upload Document', to: '/knowledge', icon: Upload, primary: false },
    { label: 'Create Note', to: '/notes', icon: Plus, primary: false },
    { label: 'Ask AI', to: '/assistant', icon: MessageSquare, primary: true },
    { label: 'Start Quiz', to: '/quizzes', icon: FileQuestion, primary: false },
    { label: 'Review Flashcards', to: '/flashcards', icon: Layers, primary: false },
    { label: 'Start Focus Session', to: '/focus', icon: Timer, primary: false },
  ];

  return (
    <div className="space-y-6">
      {/* Row 1: Daybreak Deep-Navy Welcome Hero & Quick Actions */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
      >
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10182b] via-[#172b59] to-[#2647ab] text-white p-6 sm:p-8 shadow-soft border border-[#315fe8]/30 flex flex-col gap-6">
          <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#ffd84d]/18 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-[#315fe8]/35 blur-3xl" />

          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#ffd84d]/40 bg-white/10 px-3 py-0.5 font-mono text-[10px] uppercase tracking-[0.12em] text-[#ffd84d]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#ffd84d]" />
                {dateLabel}
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-tight leading-[1.24] mt-1">
                {getGreeting()}, <span className="kos-highlight">{user?.name || 'Learner'}</span>!
              </h1>
            </div>
            {g && (
              <div className="flex items-center gap-2">
                <Link to="/profile?tab=progress&section=badges">
                  <Badge variant="yellow" className="px-3.5 py-1.5 shadow-sm">
                    {g.badges.filter((b) => b.unlocked).length} / {g.badges.length} Badges
                  </Badge>
                </Link>
              </div>
            )}
          </div>

          <div className="relative flex flex-wrap gap-2">
            {quickActions.map((act) => {
              const Icon = act.icon;
              return (
                <Link key={act.label} to={act.to}>
                  <Button
                    variant={act.primary ? 'highlight' : 'outline'}
                    size="sm"
                    className={
                      act.primary
                        ? ''
                        : 'bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-[#ffd84d]/70'
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {act.label}
                  </Button>
                </Link>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Real Actionable Alerts (only shown when applicable) */}
      {(overdueTasks.length > 0 || (data.dueReassessments?.length ?? 0) > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {overdueTasks.length > 0 && (
            <Card className="p-4 border-rose-500/35 bg-rose-500/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">
                  {overdueTasks.length} overdue revision task{overdueTasks.length === 1 ? '' : 's'}
                </div>
                <div className="text-xs text-[var(--kos-muted)] truncate mt-0.5">
                  Catch up: <strong>{overdueTasks[0].title}</strong>
                </div>
              </div>
              <Link to="/revision" className="shrink-0">
                <Button size="sm" variant="danger" className="whitespace-nowrap">
                  Catch Up <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </Card>
          )}

          {data.dueReassessments && data.dueReassessments.length > 0 && (
            <Card className="p-4 border-amber-400/40 bg-amber-500/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-semibold">
                  {data.dueReassessments.length} topic
                  {data.dueReassessments.length === 1 ? '' : 's'} due for reassessment
                </div>
                <div className="text-xs text-[var(--kos-muted)] truncate mt-0.5">
                  Top priority: <strong>{data.dueReassessments[0].topic}</strong> (
                  {data.dueReassessments[0].intervalLabel})
                </div>
              </div>
              <Link
                to={
                  data.dueReassessments[0].recommendedAction === 'flashcards'
                    ? '/flashcards'
                    : '/quizzes'
                }
              >
                <Button size="sm">
                  Start <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </Card>
          )}
        </div>
      )}

      {/* Row 2: Four Learning Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/knowledge">
          <Card className="p-5 h-full hover:border-[#315fe8] hover:-translate-y-0.5 transition-all">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--kos-muted)]">Total Knowledge</span>
              <div className="h-9 w-9 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 flex items-center justify-center">
                <FileText className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold tracking-tight">
              {data.totals.documents + data.totals.notes}
            </div>
            <div className="text-xs text-[var(--kos-muted)] mt-1">
              {data.totals.documents} {data.totals.documents === 1 ? 'doc' : 'docs'} ·{' '}
              {data.totals.notes} {data.totals.notes === 1 ? 'note' : 'notes'}
            </div>
          </Card>
        </Link>

        <Link to="/mastery">
          <Card className="p-5 h-full hover:border-[#315fe8] hover:-translate-y-0.5 transition-all">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--kos-muted)]">Learning Progress</span>
              <div className="h-9 w-9 rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center">
                <TrendingUp className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold tracking-tight">{overallMastery}%</div>
            <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.min(100, Math.max(0, overallMastery))}%` }}
              />
            </div>
          </Card>
        </Link>

        <Link to="/xp">
          <Card className="p-5 h-full hover:border-[#315fe8] hover:-translate-y-0.5 transition-all">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--kos-muted)]">Learning Streak</span>
              <div className="h-9 w-9 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-300 flex items-center justify-center">
                <Flame className="h-4 w-4" />
              </div>
            </div>
            <div className="text-2xl font-bold tracking-tight">
              {g?.currentStreak ?? 0} day{(g?.currentStreak ?? 0) === 1 ? '' : 's'}
            </div>
            <div className="text-xs text-[var(--kos-muted)] mt-1">
              Longest streak: {g?.longestStreak ?? 0}d
            </div>
          </Card>
        </Link>

        <Link to="/profile?tab=progress&section=levels">
          <Card className="p-5 h-full hover:border-[#315fe8] hover:-translate-y-0.5 transition-all">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-medium text-[var(--kos-muted)]">XP &amp; Level</span>
              <div className="h-9 w-9 rounded-xl bg-[#ffd84d] text-[#10182b] flex items-center justify-center ring-2 ring-[#315fe8]/30">
                <Trophy className="h-4 w-4" />
              </div>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-2xl font-bold tracking-tight">Lv {g?.level ?? 1}</span>
              <span className="text-xs font-semibold text-brand-700 dark:text-brand-300">
                {g?.totalXp ?? 0} XP
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 mt-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#315fe8] transition-all"
                style={{ width: `${levelPct}%` }}
              />
            </div>
          </Card>
        </Link>
      </div>

      {/* Row 3: Weekly Learning Activity & Today's Learning Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="p-5 lg:col-span-7">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Weekly Learning Activity</h2>
            <Link
              to="/analytics"
              className="text-xs font-medium text-brand-700 dark:text-brand-300 hover:underline inline-flex items-center gap-1"
            >
              Analytics <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#52525b" opacity={0.22} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fontSize: 11, fill: '#94a3b8' }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #26262a',
                    backgroundColor: '#0b0b0c',
                    color: '#fafafa',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="activities" name="Events" fill="#315fe8" radius={[6, 6, 0, 0]} />
                <Bar dataKey="quizzes" name="Quizzes" fill="#ffd84d" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5 lg:col-span-5 flex flex-col">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-brand-600 dark:text-brand-300" />
              <h2 className="text-sm font-semibold">Today&apos;s Learning Plan</h2>
            </div>
            <Link to="/revision" className="text-xs font-medium hover:underline">
              Open Schedule
            </Link>
          </div>

          <div className="mb-4">
            <div className="flex justify-between text-xs text-[var(--kos-muted)] mb-1">
              <span>
                {completedRevisionsToday} of {totalTodayCount} completed today
              </span>
              <span className="font-medium">{todayCompletionPct}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#315fe8] transition-all"
                style={{ width: `${todayCompletionPct}%` }}
              />
            </div>
          </div>

          {todayTasks.length === 0 && data.upcomingRevisions.length === 0 ? (
            <EmptyState
              icon={<CheckCircle2 className="h-5 w-5" />}
              title="All clear for today"
              description="Schedule a revision task or generate a daily plan in Smart Revision."
              action={
                <Link to="/revision">
                  <Button size="sm" variant="outline">
                    Open Smart Revision
                  </Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2 flex-1">
              {(todayTasks.length > 0 ? todayTasks : data.upcomingRevisions)
                .slice(0, 4)
                .map((task) => (
                  <div
                    key={task.id}
                    className="p-3 rounded-xl border border-[var(--kos-border)] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold truncate">{task.title}</div>
                      <div className="text-[11px] text-[var(--kos-muted)] mt-0.5">
                        {task.topic} · Due {new Date(task.dueDate).toLocaleDateString()}
                      </div>
                    </div>
                    <Badge variant={task.priority === 'high' ? 'danger' : 'brand'}>
                      {task.priority}
                    </Badge>
                  </div>
                ))}
            </div>
          )}
        </Card>
      </div>

      {/* Row 4: Continue Learning & Knowledge Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#315fe8] text-white flex items-center justify-center ring-2 ring-[#ffd84d]/50">
              <Compass className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base font-bold">Continue Learning</h2>
          </div>

          {activeRoadmap && (
            <Link
              to="/roadmap"
              className="block p-3.5 rounded-xl border border-[#315fe8]/30 bg-[#eef3ff]/70 dark:bg-[#172b59]/40 hover:border-[#315fe8] transition-colors"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Compass className="h-4 w-4 shrink-0" />
                  <span className="text-sm font-semibold truncate">{activeRoadmap.title}</span>
                </div>
                <Badge variant="brand">{roadmapPct}%</Badge>
              </div>
              <div className="h-1.5 rounded-full bg-neutral-200 dark:bg-neutral-800 mt-2 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#ffd84d]"
                  style={{ width: `${roadmapPct}%` }}
                />
              </div>
            </Link>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {data.recentConversations.slice(0, 2).map((conv) => (
              <Link
                key={conv.id}
                to={`/assistant?id=${conv.id}`}
                className="group p-3.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/45 hover:bg-[#eef3ff]/65 dark:hover:bg-[#172b59]/35 hover:border-[#315fe8] transition-all flex items-start gap-3"
              >
                <div className="h-9 w-9 rounded-xl bg-[#315fe8] text-white flex items-center justify-center shrink-0 ring-2 ring-[#ffd84d]/50">
                  <MessageSquare className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate group-hover:text-[#315fe8] transition-colors">
                    {conv.title}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-1">
                    {conv.messages.length} msg · {formatRelativeTime(conv.updatedAt)}
                  </div>
                </div>
              </Link>
            ))}

            {data.recentDocuments.slice(0, 2).map((doc) => (
              <Link
                key={doc.id}
                to="/knowledge"
                className="group p-3.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/45 hover:bg-[#eef3ff]/65 dark:hover:bg-[#172b59]/35 hover:border-[#315fe8] transition-all flex items-start gap-3"
              >
                <div className="h-9 w-9 rounded-xl bg-[#10182b] text-[#ffd84d] dark:bg-[#172b59] flex items-center justify-center shrink-0 font-mono text-[10px] font-bold ring-2 ring-[#315fe8]/30">
                  {(doc.extension || '.doc').replace('.', '').toUpperCase().slice(0, 4)}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold truncate group-hover:text-[#315fe8] transition-colors">
                    {doc.title}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-1">
                    {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'} · {doc.chunkCount} chunks
                  </div>
                </div>
              </Link>
            ))}
          </div>

          {data.recentConversations.length === 0 &&
            data.recentDocuments.length === 0 &&
            !activeRoadmap && (
              <EmptyState
                icon={<BookOpen className="h-5 w-5" />}
                title="Nothing in progress yet"
                description="Upload a document or start a study roadmap to resume learning here."
              />
            )}
        </Card>

        <Card className="p-5 lg:col-span-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold">Knowledge Overview</h2>
            <Link to="/knowledge" className="text-xs font-semibold text-[#315fe8] dark:text-[#ffd84d] hover:underline inline-flex items-center gap-1">
              View All <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-2.5 text-center">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-[#10182b] to-[#172b59] text-white border border-[#315fe8]/30">
              <div className="font-mono text-xl font-bold text-[#ffd84d] tabular-nums">
                {data.totals.documents}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#cbd5e1] mt-0.5">
                {data.totals.documents === 1 ? 'Doc' : 'Docs'}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#eef3ff] dark:bg-[#172b59]/60 border border-[#315fe8]/25">
              <div className="font-mono text-xl font-bold text-[#172b59] dark:text-white tabular-nums">
                {data.totals.notes}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[var(--kos-muted)] mt-0.5">
                {data.totals.notes === 1 ? 'Note' : 'Notes'}
              </div>
            </div>
            <div className="p-3 rounded-2xl bg-[#fff2b8]/70 dark:bg-[#ffd84d]/15 border border-[#ffd84d]/70">
              <div className="font-mono text-xl font-bold text-[#10182b] dark:text-[#ffd84d] tabular-nums">
                {data.totals.concepts}
              </div>
              <div className="text-[10px] uppercase tracking-wider text-[#172b59] dark:text-[#fff2b8] mt-0.5">
                Concepts
              </div>
            </div>
          </div>

          {data.recentDocuments.length > 0 ? (
            <div className="space-y-2">
              {data.recentDocuments.slice(0, 3).map((doc) => (
                <div
                  key={doc.id}
                  className="p-2.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/35 hover:border-[#315fe8] flex items-center justify-between gap-2 text-xs transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="h-7 w-7 rounded-lg bg-[#315fe8]/12 text-[#315fe8] dark:bg-[#315fe8]/25 dark:text-[#93b1ff] flex items-center justify-center shrink-0">
                      <Network className="h-3.5 w-3.5" />
                    </div>
                    <span className="truncate font-medium">{doc.title}</span>
                  </div>
                  <Badge variant={doc.status === 'Completed' ? 'success' : 'warning'}>
                    {doc.status}
                  </Badge>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[var(--kos-muted)]">No documents uploaded yet.</p>
          )}
        </Card>
      </div>

      {/* Row 6: Recent Activity */}
      <Card className="p-5">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#10182b] text-[#ffd84d] flex items-center justify-center">
              <History className="h-4 w-4" />
            </div>
            <h2 className="font-display text-base font-bold">Recent Activity</h2>
          </div>
          <Link to="/timeline" className="text-xs font-semibold text-[#315fe8] dark:text-[#ffd84d] hover:underline inline-flex items-center gap-1">
            View All <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
        {data.recentActivity.length === 0 ? (
          <p className="text-xs text-[var(--kos-muted)]">No activity recorded yet.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {data.recentActivity.slice(0, 6).map((act) => (
              <div
                key={act.id}
                className="p-3 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/40 hover:border-[#315fe8] hover:bg-[#eef3ff]/60 dark:hover:bg-[#172b59]/35 flex items-center justify-between gap-3 text-xs transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="h-2 w-2 rounded-full bg-[#315fe8] ring-4 ring-[#ffd84d]/40 shrink-0" />
                  <span className="truncate font-medium">{act.title}</span>
                </div>
                <span className="font-mono text-[10px] px-2 py-0.5 rounded-full bg-[var(--kos-surface)] border border-[var(--kos-border)] text-[var(--kos-muted)] shrink-0">
                  {formatRelativeTime(act.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
