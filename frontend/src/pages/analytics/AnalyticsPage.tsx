import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Award, Flame, Trophy } from 'lucide-react';
import { analyticsApi } from '../../services/api';
import { Badge, Card, PageHeader, Skeleton } from '../../components/ui/Primitives';

export function AnalyticsPage() {
  const [range, setRange] = useState<'weekly' | 'monthly'>('weekly');
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: analyticsApi.overview,
  });

  if (isLoading || !data) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-64" />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Skeleton className="h-72" />
          <Skeleton className="h-72" />
        </div>
      </div>
    );
  }

  const activitySeries = range === 'weekly' ? data.weeklyActivity : data.monthlyActivity;

  const summaryItems = [
    { label: 'Documents Uploaded', value: data.totals.documents },
    { label: 'Notes Created', value: data.totals.notes },
    { label: 'Quizzes Completed', value: data.totals.quizAttempts },
    { label: 'Average Quiz Score', value: `${data.totals.averageQuizScore}%` },
    { label: 'Flashcard Reviews', value: data.totals.flashcardReviews },
    { label: 'Revisions Completed', value: data.totals.completedRevisions },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Analytics"
        description="Every metric and chart is calculated directly from your real stored documents, notes, quizzes, and reviews."
        stats={[
          { label: 'Docs', value: data.totals.documents, highlight: true },
          { label: 'Quizzes', value: data.totals.quizAttempts },
          { label: 'Avg Score', value: `${Math.round(data.totals.averageQuizScore)}%` },
        ]}
        actions={
          <div className="inline-flex rounded-full border border-white/20 p-0.5 bg-white/10 backdrop-blur-sm">
            <button
              type="button"
              onClick={() => setRange('weekly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors ${
                range === 'weekly'
                  ? 'bg-[#ffd84d] text-[#10182b]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              Last 7 Days
            </button>
            <button
              type="button"
              onClick={() => setRange('monthly')}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors ${
                range === 'monthly'
                  ? 'bg-[#ffd84d] text-[#10182b]'
                  : 'text-white hover:bg-white/10'
              }`}
            >
              Last 30 Days
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {summaryItems.map((s) => (
          <Card key={s.label} className="p-4">
            <div className="font-mono text-[10px] uppercase tracking-wider text-[var(--kos-muted)]">
              {s.label}
            </div>
            <div className="font-display text-2xl font-bold tabular-nums mt-1 text-[var(--kos-text)]">
              {s.value}
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-display text-base font-bold mb-1">
            {range === 'weekly' ? 'Weekly' : 'Monthly'} Learning &amp; Revision Activity
          </h2>
          <p className="text-xs text-[var(--kos-muted)] mb-4">
            Workspace events, flashcard reviews, and completed revisions
          </p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={activitySeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#64748b" opacity={0.22} />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '12px',
                    border: '1px solid #2b3448',
                    backgroundColor: '#10182b',
                    color: '#f5f7fc',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="activities"
                  name="Total Events"
                  stroke="#315fe8"
                  fill="#315fe8"
                  fillOpacity={0.22}
                />
                <Area
                  type="monotone"
                  dataKey="reviews"
                  name="Flashcard Reviews"
                  stroke="#dfb012"
                  fill="#ffd84d"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-base font-bold mb-1">Quiz Scores Trend</h2>
          <p className="text-xs text-[var(--kos-muted)] mb-4">Percentage score across recent quiz attempts</p>
          <div className="h-64">
            {data.quizScoreTrend.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--kos-muted)]">
                Complete at least one quiz to plot score progress.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.quizScoreTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#64748b" opacity={0.22} />
                  <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #2b3448',
                      backgroundColor: '#10182b',
                      color: '#f5f7fc',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="score"
                    name="Score (%)"
                    stroke="#315fe8"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#ffd84d' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h2 className="font-display text-base font-bold mb-1">Topic Mastery Breakdown</h2>
          <p className="text-xs text-[var(--kos-muted)] mb-4">
            Combined quiz accuracy and flashcard recall mastery per topic
          </p>
          <div className="h-64">
            {data.topicMastery.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-[var(--kos-muted)]">
                No topic mastery records yet.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.topicMastery}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#64748b" opacity={0.22} />
                  <XAxis dataKey="topic" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #2b3448',
                      backgroundColor: '#10182b',
                      color: '#f5f7fc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="masteryScore"
                    name="Mastery (%)"
                    fill="#315fe8"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>
      {/* Achievements & Streaks */}
      {data.gamification && (
        <Card className="p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#10182b] text-[#ffd84d] flex items-center justify-center">
                <Trophy className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold">Achievements &amp; Streaks</h2>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                <Flame className="h-3.5 w-3.5" /> {data.gamification.currentStreak}d streak (best{' '}
                {data.gamification.longestStreak}d)
              </span>
              <span className="font-medium text-brand-600 dark:text-brand-400">
                Level {data.gamification.level} &middot; {data.gamification.totalXp} XP
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {data.gamification.badges.map((b) => (
              <div
                key={b.id}
                className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${
                  b.unlocked
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30'
                    : 'border-slate-200 dark:border-slate-800 opacity-75'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Award
                    className={`h-4 w-4 shrink-0 ${
                      b.unlocked ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  />
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{b.name}</div>
                    <div className="text-[11px] text-slate-500">
                      {b.category} &middot; {b.progress}/{b.target}
                    </div>
                  </div>
                </div>
                <Badge variant={b.unlocked ? 'success' : 'neutral'}>
                  {b.unlocked ? 'Unlocked' : 'Locked'}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
