import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Compass,
  TrendingDown,
} from 'lucide-react';
import { analyticsApi } from '../../services/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
} from '../../components/ui/Primitives';

export function GapsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: analyticsApi.overview,
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-12 w-64" />
        <Skeleton className="h-72" />
      </div>
    );
  }

  const gaps = data?.knowledgeGaps;
  const hasPerformanceData = (data?.topicMastery.length ?? 0) > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Gap Detector"
        description="Diagnostic insights derived strictly from your quiz attempts, flashcard difficulty ratings, and revision history."
        stats={[
          { label: 'Topics', value: data?.topicMastery.length ?? 0, highlight: true },
          { label: 'Weak', value: gaps?.weakTopics.length ?? 0 },
        ]}
      />

      {!hasPerformanceData ? (
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="No performance data yet"
          description="Take quizzes or review flashcards so MindMap can detect weak topics and strong areas from real results."
          action={
            <div className="flex gap-2">
              <Link to="/quizzes">
                <Button size="sm">Take a Quiz</Button>
              </Link>
              <Link to="/flashcards">
                <Button variant="outline" size="sm">
                  Review Flashcards
                </Button>
              </Link>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Due Long-Term Reassessments */}
          {data?.dueReassessments && data.dueReassessments.length > 0 && (
            <Card className="p-5 lg:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <CalendarClock className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-semibold">
                  Automatic Reassessment Queue ({data.dueReassessments.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {data.dueReassessments.map((item) => (
                  <div
                    key={item.topic}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{item.topic}</div>
                      <div className="text-xs text-slate-500">
                        {item.intervalLabel} &middot; {item.masteryScore}% mastery
                        {item.daysSinceLastAssessment !== null
                          ? ` · ${item.daysSinceLastAssessment}d ago`
                          : ''}
                      </div>
                    </div>
                    <Link to={item.recommendedAction === 'flashcards' ? '/flashcards' : '/quizzes'}>
                      <Button size="sm" variant="outline">
                        Start {item.recommendedAction === 'flashcards' ? 'Cards' : 'Quiz'}
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Weak Topics */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="h-8 w-8 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <TrendingDown className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold">Weak &amp; Developing Topics</h2>
            </div>
            {gaps?.weakTopics.length === 0 ? (
              <p className="text-xs text-[var(--kos-muted)]">
                No weak topics detected right now. Keep testing yourself!
              </p>
            ) : (
              <div className="space-y-2.5">
                {gaps?.weakTopics.map((t) => (
                  <div
                    key={t.topic}
                    className="p-3.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/40 hover:border-[#315fe8] transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{t.topic}</span>
                      <Badge variant={t.status === 'weak' ? 'danger' : 'warning'}>
                        {t.masteryScore}% mastery
                      </Badge>
                    </div>
                    <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-1">
                      {t.incorrectCount} incorrect quiz {t.incorrectCount === 1 ? 'answer' : 'answers'} &middot;{' '}
                      {t.difficultFlashcards} difficult {t.difficultFlashcards === 1 ? 'flashcard' : 'flashcards'}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Strong Topics */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="h-8 w-8 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold">Strong Topics</h2>
            </div>
            {gaps?.strongTopics.length === 0 ? (
              <p className="text-xs text-[var(--kos-muted)]">
                Score 75% or higher on topic assessments to unlock strong topic badges.
              </p>
            ) : (
              <div className="space-y-2.5">
                {gaps?.strongTopics.map((t) => (
                  <div
                    key={t.topic}
                    className="p-3.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/40 hover:border-emerald-500/60 transition-colors flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-semibold">{t.topic}</div>
                      <div className="font-mono text-[11px] text-[var(--kos-muted)]">
                        {t.questionsAnswered} {t.questionsAnswered === 1 ? 'question' : 'questions'} answered
                      </div>
                    </div>
                    <Badge variant="success">{t.masteryScore}%</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Frequently Incorrect Concepts */}
          <Card className="p-5">
            <div className="flex items-center gap-2.5 mb-4">
              <div className="h-8 w-8 rounded-xl bg-[#315fe8] text-white flex items-center justify-center ring-2 ring-[#ffd84d]/50">
                <Compass className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold">Recommended Focus Topics</h2>
            </div>
            {gaps?.recommendedTopics.length === 0 ? (
              <p className="text-xs text-[var(--kos-muted)]">No urgent recommendations right now.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {gaps?.recommendedTopics.map((topic) => (
                  <Badge key={topic} variant="yellow" className="px-3 py-1 text-xs">
                    {topic}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          {/* Areas Requiring Revision */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-[#10182b] text-[#ffd84d] flex items-center justify-center">
                  <CalendarClock className="h-4 w-4" />
                </div>
                <h2 className="font-display text-base font-bold">Areas Requiring Revision</h2>
              </div>
              <Link to="/revision" className="text-xs font-semibold text-[#315fe8] dark:text-[#ffd84d] hover:underline">
                Open Schedule
              </Link>
            </div>
            {gaps?.areasRequiringRevision.length === 0 ? (
              <p className="text-xs text-slate-500">No pending revision tasks.</p>
            ) : (
              <div className="space-y-2">
                {gaps?.areasRequiringRevision.map((r) => (
                  <div
                    key={r.id}
                    className="p-2.5 rounded-lg border border-slate-100 dark:border-slate-800 text-xs flex items-center justify-between"
                  >
                    <span className="font-medium truncate">{r.title}</span>
                    <Badge variant={r.priority === 'high' ? 'danger' : 'warning'}>
                      {r.priority}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}
    </div>
  );
}
