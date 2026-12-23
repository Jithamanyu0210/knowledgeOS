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
        title="Knowledge Gap Detector"
        description="Real diagnostic insights derived strictly from your quiz attempts, flashcard difficulty ratings, and revision history."
      />

      {!hasPerformanceData ? (
        <EmptyState
          icon={<AlertTriangle className="h-6 w-6" />}
          title="No performance data yet"
          description="Take quizzes or review flashcards so KnowledgeOS can detect weak topics and strong areas from real results."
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
            <div className="flex items-center gap-2 mb-4">
              <TrendingDown className="h-4 w-4 text-rose-500" />
              <h2 className="text-sm font-semibold">Weak &amp; Developing Topics</h2>
            </div>
            {gaps?.weakTopics.length === 0 ? (
              <p className="text-xs text-slate-500">
                No weak topics detected right now. Keep testing yourself!
              </p>
            ) : (
              <div className="space-y-3">
                {gaps?.weakTopics.map((t) => (
                  <div
                    key={t.topic}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-medium">{t.topic}</span>
                      <Badge variant={t.status === 'weak' ? 'danger' : 'warning'}>
                        {t.masteryScore}% mastery
                      </Badge>
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {t.incorrectCount} incorrect quiz answers &middot; {t.difficultFlashcards}{' '}
                      difficult flashcards
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Strong Topics */}
          <Card className="p-5">
            <div className="flex items-center gap-2 mb-4">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold">Strong Topics</h2>
            </div>
            {gaps?.strongTopics.length === 0 ? (
              <p className="text-xs text-slate-500">
                Score 75% or higher on topic assessments to unlock strong topic badges.
              </p>
            ) : (
              <div className="space-y-3">
                {gaps?.strongTopics.map((t) => (
                  <div
                    key={t.topic}
                    className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center justify-between"
                  >
                    <div>
                      <div className="text-sm font-medium">{t.topic}</div>
                      <div className="text-xs text-slate-500">
                        {t.questionsAnswered} questions answered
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
            <div className="flex items-center gap-2 mb-4">
              <Compass className="h-4 w-4 text-brand-600" />
              <h2 className="text-sm font-semibold">Recommended Focus Topics</h2>
            </div>
            {gaps?.recommendedTopics.length === 0 ? (
              <p className="text-xs text-slate-500">No urgent recommendations right now.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {gaps?.recommendedTopics.map((topic) => (
                  <Badge key={topic} variant="brand" className="px-3 py-1 text-xs">
                    {topic}
                  </Badge>
                ))}
              </div>
            )}
          </Card>

          {/* Areas Requiring Revision */}
          <Card className="p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-amber-500" />
                <h2 className="text-sm font-semibold">Areas Requiring Revision</h2>
              </div>
              <Link to="/revision" className="text-xs text-brand-600 hover:underline">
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
