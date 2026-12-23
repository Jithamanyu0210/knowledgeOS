import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Trophy } from 'lucide-react';
import { analyticsApi } from '../../services/api';
import { Badge, Card, PageHeader, Skeleton } from '../../components/ui/Primitives';

export function LevelsPage() {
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
  const pct = Math.min(100, Math.round((g.xpInCurrentLevel / Math.max(1, g.xpForNextLevel)) * 100));
  const remaining = Math.max(0, g.xpForNextLevel - g.xpInCurrentLevel);

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader title="Levels" />

      <Card className="p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-2xl bg-brand-600 text-white flex items-center justify-center shadow-sm">
              <Trophy className="h-7 w-7" />
            </div>
            <div>
              <div className="text-xs uppercase tracking-wider text-slate-500 font-semibold">
                Current Level
              </div>
              <div className="text-2xl font-bold">
                Level {g.level}
                {g.levelTitle ? (
                  <span className="text-base font-medium text-brand-600 dark:text-brand-400 ml-2">
                    {g.levelTitle}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          <div className="text-right">
            <div className="text-xs text-slate-500">Current XP</div>
            <div className="text-xl font-semibold">{g.totalXp} XP</div>
          </div>
        </div>

        <div className="space-y-1.5 pt-2">
          <div className="flex justify-between text-xs text-slate-600 dark:text-slate-300">
            <span>
              {g.xpInCurrentLevel} / {g.xpForNextLevel} XP to Level {g.level + 1}
            </span>
            <span>{remaining} XP remaining</span>
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-brand-600 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </Card>

      {g.levelMilestones && g.levelMilestones.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-semibold">Level Milestones</h2>
          <div className="space-y-2.5">
            {g.levelMilestones.map((m) => {
              const isCurrent = m.level === g.level;
              return (
                <Card
                  key={m.level}
                  className={`p-4 flex items-center justify-between gap-3 ${
                    isCurrent ? 'border-brand-400 dark:border-brand-600 bg-brand-50/40 dark:bg-brand-950/30' : ''
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className={`h-9 w-9 rounded-lg flex items-center justify-center text-sm font-bold ${
                        m.reached
                          ? 'bg-brand-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-400'
                      }`}
                    >
                      {m.level}
                    </div>
                    <div>
                      <div className="text-sm font-semibold">{m.title}</div>
                      <div className="text-xs text-slate-500">
                        {m.minXp} – {m.maxXp} XP
                      </div>
                    </div>
                  </div>
                  {isCurrent ? (
                    <Badge variant="brand">Current</Badge>
                  ) : m.reached ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      <CheckCircle2 className="h-4 w-4" /> Reached
                    </span>
                  ) : (
                    <Badge variant="neutral">Locked</Badge>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
