import React, { useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Download,
  Edit3,
  Eye,
  FileText,
  Folder,
  GitCompare,
  Network,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Upload,
} from 'lucide-react';
import { aiApi, documentsApi, featuresApi, flashcardsApi, notesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  DocumentRecord,
  SummaryDetailLevel,
  SummaryEnhancementMode,
  SummaryFormat,
  SummaryMode,
} from '../../types/api';
import { formatBytes, formatDate } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Skeleton,
} from '../../components/ui/Primitives';
import { MarkdownView } from '../../components/common/MarkdownView';

export function KnowledgePage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [search, setSearch] = useState('');
  const [collectionFilter, setCollectionFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'title' | 'size' | 'pages'>('newest');

  // Upload metadata
  const [collection, setCollection] = useState('General');
  const [folder, setFolder] = useState('Root');
  const [tagsInput, setTagsInput] = useState('');

  // Modals
  const [previewDocId, setPreviewDocId] = useState<string | null>(null);
  const [modalTab, setModalTab] = useState<'summaries' | 'coverage' | 'extracted' | 'highlights' | 'marks_qa'>('summaries');
  const [qaQuestion, setQaQuestion] = useState('');
  const [qaMarks, setQaMarks] = useState<number>(5);
  const [qaAnswer, setQaAnswer] = useState<string | null>(null);
  const [qaLoading, setQaLoading] = useState(false);
  const [activeSummaryMode, setActiveSummaryMode] = useState<SummaryMode>('detailed');
  const [summaryFormat, setSummaryFormat] = useState<SummaryFormat>('detailed_notes');
  const [summaryDetail, setSummaryDetail] = useState<SummaryDetailLevel>('detailed');
  const [enhancementMode, setEnhancementMode] = useState<SummaryEnhancementMode>('source_only');
  const [summaryLang, setSummaryLang] = useState('auto');
  const [includeSections, setIncludeSections] = useState<string[]>([
    'Definitions',
    'Explanations',
    'Examples',
    'Formulas',
    'Exam Questions',
  ]);
  const [editingSummary, setEditingSummary] = useState(false);
  const [summaryDraft, setSummaryDraft] = useState('');
  const [downloadingPdf, setDownloadingPdf] = useState(false);
  const [highlightText, setHighlightText] = useState('');
  const [highlightColor, setHighlightColor] = useState<'yellow' | 'green' | 'blue' | 'pink'>('yellow');
  const [highlightNote, setHighlightNote] = useState('');
  const [highlightAiResult, setHighlightAiResult] = useState<string | null>(null);
  const [renameDoc, setRenameDoc] = useState<DocumentRecord | null>(null);
  const [renameTitle, setRenameTitle] = useState('');
  const [renameTags, setRenameTags] = useState('');
  const [renameCollection, setRenameCollection] = useState('');
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [compareResult, setCompareResult] = useState<{
    comparisonMarkdown: string;
    similarities: string[];
    differences: string[];
  } | null>(null);

  const { data: documents = [], isLoading } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const { data: previewData, isLoading: previewLoading } = useQuery({
    queryKey: ['document', previewDocId],
    queryFn: () => documentsApi.getById(previewDocId!),
    enabled: Boolean(previewDocId),
  });

  const { data: docHighlights = [] } = useQuery({
    queryKey: ['highlights', previewDocId],
    queryFn: () => featuresApi.listHighlights({ documentId: previewDocId! }),
    enabled: Boolean(previewDocId),
  });

  const addHighlightMutation = useMutation({
    mutationFn: () =>
      featuresApi.createHighlight({
        documentId: previewDocId!,
        selectedText: highlightText.trim(),
        color: highlightColor,
        annotation: highlightNote.trim(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['highlights', previewDocId] });
      queryClient.invalidateQueries({ queryKey: ['timeline'] });
      setHighlightText('');
      setHighlightNote('');
      toast('Highlight saved', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteHighlightMutation = useMutation({
    mutationFn: (id: string) => featuresApi.deleteHighlight(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['highlights', previewDocId] });
      toast('Highlight deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const uploadMutation = useMutation({
    mutationFn: (files: File[]) =>
      documentsApi.uploadWithWarnings(files, { collection, folder, tags: tagsInput }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast(`Uploaded and processed ${res.documents.length} document(s)`, 'success');
      if (res.warnings.length > 0) {
        toast(res.warnings[0], 'info');
      }
      setTagsInput('');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const retryMutation = useMutation({
    mutationFn: (id: string) => documentsApi.retry(id),
    onSuccess: (doc) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['document', doc.id] });
      toast(
        doc.status === 'Completed'
          ? `Reprocessed "${doc.title}" (${doc.processedPages ?? doc.pageCount}/${doc.pageCount} pages)`
          : doc.errorMessage || 'Reprocessing failed',
        doc.status === 'Completed' ? 'success' : 'error'
      );
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      patch: Partial<Pick<DocumentRecord, 'title' | 'tags' | 'collection' | 'folder'>>;
    }) => documentsApi.update(payload.id, payload.patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      setRenameDoc(null);
      toast('Document updated', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => documentsApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      toast('Document deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const summaryModes: Array<{ value: SummaryMode; label: string }> = [
    { value: 'quick', label: 'Quick Summary' },
    { value: 'detailed', label: 'Detailed Summary' },
    { value: 'exam_prep', label: 'Exam Prep' },
    { value: 'chapter_wise', label: 'Chapter-wise' },
    { value: 'complete_notes', label: 'Complete Notes' },
    { value: 'custom', label: 'Custom' },
  ];

  const summarizeMutation = useMutation({
    mutationFn: ({ docId, mode }: { docId: string; mode: SummaryMode }) =>
      aiApi.summarize(docId, mode, {
        format: mode === 'custom' ? summaryFormat : undefined,
        detailLevel: summaryDetail,
        enhancementMode,
        includeSections: mode === 'custom' ? includeSections : undefined,
        outputLanguage: summaryLang,
      }),
    onSuccess: (res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['document', vars.docId] });
      setActiveSummaryMode(vars.mode);
      setEditingSummary(false);
      toast(`${summaryModes.find((m) => m.value === res.mode)?.label || 'Summary'} generated`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const saveSummaryMutation = useMutation({
    mutationFn: ({ docId, mode, content }: { docId: string; mode: SummaryMode; content: string }) =>
      documentsApi.updateSummary(docId, { mode, content }),
    onSuccess: (_res, vars) => {
      queryClient.invalidateQueries({ queryKey: ['documents'] });
      queryClient.invalidateQueries({ queryKey: ['document', vars.docId] });
      setEditingSummary(false);
      toast('Summary saved', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const extractConceptsMutation = useMutation({
    mutationFn: (docId: string) => aiApi.extractConcepts(docId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast(`Extracted ${res.nodesAdded} concepts & ${res.edgesAdded} relationships`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const compareMutation = useMutation({
    mutationFn: () => aiApi.compareDocuments({ documentIdA: compareA, documentIdB: compareB }),
    onSuccess: (res) => setCompareResult(res),
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const collections = useMemo(() => {
    const set = new Set(['All', ...documents.map((d) => d.collection)]);
    return Array.from(set);
  }, [documents]);

  const filtered = useMemo(() => {
    const list = documents.filter((d) => {
      if (collectionFilter !== 'All' && d.collection !== collectionFilter) return false;
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const match =
          d.title.toLowerCase().includes(q) ||
          d.originalName.toLowerCase().includes(q) ||
          d.tags.some((t) => t.toLowerCase().includes(q));
        if (!match) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'oldest') return a.createdAt.localeCompare(b.createdAt);
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'size') return b.sizeBytes - a.sizeBytes;
      if (sortBy === 'pages') return b.pageCount - a.pageCount;
      return b.createdAt.localeCompare(a.createdAt);
    });
  }, [documents, collectionFilter, statusFilter, search, sortBy]);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    uploadMutation.mutate(Array.from(files));
  };

  const totalPages = useMemo(
    () => documents.reduce((sum, d) => sum + (d.pageCount || 0), 0),
    [documents]
  );
  const totalChunks = useMemo(
    () => documents.reduce((sum, d) => sum + (d.chunkCount || 0), 0),
    [documents]
  );
  const summarizedCount = useMemo(
    () => documents.filter((d) => Object.keys(d.summaries ?? {}).length > 0).length,
    [documents]
  );

  return (
    <div className="space-y-6">
      {/* Daybreak Deep-Navy Editorial Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#10182b] via-[#172b59] to-[#2647ab] text-white p-6 sm:p-8 shadow-soft border border-[#315fe8]/30">
        <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 rounded-full bg-[#ffd84d]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-12 h-52 w-52 rounded-full bg-[#315fe8]/35 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight leading-[1.22]">
            My <span className="kos-highlight">Knowledge</span>
          </h1>

          <div className="flex flex-wrap items-center gap-3">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-4 py-2.5">
                <div className="font-mono text-lg font-bold text-[#ffd84d] tabular-nums">
                  {documents.length}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#cbd5e1]">Docs</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-4 py-2.5">
                <div className="font-mono text-lg font-bold text-white tabular-nums">
                  {totalPages}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#cbd5e1]">Pages</div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-4 py-2.5">
                <div className="font-mono text-lg font-bold text-white tabular-nums">
                  {summarizedCount}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#cbd5e1]">Notes</div>
              </div>
            </div>

            <Button
              variant="highlight"
              size="md"
              disabled={documents.filter((d) => d.status === 'Completed').length < 2}
              onClick={() => {
                setCompareResult(null);
                setCompareOpen(true);
              }}
            >
              <GitCompare className="h-4 w-4" />
              Compare Docs
            </Button>
          </div>
        </div>
        <div className="sr-only">{totalChunks} chunks indexed</div>
      </div>

      {/* Tactile Upload Studio */}
      <div
        className={`rounded-2xl p-6 border-2 border-dashed transition-all ${
          isDragging
            ? 'border-[#315fe8] bg-[#eef3ff] dark:bg-[#172b59]/50 scale-[1.005]'
            : 'border-[#315fe8]/35 bg-[#eef3ff]/45 dark:bg-[#172b59]/20 hover:border-[#315fe8]/60'
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-5">
          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#172b59] dark:text-[#cbd5e1] mb-1.5">
              Collection
            </label>
            <Input value={collection} onChange={(e) => setCollection(e.target.value)} placeholder="e.g. Machine Learning" />
          </div>
          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#172b59] dark:text-[#cbd5e1] mb-1.5">
              Folder
            </label>
            <Input value={folder} onChange={(e) => setFolder(e.target.value)} placeholder="e.g. Week 1" />
          </div>
          <div>
            <label className="block font-mono text-[11px] font-semibold uppercase tracking-wider text-[#172b59] dark:text-[#cbd5e1] mb-1.5">
              Tags (comma-separated)
            </label>
            <Input value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} placeholder="rag, notes, exam" />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-3 border-t border-[#315fe8]/15">
          <div className="flex items-center gap-3.5">
            <div className="h-11 w-11 rounded-2xl bg-[#315fe8] text-white flex items-center justify-center shrink-0 shadow-sm ring-4 ring-[#ffd84d]/55">
              <Upload className="h-5 w-5" />
            </div>
            <div>
              <div className="font-display text-base font-bold text-[var(--kos-text)]">
                Drag and drop files here, or browse from your computer
              </div>
            </div>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.txt,.md,.jpg,.jpeg,.png,.webp"
              className="hidden"
              onChange={(e) => {
                handleFiles(e.target.files);
                e.target.value = '';
              }}
            />
            <Button
              size="md"
              isLoading={uploadMutation.isPending}
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" />
              Select Files
            </Button>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-[#315fe8] absolute left-3.5 top-3" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter documents by title, filename, or tag..."
            className="pl-10"
          />
        </div>
        <select
          value={collectionFilter}
          onChange={(e) => setCollectionFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface)] px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#315fe8]/30 focus:border-[#315fe8] transition-colors"
        >
          {collections.map((c) => (
            <option key={c} value={c}>
              Collection: {c}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface)] px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#315fe8]/30 focus:border-[#315fe8] transition-colors"
        >
          {['All', 'Completed', 'Processing', 'Uploaded', 'Failed'].map((s) => (
            <option key={s} value={s}>
              Status: {s}
            </option>
          ))}
        </select>
        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(e.target.value as 'newest' | 'oldest' | 'title' | 'size' | 'pages')
          }
          className="h-10 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface)] px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#315fe8]/30 focus:border-[#315fe8] transition-colors"
          aria-label="Sort documents"
        >
          <option value="newest">Sort: Newest</option>
          <option value="oldest">Sort: Oldest</option>
          <option value="title">Sort: Title A–Z</option>
          <option value="size">Sort: Size</option>
          <option value="pages">Sort: Pages</option>
        </select>
      </div>

      {/* Document List */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-36" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-6 w-6" />}
          title="No documents found"
          description="Upload documents above or adjust your search and collection filters."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((doc) => {
            const summaryCount = Object.keys(doc.summaries ?? {}).length;
            const extLabel = doc.extension.replace('.', '').toUpperCase() || 'DOC';
            return (
              <Card
                key={doc.id}
                className="group relative overflow-hidden p-5 flex flex-col justify-between gap-4 border-t-[3px] border-t-[#315fe8] hover:-translate-y-0.5 hover:border-[#315fe8] hover:shadow-lift"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="h-10 w-10 rounded-xl bg-[#10182b] text-[#ffd84d] dark:bg-[#172b59] flex flex-col items-center justify-center shrink-0 font-mono text-[10px] font-bold tracking-tight ring-2 ring-[#315fe8]/25">
                        {extLabel.slice(0, 4)}
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-base text-[var(--kos-text)] truncate group-hover:text-[#315fe8] transition-colors">
                          {doc.title}
                        </h3>
                        <p className="text-xs text-[var(--kos-muted)] truncate mt-0.5">
                          {doc.originalName} &middot; {formatBytes(doc.sizeBytes)} &middot;{' '}
                          {formatDate(doc.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        doc.status === 'Completed'
                          ? 'success'
                          : doc.status === 'Failed'
                          ? 'danger'
                          : 'warning'
                      }
                    >
                      {doc.status}
                    </Badge>
                  </div>

                  {doc.errorMessage && (
                    <p className="text-xs text-rose-600 mt-2">{doc.errorMessage}</p>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 mt-3.5">
                    <Badge variant="brand">
                      <Folder className="h-3 w-3 mr-1" />
                      {doc.collection} / {doc.folder}
                    </Badge>
                    <Badge>
                      {doc.pageCount} {doc.pageCount === 1 ? 'page' : 'pages'}
                    </Badge>
                    <Badge>{doc.chunkCount} chunks</Badge>
                    {summaryCount > 0 && (
                      <Badge variant="yellow">
                        <Sparkles className="h-3 w-3 mr-1" />
                        {summaryCount} {summaryCount === 1 ? 'summary' : 'summaries'}
                      </Badge>
                    )}
                    {doc.tags.map((tag) => (
                      <Badge key={tag}>
                        <Tag className="h-3 w-3 mr-1" />
                        {tag}
                      </Badge>
                    ))}
                  </div>

                  {doc.extractedTextPreview && (
                    <p className="text-xs text-[var(--kos-muted)] mt-3 line-clamp-2 leading-relaxed">
                      {doc.extractedTextPreview}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[var(--kos-border)]">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setPreviewDocId(doc.id);
                    setModalTab('extracted');
                  }}
                >
                  <Eye className="h-3.5 w-3.5" />
                  Preview
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={doc.status !== 'Completed'}
                  isLoading={
                    summarizeMutation.isPending && summarizeMutation.variables?.docId === doc.id
                  }
                  onClick={() => {
                    setPreviewDocId(doc.id);
                    setModalTab('summaries');
                    setEditingSummary(false);
                    if (!doc.summaries?.[activeSummaryMode]) {
                      summarizeMutation.mutate({ docId: doc.id, mode: activeSummaryMode });
                    }
                  }}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Summaries
                </Button>
                {doc.status === 'Failed' && (
                  <Button
                    size="sm"
                    variant="outline"
                    isLoading={retryMutation.isPending && retryMutation.variables === doc.id}
                    onClick={() => retryMutation.mutate(doc.id)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  disabled={doc.status !== 'Completed'}
                  isLoading={
                    extractConceptsMutation.isPending &&
                    extractConceptsMutation.variables === doc.id
                  }
                  onClick={() => extractConceptsMutation.mutate(doc.id)}
                >
                  <Network className="h-3.5 w-3.5" />
                  Graph
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setRenameDoc(doc);
                    setRenameTitle(doc.title);
                    setRenameCollection(doc.collection);
                    setRenameTags(doc.tags.join(', '));
                  }}
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </Button>
                <a
                  href={documentsApi.getDownloadUrl(doc.id)}
                  className="inline-flex items-center justify-center h-8 px-2.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  title="Download original file"
                >
                  <Download className="h-3.5 w-3.5" />
                </a>
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-rose-600 hover:text-rose-700 ml-auto"
                  onClick={() => deleteMutation.mutate(doc.id)}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              </div>
            </Card>
            );
          })}
        </div>
      )}

      {/* Preview & Summaries Modal */}
      <Modal
        open={Boolean(previewDocId)}
        onClose={() => {
          setPreviewDocId(null);
          setEditingSummary(false);
          setQaAnswer(null);
        }}
        title={previewData?.document.title || 'Document Preview & Summaries'}
        maxWidth="max-w-5xl"
      >
        {previewLoading ? (
          <Skeleton className="h-64" />
        ) : previewData ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="brand">{previewData.document.extension.toUpperCase()}</Badge>
                <Badge>{previewData.document.wordCount} words</Badge>
                <Badge>
                  {previewData.document.processedPages ?? previewData.document.pageCount}/
                  {previewData.document.pageCount} pages
                </Badge>
                <Badge>{previewData.document.chunkCount} chunks</Badge>
                {previewData.document.emptyPages && previewData.document.emptyPages.length > 0 && (
                  <Badge variant="warning">
                    {previewData.document.emptyPages.length} empty page(s)
                  </Badge>
                )}
              </div>
              <Button
                size="sm"
                variant="outline"
                isLoading={
                  retryMutation.isPending && retryMutation.variables === previewData.document.id
                }
                onClick={() => retryMutation.mutate(previewData.document.id)}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Reprocess
              </Button>
            </div>

            {previewData.document.extractionWarning && (
              <div className="rounded-xl border border-amber-300/60 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-300">
                <strong>Extraction Notice:</strong> {previewData.document.extractionWarning}
              </div>
            )}

            {/* Inner Workspace Tabs */}
            <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800 pb-2">
              {[
                { id: 'summaries', label: 'Summaries' },
                {
                  id: 'coverage',
                  label: `Topic Outline & Coverage (${previewData.document.extractedTopics?.length ?? 0})`,
                },
                {
                  id: 'extracted',
                  label: `Extracted Content (${previewData.pages?.length || 1}p)`,
                },
                {
                  id: 'highlights',
                  label: `Highlights (${docHighlights.length})`,
                },
                { id: 'marks_qa', label: 'Marks-Based Q&A' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() =>
                    setModalTab(
                      t.id as 'summaries' | 'coverage' | 'extracted' | 'highlights' | 'marks_qa'
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                    modalTab === t.id
                      ? 'bg-[#315fe8] text-white font-semibold ring-2 ring-[#ffd84d]/70'
                      : 'text-[var(--kos-muted)] hover:bg-[#eef3ff] dark:hover:bg-[#172b59]/50 hover:text-[var(--kos-text)]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Topic Outline & Coverage Tab */}
            {modalTab === 'coverage' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="rounded-xl border border-[var(--kos-border)] p-3">
                    <div className="text-[var(--kos-muted)]">Total Pages</div>
                    <div className="text-base font-bold mt-0.5">{previewData.document.pageCount}</div>
                  </div>
                  <div className="rounded-xl border border-[var(--kos-border)] p-3">
                    <div className="text-[var(--kos-muted)]">Processed Pages</div>
                    <div className="text-base font-bold mt-0.5">
                      {previewData.document.processedPages ?? previewData.document.pageCount}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--kos-border)] p-3">
                    <div className="text-[var(--kos-muted)]">Topics Identified</div>
                    <div className="text-base font-bold mt-0.5">
                      {previewData.document.extractedTopics?.length ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[var(--kos-border)] p-3">
                    <div className="text-[var(--kos-muted)]">Chunks Indexed</div>
                    <div className="text-base font-bold mt-0.5">{previewData.document.chunkCount}</div>
                  </div>
                </div>

                {(() => {
                  const activeCoverage =
                    previewData.document.summaries?.[activeSummaryMode]?.coverageReport ?? [];
                  return activeCoverage.length > 0 ? (
                    <div className="rounded-xl border border-[var(--kos-border)] overflow-hidden">
                      <div className="px-3.5 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--kos-muted)] border-b border-[var(--kos-border)]">
                        Section Coverage Report —{' '}
                        {summaryModes.find((m) => m.value === activeSummaryMode)?.label}
                      </div>
                      <div className="overflow-x-auto max-h-64">
                        <table className="w-full text-xs text-left">
                          <thead className="bg-slate-50 dark:bg-slate-900/60 text-[var(--kos-muted)]">
                            <tr>
                              <th className="px-3 py-2 font-medium">Section</th>
                              <th className="px-3 py-2 font-medium">Pages</th>
                              <th className="px-3 py-2 font-medium">Topics</th>
                              <th className="px-3 py-2 font-medium">Extracted</th>
                              <th className="px-3 py-2 font-medium">Generated</th>
                              <th className="px-3 py-2 font-medium">In PDF</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                            {activeCoverage.map((row, idx) => (
                              <tr key={idx}>
                                <td className="px-3 py-2 font-medium">{row.sectionTitle}</td>
                                <td className="px-3 py-2 whitespace-nowrap">{row.pageRange}</td>
                                <td className="px-3 py-2">{row.topics.length}</td>
                                <td className="px-3 py-2">{row.extracted ? 'Yes' : 'No'}</td>
                                <td className="px-3 py-2">{row.generated ? 'Yes' : 'No'}</td>
                                <td className="px-3 py-2">
                                  {row.includedInDownload ? 'Yes' : 'No'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Generate a summary in the Summaries tab to record the per-section coverage
                      report for this document.
                    </p>
                  );
                })()}

                {previewData.document.extractedTopics &&
                  previewData.document.extractedTopics.length > 0 && (
                    <div className="rounded-xl border border-[var(--kos-border)] p-3 space-y-2">
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--kos-muted)]">
                        Extracted Topic Outline ({previewData.document.extractedTopics.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5 max-h-60 overflow-y-auto">
                        {previewData.document.extractedTopics.map((topic) => (
                          <Badge key={topic} variant="neutral">
                            {topic}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            )}

            {/* Marks-Based Q&A Tab */}
            {modalTab === 'marks_qa' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Generate Exam-Ready Marks-Based Answer (scoped to this document)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[2, 5, 8, 10, 15].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setQaMarks(m)}
                      className={`px-2.5 py-1 rounded-lg text-xs border ${
                        qaMarks === m
                          ? 'border-brand-500 bg-brand-600 text-white font-medium'
                          : 'border-slate-200 dark:border-slate-700 hover:border-brand-400'
                      }`}
                    >
                      {m} marks
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={qaMarks}
                    onChange={(e) =>
                      setQaMarks(Math.min(20, Math.max(1, Number(e.target.value) || 1)))
                    }
                    className="w-16 h-7 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                    aria-label="Custom marks"
                  />
                </div>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={qaQuestion}
                    onChange={(e) => setQaQuestion(e.target.value)}
                    placeholder="Enter a question from this document..."
                    className="flex-1 text-xs"
                  />
                  <Button
                    size="sm"
                    disabled={!qaQuestion.trim() || previewData.document.status !== 'Completed'}
                    isLoading={qaLoading}
                    onClick={async () => {
                      setQaLoading(true);
                      try {
                        const res = await aiApi.chat({
                          message: qaQuestion.trim(),
                          documentIds: [previewData.document.id],
                          answerMode: 'marks',
                          marks: qaMarks,
                        });
                        setQaAnswer(res.reply.content);
                      } catch (err) {
                        toast(err instanceof Error ? err.message : 'Failed to generate answer', 'error');
                      } finally {
                        setQaLoading(false);
                      }
                    }}
                  >
                    Generate {qaMarks}-Mark Answer
                  </Button>
                </div>
                {qaAnswer && (
                  <div className="rounded-xl border border-brand-200/70 dark:border-brand-800/70 bg-brand-50/40 dark:bg-brand-950/30 p-4 max-h-[48vh] overflow-y-auto">
                    <MarkdownView content={qaAnswer} />
                  </div>
                )}
              </div>
            )}

            {/* AI Summaries Section */}
            <div className={modalTab === 'summaries' ? 'rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3' : 'hidden'}>
              <div className="flex flex-wrap items-center gap-1.5">
                {summaryModes.map((m) => {
                  const hasSaved = Boolean(previewData.document.summaries?.[m.value]);
                  return (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => {
                        setActiveSummaryMode(m.value);
                        setEditingSummary(false);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-xs border transition-colors ${
                        activeSummaryMode === m.value
                          ? 'border-brand-500 bg-brand-600 text-white font-medium'
                          : hasSaved
                          ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 hover:border-brand-400'
                      }`}
                    >
                      {m.label}
                    </button>
                  );
                })}
              </div>

              {(() => {
                const activeSaved = previewData.document.summaries?.[activeSummaryMode];
                const fallbackDetailed =
                  activeSummaryMode === 'detailed' ? previewData.document.summary : undefined;
                const displayContent = activeSaved?.content ?? fallbackDetailed;

                return (
                  <div className="space-y-3">
                    {/* Customization Controls */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                      <select
                        value={summaryDetail}
                        onChange={(e) => setSummaryDetail(e.target.value as SummaryDetailLevel)}
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                        aria-label="Detail level"
                      >
                        <option value="short">Detail: Short</option>
                        <option value="medium">Detail: Medium</option>
                        <option value="detailed">Detail: Detailed</option>
                        <option value="very_detailed">Detail: Very Detailed</option>
                      </select>
                      <select
                        value={enhancementMode}
                        onChange={(e) =>
                          setEnhancementMode(e.target.value as SummaryEnhancementMode)
                        }
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                        aria-label="AI enhancement mode"
                      >
                        <option value="source_only">Source-only</option>
                        <option value="ai_enhanced">AI-enhanced Explanations</option>
                      </select>
                      <select
                        value={summaryLang}
                        onChange={(e) => setSummaryLang(e.target.value)}
                        className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                        aria-label="Summary language"
                      >
                        <option value="auto">Language: Auto</option>
                        <option value="English">English</option>
                        <option value="Telugu">Telugu (తెలుగు)</option>
                        <option value="Hindi">Hindi (हिन्दी)</option>
                        <option value="Tamil">Tamil</option>
                        <option value="Kannada">Kannada</option>
                      </select>
                    </div>

                    {activeSummaryMode === 'custom' && (
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/50 space-y-2.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium text-slate-600 dark:text-slate-300">
                            Format:
                          </span>
                          <select
                            value={summaryFormat}
                            onChange={(e) => setSummaryFormat(e.target.value as SummaryFormat)}
                            className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 text-xs"
                          >
                            <option value="detailed_notes">Detailed Structured Notes</option>
                            <option value="paragraphs">Paragraph Format</option>
                            <option value="bullets">Bullet-Point Format</option>
                            <option value="definitions_only">Definitions Only</option>
                            <option value="qa">Question &amp; Answer</option>
                            <option value="exam_prep">Exam Preparation</option>
                            <option value="quick_revision">Quick Revision</option>
                          </select>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {[
                            'Definitions',
                            'Explanations',
                            'Examples',
                            'Code & Outputs',
                            'Formulas',
                            'Advantages & Disadvantages',
                            'Comparisons',
                            'Exam Questions',
                            'Quick Revision Points',
                          ].map((sec) => {
                            const active = includeSections.includes(sec);
                            return (
                              <button
                                key={sec}
                                type="button"
                                onClick={() =>
                                  setIncludeSections((prev) =>
                                    active ? prev.filter((x) => x !== sec) : [...prev, sec]
                                  )
                                }
                                className={`px-2 py-0.5 rounded-md border ${
                                  active
                                    ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                                    : 'border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {sec}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                      <Button
                        size="sm"
                        disabled={previewData.document.status !== 'Completed'}
                        isLoading={
                          summarizeMutation.isPending &&
                          summarizeMutation.variables?.docId === previewData.document.id &&
                          summarizeMutation.variables?.mode === activeSummaryMode
                        }
                        onClick={() =>
                          summarizeMutation.mutate({
                            docId: previewData.document.id,
                            mode: activeSummaryMode,
                          })
                        }
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {displayContent ? 'Regenerate' : 'Generate'}{' '}
                        {summaryModes.find((m) => m.value === activeSummaryMode)?.label}
                      </Button>

                      {displayContent && !editingSummary && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSummaryDraft(displayContent);
                            setEditingSummary(true);
                          }}
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                      )}

                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={previewData.document.status !== 'Completed' || downloadingPdf}
                        isLoading={downloadingPdf}
                        title={
                          displayContent
                            ? `Download ${summaryModes.find((m) => m.value === activeSummaryMode)?.label} as PDF`
                            : `Generate and download ${summaryModes.find((m) => m.value === activeSummaryMode)?.label} as PDF`
                        }
                        onClick={async () => {
                          const doc = previewData.document;
                          const mode = activeSummaryMode;
                          const label =
                            summaryModes.find((m) => m.value === mode)?.label || 'Summary';
                          setDownloadingPdf(true);
                          try {
                            if (!displayContent) {
                              await aiApi.summarize(doc.id, mode, {
                                format: mode === 'custom' ? summaryFormat : undefined,
                                detailLevel: summaryDetail,
                                enhancementMode,
                                includeSections: mode === 'custom' ? includeSections : undefined,
                                outputLanguage: summaryLang,
                              });
                              await queryClient.invalidateQueries({ queryKey: ['documents'] });
                              await queryClient.invalidateQueries({
                                queryKey: ['document', doc.id],
                              });
                            }
                            await documentsApi.downloadSummaryPdf(doc.id, doc.title, mode);
                            toast(`Downloaded ${label} PDF`, 'success');
                          } catch (err) {
                            toast(
                              err instanceof Error ? err.message : 'Failed to download PDF',
                              'error'
                            );
                          } finally {
                            setDownloadingPdf(false);
                          }
                        }}
                      >
                        <Download className="h-3.5 w-3.5" />
                        Download PDF
                      </Button>
                    </div>

                    {editingSummary ? (
                      <div className="space-y-2">
                        <textarea
                          value={summaryDraft}
                          onChange={(e) => setSummaryDraft(e.target.value)}
                          rows={12}
                          className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 text-xs font-mono"
                        />
                        <div className="flex justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => setEditingSummary(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            isLoading={saveSummaryMutation.isPending}
                            onClick={() =>
                              saveSummaryMutation.mutate({
                                docId: previewData.document.id,
                                mode: activeSummaryMode,
                                content: summaryDraft,
                              })
                            }
                          >
                            Save Summary
                          </Button>
                        </div>
                      </div>
                    ) : displayContent ? (
                      <div className="rounded-xl bg-brand-50/50 dark:bg-brand-950/30 border border-brand-200/70 dark:border-brand-800/70 p-4 max-h-[55vh] overflow-y-auto space-y-3">
                        <MarkdownView content={displayContent} />
                        {activeSaved?.keyTakeaways && activeSaved.keyTakeaways.length > 0 && (
                          <div className="pt-2 border-t border-brand-200/60 dark:border-brand-800/60">
                            <div className="text-xs font-semibold text-brand-700 dark:text-brand-300 mb-1.5">
                              Key Takeaways
                            </div>
                            <ul className="list-disc pl-4 space-y-1 text-xs">
                              {activeSaved.keyTakeaways.map((t, i) => (
                                <li key={i}>{t}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500">
                        No {summaryModes.find((m) => m.value === activeSummaryMode)?.label} generated
                        yet. Click Generate above to create one from the extracted document text.
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Smart Highlights & Annotations */}
            <div className={modalTab === 'highlights' ? 'rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3' : 'hidden'}>
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Smart Highlights &amp; Annotations ({docHighlights.length})
                </div>
                <button
                  type="button"
                  className="text-[11px] text-brand-600 hover:underline"
                  onClick={() => {
                    const sel = window.getSelection()?.toString().trim() || '';
                    if (sel) setHighlightText(sel);
                    else toast('Select text in Extracted Content below first', 'info');
                  }}
                >
                  Use Selected Text
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <Input
                  value={highlightText}
                  onChange={(e) => setHighlightText(e.target.value)}
                  placeholder="Selected text or passage..."
                  className="sm:col-span-2 text-xs h-8"
                />
                <Input
                  value={highlightNote}
                  onChange={(e) => setHighlightNote(e.target.value)}
                  placeholder="Personal note (optional)..."
                  className="text-xs h-8"
                />
                <select
                  value={highlightColor}
                  onChange={(e) =>
                    setHighlightColor(e.target.value as 'yellow' | 'green' | 'blue' | 'pink')
                  }
                  className="h-8 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2 text-xs"
                >
                  <option value="yellow">Yellow</option>
                  <option value="green">Green</option>
                  <option value="blue">Blue</option>
                  <option value="pink">Pink</option>
                </select>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Button
                  size="sm"
                  disabled={!highlightText.trim()}
                  isLoading={addHighlightMutation.isPending}
                  onClick={() => addHighlightMutation.mutate()}
                >
                  Save Highlight
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!highlightText.trim()}
                  onClick={async () => {
                    try {
                      const res = await aiApi.explain({
                        concept: highlightText.trim().slice(0, 180),
                        documentIds: [previewData.document.id],
                        level: 'beginner',
                      });
                      setHighlightAiResult(res.explanation);
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Explain failed', 'error');
                    }
                  }}
                >
                  Explain
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!highlightText.trim()}
                  onClick={async () => {
                    try {
                      await flashcardsApi.create({
                        front: highlightText.trim().slice(0, 220),
                        back: highlightNote.trim() || highlightText.trim(),
                        topic: previewData.document.title,
                        documentId: previewData.document.id,
                      });
                      queryClient.invalidateQueries({ queryKey: ['flashcards'] });
                      toast('Saved as flashcard', 'success');
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Failed', 'error');
                    }
                  }}
                >
                  To Flashcard
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!highlightText.trim()}
                  onClick={async () => {
                    try {
                      await notesApi.create({
                        title: `Note: ${previewData.document.title}`,
                        content: `${highlightText.trim()}${
                          highlightNote.trim() ? `\n\nAnnotation: ${highlightNote.trim()}` : ''
                        }`,
                        tags: ['highlight'],
                        isPinned: false,
                        linkedDocumentIds: [previewData.document.id],
                      });
                      queryClient.invalidateQueries({ queryKey: ['notes'] });
                      toast('Added to personal notes', 'success');
                    } catch (err) {
                      toast(err instanceof Error ? err.message : 'Failed', 'error');
                    }
                  }}
                >
                  Add to Notes
                </Button>
              </div>
              {highlightAiResult && (
                <div className="p-3 rounded-lg bg-brand-50/50 dark:bg-brand-950/30 text-xs">
                  <MarkdownView content={highlightAiResult} />
                </div>
              )}
              {docHighlights.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pt-1">
                  {docHighlights.map((h) => {
                    const colorClass =
                      h.color === 'green'
                        ? 'border-l-emerald-400 bg-emerald-50/40 dark:bg-emerald-950/20'
                        : h.color === 'blue'
                        ? 'border-l-sky-400 bg-sky-50/40 dark:bg-sky-950/20'
                        : h.color === 'pink'
                        ? 'border-l-pink-400 bg-pink-50/40 dark:bg-pink-950/20'
                        : 'border-l-amber-400 bg-amber-50/40 dark:bg-amber-950/20';
                    return (
                      <div
                        key={h.id}
                        className={`p-2 rounded-lg border-l-4 text-xs flex items-start justify-between gap-2 ${colorClass}`}
                      >
                        <div className="min-w-0">
                          <p className="font-medium line-clamp-2">{h.selectedText}</p>
                          {h.annotation && (
                            <p className="text-[11px] text-slate-500 mt-0.5">{h.annotation}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteHighlightMutation.mutate(h.id)}
                          className="text-rose-500 hover:text-rose-600 p-1 shrink-0"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className={modalTab === 'extracted' ? '' : 'hidden'}>
              <div className="flex items-center justify-between mb-2">
                <div className="text-xs font-semibold text-slate-500">
                  Extracted Content ({previewData.pages?.length || 1} page
                  {(previewData.pages?.length || 1) === 1 ? '' : 's'})
                </div>
              </div>
              {previewData.pages && previewData.pages.length > 0 ? (
                <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                  {previewData.pages.map((pg) => (
                    <div
                      key={pg.pageNumber}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-2"
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                        Page {pg.pageNumber}
                      </div>
                      <div className="space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                        {pg.text
                          .split(/\n{2,}|(?:\s+n\s+)/)
                          .map((p) => p.trim())
                          .filter(Boolean)
                          .map((para, idx) => (
                            <p key={idx}>{para}</p>
                          ))}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 max-h-64 overflow-y-auto space-y-2 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                  {previewData.content ? (
                    previewData.content
                      .split(/\n{2,}/)
                      .filter(Boolean)
                      .map((para, idx) => <p key={idx}>{para}</p>)
                  ) : (
                    <p className="text-slate-500">No extracted text available.</p>
                  )}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Edit / Rename Modal */}
      <Modal
        open={Boolean(renameDoc)}
        onClose={() => setRenameDoc(null)}
        title="Edit Document Metadata"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!renameDoc) return;
            updateMutation.mutate({
              id: renameDoc.id,
              patch: {
                title: renameTitle,
                collection: renameCollection,
                tags: renameTags
                  .split(',')
                  .map((t) => t.trim())
                  .filter(Boolean),
              },
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Title</label>
            <Input value={renameTitle} onChange={(e) => setRenameTitle(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Collection</label>
            <Input
              value={renameCollection}
              onChange={(e) => setRenameCollection(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Tags (comma-separated)</label>
            <Input value={renameTags} onChange={(e) => setRenameTags(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setRenameDoc(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={updateMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>

      {/* Compare Modal */}
      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Compare Two Documents with AI"
        maxWidth="max-w-2xl"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              value={compareA}
              onChange={(e) => setCompareA(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">Select Document A</option>
              {documents
                .filter((d) => d.status === 'Completed')
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
            </select>
            <select
              value={compareB}
              onChange={(e) => setCompareB(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">Select Document B</option>
              {documents
                .filter((d) => d.status === 'Completed')
                .map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.title}
                  </option>
                ))}
            </select>
          </div>

          <Button
            disabled={!compareA || !compareB || compareA === compareB}
            isLoading={compareMutation.isPending}
            onClick={() => compareMutation.mutate()}
          >
            Run AI Comparison
          </Button>

          {compareResult && (
            <div className="space-y-4 border-t border-slate-200 dark:border-slate-800 pt-4">
              <MarkdownView content={compareResult.comparisonMarkdown} />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40">
                  <div className="font-semibold mb-1.5">Similarities</div>
                  <ul className="list-disc pl-4 space-y-1">
                    {compareResult.similarities.map((s, idx) => (
                      <li key={idx}>{s}</li>
                    ))}
                  </ul>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40">
                  <div className="font-semibold mb-1.5">Differences</div>
                  <ul className="list-disc pl-4 space-y-1">
                    {compareResult.differences.map((d, idx) => (
                      <li key={idx}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
