import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  FileQuestion,
  FileText,
  Flame,
  MessageSquare,
  Network,
  Plus,
  StickyNote,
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
import { analyticsApi, revisionApi } from '../../services/api';
import { formatRelativeTime } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
} from '../../components/ui/Primitives';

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

  const overdueTasks = revisionData?.buckets?.overdue ?? [];

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-72" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <Skeleton className="h-72 lg:col-span-2" />
          <Skeleton className="h-72" />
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

  const statCards = [
    {
      label: 'Total Documents',
      value: data.totals.documents,
      sub: `${data.totals.completedDocuments} indexed`,
      icon: FileText,
      to: '/knowledge',
    },
    {
      label: 'Total Notes',
      value: data.totals.notes,
      sub: 'Markdown linked',
      icon: StickyNote,
      to: '/notes',
    },
    {
      label: 'Total Concepts',
      value: data.totals.concepts,
      sub: 'Knowledge graph',
      icon: Network,
      to: '/graph',
    },
    {
      label: 'Total Quizzes',
      value: data.totals.quizzes,
      sub:
        data.totals.quizAttempts > 0
          ? `${data.totals.averageQuizScore}% avg score`
          : 'No attempts yet',
      icon: FileQuestion,
      to: '/quizzes',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${user?.name || 'Learner'}`}
        description="Your personal knowledge workspace, real-time learning signals, and upcoming revisions."
        actions={
          <>
            <Link to="/knowledge">
              <Button variant="outline" size="sm">
                <Upload className="h-4 w-4" />
                Upload Document
              </Button>
            </Link>
            <Link to="/notes">
              <Button variant="outline" size="sm">
                <Plus className="h-4 w-4" />
                New Note
              </Button>
            </Link>
            <Link to="/assistant">
              <Button size="sm">
                <MessageSquare className="h-4 w-4" />
                Ask AI Assistant
              </Button>
            </Link>
          </>
        }
      />

      {/* Missed Work / Syllabus Catch-Up Notification */}
      {overdueTasks.length > 0 && (
        <Card className="p-4 border-rose-200 dark:border-rose-800/70 bg-rose-50/50 dark:bg-rose-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-rose-900 dark:text-rose-200">
              {overdueTasks.length} missed revision task{overdueTasks.length === 1 ? '' : 's'} —
              time to catch up
            </div>
            <div className="text-xs text-rose-800/80 dark:text-rose-300/80 mt-0.5 truncate">
              Next due: <strong>{overdueTasks[0].title}</strong> ({overdueTasks[0].topic})
            </div>
          </div>
          <Link to="/revision">
            <Button size="sm" variant="danger">
              Open Schedule <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </Card>
      )}

      {/* Gamification Strip (real persisted activity) */}
      {data.gamification && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link to="/xp">
            <Card className="p-4 flex items-center gap-3 hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
              <div className="h-10 w-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                <Flame className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Current Streak</div>
                <div className="text-lg font-semibold">
                  {data.gamification.currentStreak} day{data.gamification.currentStreak === 1 ? '' : 's'}
                  <span className="text-xs font-normal text-slate-400 ml-2">
                    Best: {data.gamification.longestStreak}d
                  </span>
                </div>
              </div>
            </Card>
          </Link>

          <Link to="/levels">
            <Card className="p-4 flex items-center gap-3 hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
              <div className="h-10 w-10 rounded-xl bg-brand-50 dark:bg-brand-950/60 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                <Trophy className="h-5 w-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">Level {data.gamification.level}</span>
                  <span className="font-medium text-brand-600 dark:text-brand-400">
                    {data.gamification.totalXp} XP
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 mt-1.5 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round(
                          (data.gamification.xpInCurrentLevel / data.gamification.xpForNextLevel) * 100
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            </Card>
          </Link>

          <Link to="/badges">
            <Card className="p-4 flex items-center gap-3 hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
              <div className="h-10 w-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Award className="h-5 w-5" />
              </div>
              <div>
                <div className="text-xs text-slate-500">Badges Unlocked</div>
                <div className="text-lg font-semibold">
                  {data.gamification.badges.filter((b) => b.unlocked).length} /{' '}
                  {data.gamification.badges.length}
                </div>
              </div>
            </Card>
          </Link>
        </div>
      )}

      {/* Automatic Due Reassessment Alert */}
      {data.dueReassessments && data.dueReassessments.length > 0 && (
        <Card className="p-4 border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-amber-900 dark:text-amber-200">
              {data.dueReassessments.length} topic
              {data.dueReassessments.length === 1 ? '' : 's'} due for reassessment
            </div>
            <div className="text-xs text-amber-800/80 dark:text-amber-300/80 mt-0.5 truncate">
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
              Start Assessment <ArrowRight className="h-3.5 w-3.5" />
            </Button>
          </Link>
        </Card>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.label} to={item.to}>
              <Card className="p-5 hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {item.label}
                  </span>
                  <div className="h-8 w-8 rounded-lg bg-brand-50 dark:bg-brand-950/70 text-brand-600 dark:text-brand-400 flex items-center justify-center">
                    <Icon className="h-4 w-4" />
                  </div>
                </div>
                <div className="text-2xl font-semibold tracking-tight">{item.value}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">{item.sub}</div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Learning Activity Chart */}
        <Card className="p-5 lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold">7-Day Learning Activity</h2>
              <p className="text-xs text-slate-500">
                Real logged workspace events, quizzes, and reviews
              </p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-medium text-brand-600 dark:text-brand-400 hover:underline inline-flex items-center gap-1"
            >
              Full Analytics <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.weeklyActivity}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.4} />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="activities" name="Events" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                <Bar dataKey="quizzes" name="Quizzes" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Upcoming Revisions */}
        <Card className="p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-brand-600" />
              <h2 className="text-sm font-semibold">Upcoming Revisions</h2>
            </div>
            <Link
              to="/revision"
              className="text-xs text-brand-600 dark:text-brand-400 hover:underline"
            >
              Manage
            </Link>
          </div>

          {data.upcomingRevisions.length === 0 ? (
            <EmptyState
              icon={<CalendarClock className="h-5 w-5" />}
              title="No pending revisions"
              description="Complete quizzes or create a spaced-repetition schedule to populate tasks."
            />
          ) : (
            <div className="space-y-2.5 flex-1">
              {data.upcomingRevisions.map((task) => (
                <div
                  key={task.id}
                  className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium truncate">{task.title}</span>
                    <Badge variant={task.priority === 'high' ? 'danger' : 'brand'}>
                      {task.priority}
                    </Badge>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {task.topic} &middot; Due {new Date(task.dueDate).toLocaleDateString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Bottom 3-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Documents */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Recent Documents</h2>
            <Link to="/knowledge" className="text-xs text-brand-600 hover:underline">
              View all
            </Link>
          </div>
          {data.recentDocuments.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No documents yet"
              description="Upload PDF, DOCX, TXT, or Markdown files to begin."
              action={
                <Link to="/knowledge">
                  <Button size="sm">Upload Document</Button>
                </Link>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentDocuments.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-slate-100 dark:border-slate-800"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-medium truncate">{doc.title}</div>
                    <div className="text-[11px] text-slate-500">
                      {doc.pageCount} pages &middot; {doc.chunkCount} chunks
                    </div>
                  </div>
                  <Badge
                    variant={
                      doc.status === 'Completed'
                        ? 'success'
                        : doc.status === 'Failed'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {doc.status}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Recent Conversations */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Recent AI Conversations</h2>
            <Link to="/assistant" className="text-xs text-brand-600 hover:underline">
              Open Assistant
            </Link>
          </div>
          {data.recentConversations.length === 0 ? (
            <EmptyState
              icon={<MessageSquare className="h-5 w-5" />}
              title="No conversations yet"
              description="Ask KnowledgeOS AI grounded questions about your uploaded files."
            />
          ) : (
            <div className="space-y-2.5">
              {data.recentConversations.map((conv) => (
                <Link
                  key={conv.id}
                  to={`/assistant?id=${conv.id}`}
                  className="block p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50"
                >
                  <div className="text-xs font-medium truncate">{conv.title}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {conv.messages.length} messages &middot; {formatRelativeTime(conv.updatedAt)}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Card>

        {/* Topic Mastery & Recent Activity */}
        <Card className="p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold">Topic Mastery &amp; Activity</h2>
            <Link to="/gaps" className="text-xs text-brand-600 hover:underline">
              Gap Detector
            </Link>
          </div>

          {data.topicMastery.length > 0 ? (
            <div className="space-y-3 mb-5">
              {data.topicMastery.slice(0, 4).map((t) => (
                <div key={t.topic}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium truncate">{t.topic}</span>
                    <span className="text-slate-500">{t.masteryScore}%</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        t.status === 'strong'
                          ? 'bg-emerald-500'
                          : t.status === 'developing'
                          ? 'bg-amber-500'
                          : 'bg-rose-500'
                      }`}
                      style={{ width: `${t.masteryScore}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500 mb-4">
              Take a quiz or review flashcards to measure topic mastery.
            </p>
          )}

          <div className="border-t border-slate-100 dark:border-slate-800 pt-3">
            <div className="text-xs font-medium text-slate-500 mb-2">Recent Activity</div>
            {data.recentActivity.length === 0 ? (
              <p className="text-xs text-slate-400">No activity recorded yet.</p>
            ) : (
              <div className="space-y-1.5">
                {data.recentActivity.slice(0, 4).map((act) => (
                  <div key={act.id} className="text-xs flex items-center justify-between gap-2">
                    <span className="truncate text-slate-700 dark:text-slate-300">{act.title}</span>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(act.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
