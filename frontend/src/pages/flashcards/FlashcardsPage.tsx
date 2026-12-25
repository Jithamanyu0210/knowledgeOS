import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  FileText,
  Layers,
  Plus,
  RotateCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { aiApi, documentsApi, flashcardsApi, notesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DifficultyLevel, Flashcard, Note } from '../../types/api';
import { formatDate } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  PageHeader,
  Skeleton,
} from '../../components/ui/Primitives';
import { MarkdownView } from '../../components/common/MarkdownView';

export function FlashcardsPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [tab, setTab] = useState<'deck' | 'notes'>('deck');
  const [search, setSearch] = useState('');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);

  // Manual creation / edit modal
  const [createOpen, setCreateOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<Flashcard | null>(null);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [topic, setTopic] = useState('');

  // AI generation modal
  const [aiOpen, setAiOpen] = useState(false);
  const [aiDocId, setAiDocId] = useState('');
  const [aiNoteId, setAiNoteId] = useState('');
  const [aiTopic, setAiTopic] = useState('');
  const [aiCount, setAiCount] = useState(8);
  const [aiDifficulty, setAiDifficulty] = useState<DifficultyLevel>('medium');
  const [aiCoverage, setAiCoverage] = useState<'key_concepts' | 'comprehensive'>('comprehensive');

  // Last-Minute Notes state
  const [lmnDocId, setLmnDocId] = useState('');
  const [lmnTopic, setLmnTopic] = useState('');
  const [lmnQuery, setLmnQuery] = useState('');
  const [activeLmn, setActiveLmn] = useState<Note | null>(null);
  const [editingLmn, setEditingLmn] = useState(false);
  const [lmnDraftTitle, setLmnDraftTitle] = useState('');
  const [lmnDraftContent, setLmnDraftContent] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['flashcards'],
    queryFn: flashcardsApi.list,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['notes'],
    queryFn: () => notesApi.list(),
  });

  const lastMinuteNotes = useMemo(
    () => notes.filter((n) => n.tags.includes('last-minute-notes')),
    [notes]
  );

  const createMutation = useMutation({
    mutationFn: flashcardsApi.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setCreateOpen(false);
      setFront('');
      setBack('');
      setTopic('');
      toast('Flashcard created', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: { front: string; back: string; topic: string } }) =>
      flashcardsApi.update(id, patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      setEditingCard(null);
      toast('Flashcard updated', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const aiGenerateMutation = useMutation({
    mutationFn: () =>
      aiApi.generateFlashcards({
        topic: aiTopic.trim() || undefined,
        count: aiCount,
        difficulty: aiDifficulty,
        coverageMode: aiCoverage,
        documentIds: aiDocId ? [aiDocId] : [],
        noteIds: aiNoteId ? [aiNoteId] : [],
      }),
    onSuccess: (cards) => {
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setAiOpen(false);
      toast(`Generated ${cards.length} unique flashcards`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: 'easy' | 'difficult' }) =>
      flashcardsApi.review(id, rating),
    onSuccess: (_card, vars) => {
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast(`Marked as ${vars.rating}`, 'info');
      setFlipped(false);
      if (filteredCards.length > 1) {
        setCurrentIndex((i) => (i + 1) % filteredCards.length);
      }
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => flashcardsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
      setCurrentIndex(0);
      setFlipped(false);
      toast('Flashcard deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const lmnGenerateMutation = useMutation({
    mutationFn: () =>
      aiApi.generateLastMinuteNotes({
        topic: lmnTopic.trim() || undefined,
        query: lmnQuery.trim() || undefined,
        documentIds: lmnDocId ? [lmnDocId] : [],
        noteIds: [],
      }),
    onSuccess: (note) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setActiveLmn(note);
      setEditingLmn(false);
      toast('Last-Minute Notes generated!', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const lmnUpdateMutation = useMutation({
    mutationFn: () =>
      notesApi.update(activeLmn!.id, {
        title: lmnDraftTitle,
        content: lmnDraftContent,
      }),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setActiveLmn(updated);
      setEditingLmn(false);
      toast('Notes saved', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const lmnDeleteMutation = useMutation({
    mutationFn: (id: string) => notesApi.delete(id),
    onSuccess: (_d, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      if (activeLmn?.id === deletedId) {
        setActiveLmn(null);
        setEditingLmn(false);
      }
      toast('Last-Minute Notes deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const allCards = data?.flashcards ?? [];
  const filteredCards = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allCards;
    return allCards.filter(
      (c) =>
        c.front.toLowerCase().includes(q) ||
        c.back.toLowerCase().includes(q) ||
        c.topic.toLowerCase().includes(q)
    );
  }, [allCards, search]);

  const safeIndex = filteredCards.length > 0 ? currentIndex % filteredCards.length : 0;
  const activeCard = filteredCards[safeIndex];
  const completedDocs = documents.filter((d) => d.status === 'Completed');

  const handleCopyNote = (note: Note) => {
    navigator.clipboard.writeText(`${note.title}\n\n${note.content}`);
    setCopiedId(note.id);
    setTimeout(() => setCopiedId(null), 1500);
    toast('Copied to clipboard', 'info');
  };

  const handleDownloadTxt = (note: Note) => {
    const blob = new Blob([`${note.title}\n${'='.repeat(note.title.length)}\n\n${note.content}`], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${note.title.replace(/[^a-z0-9-_]+/gi, '_').slice(0, 60)}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Flashcard Studio"
        description="Active recall study deck, comprehensive AI generation, and Last-Minute Notes."
        stats={[
          { label: 'Cards', value: allCards.length, highlight: true },
          { label: 'Docs', value: completedDocs.length },
        ]}
        actions={
          <>
            <div className="inline-flex rounded-full border border-white/20 p-0.5 bg-white/10 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setTab('deck')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors ${
                  tab === 'deck'
                    ? 'bg-[#ffd84d] text-[#10182b]'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Study Deck ({allCards.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('notes')}
                className={`px-3.5 py-1.5 text-xs font-semibold rounded-full transition-colors ${
                  tab === 'notes'
                    ? 'bg-[#ffd84d] text-[#10182b]'
                    : 'text-white hover:bg-white/10'
                }`}
              >
                Last-Minute Notes ({lastMinuteNotes.length})
              </button>
            </div>

            {tab === 'deck' && (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-[#ffd84d]/70"
                  onClick={() => setAiOpen(true)}
                >
                  <Sparkles className="h-4 w-4" />
                  AI Generate
                </Button>
                <Button
                  variant="highlight"
                  size="sm"
                  onClick={() => {
                    setFront('');
                    setBack('');
                    setTopic('');
                    setCreateOpen(true);
                  }}
                >
                  <Plus className="h-4 w-4" />
                  New Card
                </Button>
              </>
            )}
          </>
        }
      />

      {tab === 'deck' ? (
        isLoading ? (
          <Skeleton className="h-72" />
        ) : allCards.length === 0 ? (
          <EmptyState
            icon={<Layers className="h-6 w-6" />}
            title="No flashcards yet"
            description="Create flashcards manually or generate a comprehensive deck from your documents with Gemini."
            action={
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setAiOpen(true)}>
                  <Sparkles className="h-4 w-4" /> AI Generate
                </Button>
                <Button size="sm" onClick={() => setCreateOpen(true)}>
                  <Plus className="h-4 w-4" /> Create Manually
                </Button>
              </div>
            }
          />
        ) : (
          <div className="space-y-4">
            <div className="relative max-w-md">
              <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setCurrentIndex(0);
                  setFlipped(false);
                }}
                placeholder="Search flashcards by question, answer, or topic..."
                className="pl-9"
              />
            </div>

            {filteredCards.length === 0 ? (
              <p className="text-sm text-slate-500">No flashcards match "{search}".</p>
            ) : (
              <div className="max-w-3xl mx-auto space-y-4">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    Card {safeIndex + 1} of {filteredCards.length}
                  </span>
                  {activeCard && <Badge variant="brand">{activeCard.topic}</Badge>}
                </div>

                {activeCard && (
                  <motion.div
                    key={`${activeCard.id}-${flipped ? 'back' : 'front'}`}
                    initial={{ rotateX: 90, opacity: 0.5 }}
                    animate={{ rotateX: 0, opacity: 1 }}
                    transition={{ duration: 0.25 }}
                    onClick={() => setFlipped((f) => !f)}
                    className="cursor-pointer rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm min-h-[280px] p-8 flex flex-col items-center justify-center text-center select-none"
                  >
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400 mb-3">
                      {flipped ? 'Answer (Back)' : 'Prompt (Front)'}
                    </span>
                    <p className="text-base sm:text-lg font-medium leading-relaxed max-w-xl">
                      {flipped ? activeCard.back : activeCard.front}
                    </p>
                    <span className="mt-6 text-xs text-slate-400 inline-flex items-center gap-1">
                      <RotateCw className="h-3 w-3" /> Click card to flip
                    </span>
                  </motion.div>
                )}

                {activeCard && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFlipped(false);
                          setCurrentIndex((i) => (i - 1 + filteredCards.length) % filteredCards.length);
                        }}
                      >
                        <ChevronLeft className="h-4 w-4" /> Prev
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setFlipped(false);
                          setCurrentIndex((i) => (i + 1) % filteredCards.length);
                        }}
                      >
                        Next <ChevronRight className="h-4 w-4" />
                      </Button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        className="border-amber-300 text-amber-700 dark:text-amber-300"
                        isLoading={reviewMutation.isPending}
                        onClick={() =>
                          reviewMutation.mutate({ id: activeCard.id, rating: 'difficult' })
                        }
                      >
                        Difficult
                      </Button>
                      <Button
                        size="sm"
                        isLoading={reviewMutation.isPending}
                        onClick={() =>
                          reviewMutation.mutate({ id: activeCard.id, rating: 'easy' })
                        }
                      >
                        Easy
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setEditingCard(activeCard);
                          setFront(activeCard.front);
                          setBack(activeCard.back);
                          setTopic(activeCard.topic);
                        }}
                        title="Edit flashcard"
                      >
                        <Edit3 className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() => deleteMutation.mutate(activeCard.id)}
                        title="Delete flashcard"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )
      ) : (
        /* Last-Minute Notes Tab */
        <div className="space-y-5">
          <Card className="p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-brand-600" />
              <h2 className="text-sm font-semibold">Generate Last-Minute Notes</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Source Document (optional)
                </label>
                <select
                  value={lmnDocId}
                  onChange={(e) => setLmnDocId(e.target.value)}
                  className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
                >
                  <option value="">None (use topic/question below)</option>
                  {completedDocs.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Topic (optional if document selected)
                </label>
                <Input
                  value={lmnTopic}
                  onChange={(e) => setLmnTopic(e.target.value)}
                  placeholder="e.g. DBMS Normalization"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Specific Question or Revision Query (optional)
              </label>
              <Input
                value={lmnQuery}
                onChange={(e) => setLmnQuery(e.target.value)}
                placeholder="e.g. Difference between process and thread, with comparison table"
              />
            </div>

            <Button
              size="sm"
              isLoading={lmnGenerateMutation.isPending}
              disabled={!lmnDocId && !lmnTopic.trim() && !lmnQuery.trim()}
              onClick={() => lmnGenerateMutation.mutate()}
            >
              <Sparkles className="h-4 w-4" />
              Generate Revision Sheet
            </Button>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <Card className="lg:col-span-4 p-4 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Saved Sheets ({lastMinuteNotes.length})
              </div>
              {lastMinuteNotes.length === 0 ? (
                <p className="text-xs text-slate-500">No Last-Minute Notes yet.</p>
              ) : (
                <div className="space-y-1.5 max-h-96 overflow-y-auto">
                  {lastMinuteNotes.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => {
                        setActiveLmn(n);
                        setEditingLmn(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-lg text-xs border transition-colors ${
                        activeLmn?.id === n.id
                          ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/50'
                          : 'border-slate-100 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <div className="font-medium truncate">{n.title}</div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        {formatDate(n.updatedAt)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </Card>

            <Card className="lg:col-span-8 p-5 min-h-[320px]">
              {!activeLmn ? (
                <EmptyState
                  icon={<FileText className="h-6 w-6" />}
                  title="Select or generate a revision sheet"
                  description="Generate concise exam-ready notes from any uploaded PDF, topic, or question."
                />
              ) : editingLmn ? (
                <div className="space-y-3">
                  <Input
                    value={lmnDraftTitle}
                    onChange={(e) => setLmnDraftTitle(e.target.value)}
                    placeholder="Sheet title"
                  />
                  <textarea
                    value={lmnDraftContent}
                    onChange={(e) => setLmnDraftContent(e.target.value)}
                    rows={14}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs font-mono"
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setEditingLmn(false)}>
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      isLoading={lmnUpdateMutation.isPending}
                      onClick={() => lmnUpdateMutation.mutate()}
                    >
                      Save Notes
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div>
                      <h3 className="text-base font-semibold">{activeLmn.title}</h3>
                      <p className="text-[11px] text-slate-400">
                        Updated {formatDate(activeLmn.updatedAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setLmnDraftTitle(activeLmn.title);
                          setLmnDraftContent(activeLmn.content);
                          setEditingLmn(true);
                        }}
                      >
                        <Edit3 className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleCopyNote(activeLmn)}>
                        {copiedId === activeLmn.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Copy
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => handleDownloadTxt(activeLmn)}>
                        <Download className="h-3.5 w-3.5" /> TXT
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-rose-600"
                        onClick={() => lmnDeleteMutation.mutate(activeLmn.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                  <MarkdownView content={activeLmn.content} />
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      {/* Manual Create / Edit Modal */}
      <Modal
        open={createOpen || Boolean(editingCard)}
        onClose={() => {
          setCreateOpen(false);
          setEditingCard(null);
        }}
        title={editingCard ? 'Edit Flashcard' : 'Create Flashcard'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (editingCard) {
              updateMutation.mutate({ id: editingCard.id, patch: { front, back, topic } });
            } else {
              createMutation.mutate({ front, back, topic });
            }
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Topic</label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              required
              placeholder="e.g. Neural Networks"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Front (Question)</label>
            <textarea
              value={front}
              onChange={(e) => setFront(e.target.value)}
              rows={3}
              required
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Back (Answer)</label>
            <textarea
              value={back}
              onChange={(e) => setBack(e.target.value)}
              rows={3}
              required
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-2.5 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setCreateOpen(false);
                setEditingCard(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {editingCard ? 'Save Changes' : 'Create Flashcard'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* AI Generate Modal */}
      <Modal open={aiOpen} onClose={() => setAiOpen(false)} title="Generate Flashcards with AI">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            aiGenerateMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Source Document (optional)</label>
            <select
              value={aiDocId}
              onChange={(e) => setAiDocId(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">None selected</option>
              {completedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Source Note (optional)</label>
            <select
              value={aiNoteId}
              onChange={(e) => setAiNoteId(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">None selected</option>
              {notes.map((n) => (
                <option key={n.id} value={n.id}>
                  {n.title}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Difficulty</label>
              <select
                value={aiDifficulty}
                onChange={(e) => setAiDifficulty(e.target.value as DifficultyLevel)}
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Coverage</label>
              <select
                value={aiCoverage}
                onChange={(e) =>
                  setAiCoverage(e.target.value as 'key_concepts' | 'comprehensive')
                }
                className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
              >
                <option value="comprehensive">Comprehensive</option>
                <option value="key_concepts">Key Concepts Only</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Topic Focus</label>
              <Input
                value={aiTopic}
                onChange={(e) => setAiTopic(e.target.value)}
                placeholder="Optional"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Count (1–30)</label>
              <Input
                type="number"
                min={1}
                max={30}
                value={aiCount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) {
                    setAiCount(Math.max(1, Math.min(30, val)));
                  }
                }}
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-slate-500 mr-1">Presets:</span>
            {[5, 10, 15, 20, 25, 30].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setAiCount(n)}
                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                  aiCount === n
                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-medium'
                    : 'border-slate-200 dark:border-slate-700 hover:border-brand-400'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setAiOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={!aiDocId && !aiNoteId}
              isLoading={aiGenerateMutation.isPending}
            >
              Generate Deck
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
