import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Award, Lock } from 'lucide-react';
import { analyticsApi } from '../../services/api';
import { formatDate } from '../../utils/format';
import { Badge, Card, Modal, PageHeader, Skeleton } from '../../components/ui/Primitives';

interface BadgeItem {
  id: string;
  name: string;
  category: string;
  description?: string;
  unlockCondition?: string;
  dateEarned?: string | null;
  progress: number;
  target: number;
  unlocked: boolean;
}

export function BadgesPage() {
  const [selected, setSelected] = useState<BadgeItem | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: analyticsApi.overview,
  });

  const grouped = useMemo(() => {
    const badges = data?.gamification?.badges ?? [];
    const map = new Map<string, BadgeItem[]>();
    for (const b of badges) {
      const list = map.get(b.category) ?? [];
      list.push(b);
      map.set(b.category, list);
    }
    return Array.from(map.entries());
  }, [data]);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Badges" />

      {grouped.length === 0 ? (
        <Card className="p-6 text-sm text-slate-500">No badges available yet.</Card>
      ) : (
        grouped.map(([category, items]) => (
          <section key={category} className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{category}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {items.map((b) => {
                const pct = Math.min(100, Math.round((b.progress / Math.max(1, b.target)) * 100));
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => setSelected(b)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      b.unlocked
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30 hover:border-emerald-400'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 ${
                            b.unlocked
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                              : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                          }`}
                        >
                          {b.unlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{b.name}</div>
                          <div className="text-xs text-slate-500 truncate">
                            {b.unlockCondition || `${b.progress}/${b.target}`}
                          </div>
                        </div>
                      </div>
                      <Badge variant={b.unlocked ? 'success' : 'neutral'}>
                        {b.unlocked ? 'Earned' : 'Locked'}
                      </Badge>
                    </div>

                    {!b.unlocked && (
                      <div className="mt-3">
                        <div className="flex justify-between text-[11px] text-slate-500 mb-1">
                          <span>Progress</span>
                          <span>
                            {b.progress} / {b.target}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-brand-600"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {b.unlocked && b.dateEarned && (
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-300 mt-3">
                        Earned on {formatDate(b.dateEarned)}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </section>
        ))
      )}

      <Modal
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.name || 'Badge Details'}
      >
        {selected && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div
                className={`h-12 w-12 rounded-xl flex items-center justify-center ${
                  selected.unlocked
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300'
                    : 'bg-slate-100 text-slate-400 dark:bg-slate-800'
                }`}
              >
                {selected.unlocked ? <Award className="h-6 w-6" /> : <Lock className="h-5 w-5" />}
              </div>
              <div>
                <Badge variant={selected.unlocked ? 'success' : 'neutral'}>
                  {selected.unlocked ? 'Earned Badge' : 'Locked Badge'}
                </Badge>
                <div className="text-xs text-slate-500 mt-1">{selected.category}</div>
              </div>
            </div>
            {selected.description && (
              <p className="text-sm text-slate-700 dark:text-slate-200">{selected.description}</p>
            )}
            <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60 text-xs space-y-1">
              <div>
                <strong>Unlock Condition:</strong> {selected.unlockCondition || `${selected.target}`}
              </div>
              <div>
                <strong>Progress:</strong> {selected.progress} / {selected.target}
              </div>
              {selected.unlocked && selected.dateEarned && (
                <div>
                  <strong>Date Earned:</strong> {formatDate(selected.dateEarned)}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
