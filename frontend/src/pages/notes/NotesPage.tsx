import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Pin,
  PinOff,
  Plus,
  Search,
  StickyNote,
  Tag,
  Trash2,
} from 'lucide-react';
import { documentsApi, notesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Note } from '../../types/api';
import { formatRelativeTime } from '../../utils/format';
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

export function NotesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [search, setSearch] = useState('');
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);

  // Editor state
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [linkedDocIds, setLinkedDocIds] = useState<string[]>([]);

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ['notes'],
    queryFn: () => notesApi.list(),
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const createMutation = useMutation({
    mutationFn: notesApi.create,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setIsCreating(false);
      setSelectedNote(created);
      toast('Note created', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Note> }) =>
      notesApi.update(id, patch),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      setSelectedNote(updated);
      toast('Note saved', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => notesApi.delete(id),
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['notes'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      if (selectedNote?.id === deletedId) setSelectedNote(null);
      toast('Note deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const openEditor = (note?: Note) => {
    if (note) {
      setIsCreating(false);
      setSelectedNote(note);
      setTitle(note.title);
      setContent(note.content);
      setTagsInput(note.tags.join(', '));
      setIsPinned(note.isPinned);
      setLinkedDocIds(note.linkedDocumentIds);
    } else {
      setIsCreating(true);
      setSelectedNote(null);
      setTitle('');
      setContent('');
      setTagsInput('');
      setIsPinned(false);
      setLinkedDocIds([]);
    }
    setPreviewMode(false);
  };

  const filtered = useMemo(() => {
    if (!search.trim()) return notes;
    const q = search.toLowerCase();
    return notes.filter(
      (n) =>
        n.title.toLowerCase().includes(q) ||
        n.content.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [notes, search]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (isCreating) {
      createMutation.mutate({
        title,
        content,
        tags,
        isPinned,
        linkedDocumentIds: linkedDocIds,
      });
    } else if (selectedNote) {
      updateMutation.mutate({
        id: selectedNote.id,
        patch: { title, content, tags, isPinned, linkedDocumentIds: linkedDocIds },
      });
    }
  };

  const toggleLinkedDoc = (docId: string) => {
    setLinkedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Notes"
        description="Write structured Markdown notes, tag topics, pin key references, and link to documents."
        stats={[
          { label: 'Notes', value: notes.length, highlight: true },
          { label: 'Pinned', value: notes.filter((n) => n.isPinned).length },
        ]}
        actions={
          <Button size="md" variant="highlight" onClick={() => openEditor()}>
            <Plus className="h-4 w-4" />
            New Note
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Notes List */}
        <div className="lg:col-span-5 space-y-3">
          <div className="relative">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes or tags..."
              className="pl-9"
            />
          </div>

          {isLoading ? (
            <Skeleton className="h-64" />
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={<StickyNote className="h-6 w-6" />}
              title="No notes yet"
              description="Create your first Markdown study note."
              action={
                <Button size="sm" onClick={() => openEditor()}>
                  <Plus className="h-4 w-4" />
                  Create Note
                </Button>
              }
            />
          ) : (
            <div className="space-y-2.5">
              {filtered.map((note) => (
                <Card
                  key={note.id}
                  onClick={() => openEditor(note)}
                  className={`p-4 cursor-pointer transition-colors ${
                    selectedNote?.id === note.id
                      ? 'border-brand-500 ring-1 ring-brand-500/30'
                      : 'hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-semibold text-sm truncate flex items-center gap-1.5">
                      {note.isPinned && <Pin className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                      <span className="truncate">{note.title}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 shrink-0">
                      {formatRelativeTime(note.updatedAt)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 line-clamp-2">
                    {note.content}
                  </p>
                  {(note.tags.length > 0 || note.linkedDocumentIds.length > 0) && (
                    <div className="flex flex-wrap gap-1.5 mt-2.5">
                      {note.tags.map((t) => (
                        <Badge key={t}>
                          <Tag className="h-3 w-3 mr-1" />
                          {t}
                        </Badge>
                      ))}
                      {note.linkedDocumentIds.length > 0 && (
                        <Badge variant="brand">
                          <FileText className="h-3 w-3 mr-1" />
                          {note.linkedDocumentIds.length} doc(s)
                        </Badge>
                      )}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Note Editor / Preview */}
        <Card className="lg:col-span-7 p-5">
          {!isCreating && !selectedNote ? (
            <EmptyState
              icon={<StickyNote className="h-6 w-6" />}
              title="Select a note or create a new one"
              description="Supports GitHub-flavored Markdown, tags, pinning, and document links."
            />
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">
                  {isCreating ? 'New Note' : 'Edit Note'}
                </h2>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPreviewMode((p) => !p)}
                  >
                    {previewMode ? 'Edit Markdown' : 'Preview'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={isPinned ? 'secondary' : 'ghost'}
                    onClick={() => setIsPinned((p) => !p)}
                    title={isPinned ? 'Unpin note' : 'Pin note'}
                  >
                    {isPinned ? <Pin className="h-4 w-4 text-amber-500" /> : <PinOff className="h-4 w-4" />}
                  </Button>
                  {selectedNote && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={() => deleteMutation.mutate(selectedNote.id)}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  )}
                </div>
              </div>

              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note title..."
                required
              />

              {previewMode ? (
                <div className="min-h-[240px] rounded-xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/50 dark:bg-slate-950/50">
                  <MarkdownView content={content || '*Nothing to preview*'} />
                </div>
              ) : (
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={11}
                  placeholder="Write your note in Markdown..."
                  required
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-brand-500/40"
                />
              )}

              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Tags (comma-separated)
                </label>
                <Input
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  placeholder="biology, summary, lecture-3"
                />
              </div>

              {documents.length > 0 && (
                <div>
                  <label className="block text-xs font-medium text-slate-500 mb-1.5">
                    Link to Documents
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {documents.map((d) => {
                      const active = linkedDocIds.includes(d.id);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => toggleLinkedDoc(d.id)}
                          className={`text-xs px-2.5 py-1 rounded-lg border transition-colors ${
                            active
                              ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                              : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          {d.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button
                  type="submit"
                  isLoading={createMutation.isPending || updateMutation.isPending}
                >
                  {isCreating ? 'Create Note' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
