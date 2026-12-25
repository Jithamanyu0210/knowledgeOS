import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { FileQuestion, FileText, Layers, Map as MapIcon, Network } from 'lucide-react';
import { featuresApi, MasteryTopicItem } from '../../services/api';
import { formatDate } from '../../utils/format';
import { Badge, Button, Card, EmptyState, Modal, PageHeader, Skeleton } from '../../components/ui/Primitives';

const STATUS_META = {
  strong: {
    label: 'Strong',
    card: 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/40',
    badge: 'success' as const,
  },
  developing: {
    label: 'Developing',
    card: 'border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/40',
    badge: 'warning' as const,
  },
  needs_improvement: {
    label: 'Needs Improvement',
    card: 'border-rose-300 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/40',
    badge: 'danger' as const,
  },
  not_assessed: {
    label: 'Not Assessed',
    card: 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900',
    badge: 'neutral' as const,
  },
};

export function MasteryMapPage() {
  const [selected, setSelected] = useState<MasteryTopicItem | null>(null);
  const { data: topics = [], isLoading } = useQuery({
    queryKey: ['mastery-map'],
    queryFn: featuresApi.getMasteryMap,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mastery Map"
        description="Visual overview of every extracted topic, your real assessment accuracy, and recommended next step."
        stats={[
          { label: 'Topics', value: topics.length, highlight: true },
          { label: 'Strong', value: topics.filter((t) => t.status === 'strong').length },
          { label: 'Needs Work', value: topics.filter((t) => t.status === 'needs_improvement').length },
        ]}
      />

      <div className="flex flex-wrap gap-2.5 text-xs">
        {Object.entries(STATUS_META).map(([k, v]) => (
          <Badge key={k} variant={v.badge} className="px-3 py-1">
            {v.label} ({topics.filter((t) => t.status === k).length})
          </Badge>
        ))}
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : topics.length === 0 ? (
        <EmptyState
          icon={<MapIcon className="h-6 w-6" />}
          title="No topics mapped yet"
          description="Extract concepts into your Knowledge Graph, take quizzes, or review flashcards to build your mastery heatmap."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {topics.map((t) => {
            const meta = STATUS_META[t.status];
            return (
              <button
                key={t.topic}
                type="button"
                onClick={() => setSelected(t)}
                className={`text-left p-4 rounded-xl border transition-transform hover:-translate-y-0.5 ${meta.card}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span className="text-sm font-semibold line-clamp-2">{t.topic}</span>
                  <span className="text-base font-bold shrink-0">
                    {t.masteryScore !== null ? `${t.masteryScore}%` : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-3">
                  <Badge variant={meta.badge}>{meta.label}</Badge>
                  <span className="text-[11px] text-slate-500">
                    {t.assessmentCount} check{t.assessmentCount === 1 ? '' : 's'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.topic || 'Topic Mastery'}
      >
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <Badge variant={STATUS_META[selected.status].badge}>
                {STATUS_META[selected.status].label}
              </Badge>
              <span className="text-xl font-bold">
                {selected.masteryScore !== null ? `${selected.masteryScore}%` : 'Not assessed'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <div className="text-slate-500">Quiz Accuracy</div>
                <div className="font-semibold mt-0.5">
                  {selected.quizAccuracy !== null ? `${selected.quizAccuracy}%` : '—'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                <div className="text-slate-500">Last Assessed</div>
                <div className="font-semibold mt-0.5">
                  {selected.lastAssessedAt ? formatDate(selected.lastAssessedAt) : 'Never'}
                </div>
              </div>
            </div>

            <div className="p-3 rounded-lg border border-brand-200 dark:border-brand-800 bg-brand-50/40 dark:bg-brand-950/30 text-xs">
              <strong>Recommended Next Action:</strong> {selected.recommendedAction}
            </div>

            {selected.relatedDocuments.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-500">Related Documents</div>
                {selected.relatedDocuments.map((d) => (
                  <div key={d.id} className="flex items-center gap-2 text-xs">
                    <FileText className="h-3.5 w-3.5 text-brand-600" />
                    <span className="truncate">{d.title}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <Link to="/quizzes">
                <Button size="sm">
                  <FileQuestion className="h-3.5 w-3.5" /> Start Quiz
                </Button>
              </Link>
              <Link to="/flashcards">
                <Button size="sm" variant="outline">
                  <Layers className="h-3.5 w-3.5" /> Flashcards
                </Button>
              </Link>
              <Link to="/graph">
                <Button size="sm" variant="outline">
                  <Network className="h-3.5 w-3.5" /> View Graph
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
