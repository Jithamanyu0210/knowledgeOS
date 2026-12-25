import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarClock,
  FileQuestion,
  FileText,
  History,
  Layers,
  MessageSquare,
  Network,
  StickyNote,
  Upload,
} from 'lucide-react';
import { featuresApi } from '../../services/api';
import { formatDate, formatRelativeTime } from '../../utils/format';
import { Badge, Card, EmptyState, PageHeader, Skeleton } from '../../components/ui/Primitives';

const EVENT_META: Record<
  string,
  { label: string; to: string; icon: typeof FileText; color: string }
> = {
  document_uploaded: {
    label: 'Upload',
    to: '/knowledge',
    icon: Upload,
    color: 'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
  },
  document_processed: {
    label: 'Processed',
    to: '/knowledge',
    icon: FileText,
    color: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  },
  note_created: {
    label: 'Note / Milestone',
    to: '/notes',
    icon: StickyNote,
    color: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
  },
  chat_message: {
    label: 'AI Chat',
    to: '/assistant',
    icon: MessageSquare,
    color: 'bg-brand-50 text-brand-600 dark:bg-brand-950/60 dark:text-brand-400',
  },
  quiz_completed: {
    label: 'Quiz',
    to: '/quizzes',
    icon: FileQuestion,
    color: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400',
  },
  flashcard_reviewed: {
    label: 'Flashcard',
    to: '/flashcards',
    icon: Layers,
    color: 'bg-pink-50 text-pink-600 dark:bg-pink-950/60 dark:text-pink-400',
  },
  revision_completed: {
    label: 'Revision / Focus',
    to: '/revision',
    icon: CalendarClock,
    color: 'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400',
  },
  concepts_extracted: {
    label: 'Graph',
    to: '/graph',
    icon: Network,
    color: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
  },
};

export function TimelinePage() {
  const [range, setRange] = useState<'all' | 'daily' | 'weekly' | 'monthly'>('all');
  const [typeFilter, setTypeFilter] = useState('');

  const { data: events = [], isLoading } = useQuery({
    queryKey: ['timeline', range, typeFilter],
    queryFn: () => featuresApi.timeline({ range, type: typeFilter || undefined }),
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <PageHeader
        title="Learning Journey"
        description="Chronological record of every document, note, quiz, flashcard, and focus milestone."
        stats={[
          { label: 'Events', value: events.length, highlight: true },
          { label: 'Range', value: range === 'all' ? 'All' : range === 'daily' ? 'Today' : range === 'weekly' ? '7d' : '30d' },
        ]}
      />

      <div className="rounded-2xl p-4 kos-studio flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-[var(--kos-border)] p-1 bg-[var(--kos-surface)] text-xs">
          {(
            [
              { value: 'all', label: 'All Time' },
              { value: 'daily', label: 'Today' },
              { value: 'weekly', label: '7 Days' },
              { value: 'monthly', label: '30 Days' },
            ] as const
          ).map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => setRange(r.value)}
              className={`px-3.5 py-1.5 rounded-full font-semibold transition-colors ${
                range === r.value
                  ? 'bg-[#315fe8] text-white shadow-sm'
                  : 'text-[var(--kos-muted)] hover:text-[var(--kos-text)]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface)] px-3.5 text-xs font-medium"
        >
          <option value="">All Categories</option>
          {Object.entries(EVENT_META).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>
      </div>

      {isLoading ? (
        <Skeleton className="h-64" />
      ) : events.length === 0 ? (
        <EmptyState
          icon={<History className="h-6 w-6" />}
          title="Your learning journey starts here"
          description="Upload documents, complete quizzes, review flashcards, or start a focus session to record events."
        />
      ) : (
        <div className="relative pl-8 border-l-2 border-[#315fe8]/40 space-y-4">
          {events.map((evt) => {
            const meta = EVENT_META[evt.type] || EVENT_META.note_created;
            const Icon = meta.icon;
            return (
              <div key={evt.id} className="relative">
                <span className="absolute -left-[45px] top-3.5 h-7 w-7 rounded-full flex items-center justify-center bg-[#10182b] text-[#ffd84d] ring-4 ring-[var(--kos-bg)] border border-[#315fe8]/40 shadow-sm">
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <Link to={meta.to}>
                  <Card className="p-4 hover:-translate-y-0.5 hover:border-[#315fe8] hover:shadow-lift">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Badge variant="brand">{meta.label}</Badge>
                        <span className="text-sm font-semibold truncate">{evt.title}</span>
                      </div>
                      <span className="font-mono text-[10px] px-2.5 py-0.5 rounded-full bg-[var(--kos-surface-muted)] border border-[var(--kos-border)] text-[var(--kos-muted)] shrink-0">
                        {formatRelativeTime(evt.createdAt)} · {formatDate(evt.createdAt)}
                      </span>
                    </div>
                  </Card>
                </Link>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
