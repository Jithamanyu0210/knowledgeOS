import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FileText, History, Loader2, Search, StickyNote } from 'lucide-react';
import { searchApi } from '../../services/api';
import { SemanticSearchResult } from '../../types/api';
import { Badge, Button, Input, Modal } from '../ui/Primitives';

export function SemanticSearchModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<SemanticSearchResult[]>([]);
  const [history, setHistory] = useState<
    Array<{ id: string; query: string; resultCount: number; createdAt: string }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    searchApi
      .semantic('')
      .then((res) => setHistory(res.history))
      .catch(() => undefined);
  }, [open]);

  const handleSearch = async (searchQuery?: string) => {
    const q = (searchQuery ?? query).trim();
    if (!q) return;
    setQuery(q);
    setLoading(true);
    setError(null);
    try {
      const res = await searchApi.semantic(q);
      setResults(res.results);
      setHistory(res.history);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Semantic search failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} title="Semantic Knowledge Search" maxWidth="max-w-2xl">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void handleSearch();
        }}
        className="flex gap-2 mb-4"
      >
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
          <Input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by meaning across documents and notes..."
            className="pl-9"
          />
        </div>
        <Button type="submit" isLoading={loading}>
          Search
        </Button>
      </form>

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 mb-3">{error}</p>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-10 text-sm text-slate-500 gap-2">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Computing embeddings and ranking matches...</span>
        </div>
      ) : results.length > 0 ? (
        <div className="space-y-2.5">
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onClose();
                navigate(item.sourceType === 'document' ? '/knowledge' : '/notes');
              }}
              className="w-full text-left p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-brand-300 dark:hover:border-brand-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <div className="flex items-center gap-2 min-w-0">
                  {item.sourceType === 'document' ? (
                    <FileText className="h-4 w-4 text-brand-600 shrink-0" />
                  ) : (
                    <StickyNote className="h-4 w-4 text-amber-500 shrink-0" />
                  )}
                  <span className="font-medium text-sm text-slate-900 dark:text-slate-100 truncate">
                    {item.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {item.pageNumber && <Badge>p.{item.pageNumber}</Badge>}
                  <Badge variant="brand">{Math.round(item.score * 100)}% match</Badge>
                </div>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                {item.excerpt}
              </p>
            </button>
          ))}
        </div>
      ) : query.trim() ? (
        <p className="text-sm text-slate-500 text-center py-8">
          No semantic matches found above threshold. Try uploading more documents or broadening your query.
        </p>
      ) : history.length > 0 ? (
        <div>
          <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500 mb-2">
            <History className="h-3.5 w-3.5" />
            <span>Recent Searches</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {history.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => void handleSearch(h.query)}
                className="text-xs px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
              >
                {h.query} ({h.resultCount})
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-xs text-slate-500 text-center py-6">
          Enter a concept, question, or phrase to search semantically across your indexed knowledge.
        </p>
      )}
    </Modal>
  );
}
