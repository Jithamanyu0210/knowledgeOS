import { useQuery } from '@tanstack/react-query';
import { Zap } from 'lucide-react';
import { analyticsApi } from '../../services/api';
import { formatRelativeTime } from '../../utils/format';
import { Badge, Card, PageHeader, Skeleton } from '../../components/ui/Primitives';

export function XpPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: analyticsApi.overview,
  });

  if (isLoading || !data?.gamification) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-10 w-40" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  const g = data.gamification;

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader title="XP" />

      <Card className="p-6 flex items-center gap-4">
        <div className="h-14 w-14 rounded-2xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
          <Zap className="h-7 w-7" />
        </div>
        <div>
          <div className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
            Total XP Earned
          </div>
          <div className="text-3xl font-bold">{g.totalXp} XP</div>
        </div>
      </Card>

      {g.xpBreakdown && g.xpBreakdown.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">XP Breakdown by Activity</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {g.xpBreakdown.map((item) => (
              <Card key={item.key} className="p-4">
                <div className="text-xs text-slate-500">{item.label}</div>
                <div className="text-xl font-semibold mt-1">+{item.xp} XP</div>
                <div className="text-[11px] text-slate-400 mt-1">
                  {item.count} × {item.xpPerUnit} XP
                </div>
              </Card>
            ))}
          </div>
        </section>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold">Recent XP History</h2>
        {!g.xpHistory || g.xpHistory.length === 0 ? (
          <Card className="p-6 text-sm text-slate-500">
            Complete quizzes, flashcards, revisions, or upload documents to earn XP.
          </Card>
        ) : (
          <Card className="divide-y divide-slate-100 dark:divide-slate-800">
            {g.xpHistory.map((row) => (
              <div key={row.id} className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <Badge variant="brand">{row.type}</Badge>
                    <span className="text-sm font-medium truncate">{row.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">
                    {formatRelativeTime(row.createdAt)}
                  </div>
                </div>
                <span className="text-sm font-semibold text-emerald-600 dark:text-emerald-400 shrink-0">
                  +{row.xp} XP
                </span>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}
