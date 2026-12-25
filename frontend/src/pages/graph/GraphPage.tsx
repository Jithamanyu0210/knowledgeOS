import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Background,
  Controls,
  Edge,
  MiniMap,
  Node,
  ReactFlow,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { FileText, Network, Search, Sparkles } from 'lucide-react';
import { aiApi, documentsApi, graphApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ConceptNode } from '../../types/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
} from '../../components/ui/Primitives';
import { MarkdownView } from '../../components/common/MarkdownView';

export function GraphPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [viewMode, setViewMode] = useState<'all' | 'document' | 'topic'>('all');
  const [docFilter, setDocFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [selectedConcept, setSelectedConcept] = useState<ConceptNode | null>(null);
  const [extractDocId, setExtractDocId] = useState('');
  const [explanation, setExplanation] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['graph', viewMode === 'document' ? docFilter : ''],
    queryFn: () => graphApi.get(viewMode === 'document' && docFilter ? docFilter : undefined),
  });

  const { data: allDocs = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const extractMutation = useMutation({
    mutationFn: (docId: string) => aiApi.extractConcepts(docId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast(`Extracted ${res.nodesAdded} concepts & ${res.edgesAdded} relationships`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const extractAllMutation = useMutation({
    mutationFn: aiApi.extractAllConcepts,
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['graph'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast(
        `Processed ${res.documentsProcessed} document(s): ${res.nodesAdded} concepts & ${res.edgesAdded} links`,
        'success'
      );
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const explainMutation = useMutation({
    mutationFn: (concept: string) => aiApi.explain({ concept }),
    onSuccess: (res) => setExplanation(res.explanation),
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const completedDocs = allDocs.filter((d) => d.status === 'Completed');

  const { flowNodes, flowEdges } = useMemo(() => {
    if (!data) return { flowNodes: [] as Node[], flowEdges: [] as Edge[] };

    const q = search.trim().toLowerCase();
    let visibleConcepts = q
      ? data.nodes.filter(
          (n) =>
            n.label.toLowerCase().includes(q) ||
            n.category.toLowerCase().includes(q) ||
            n.description.toLowerCase().includes(q)
        )
      : data.nodes;

    const connectedIds = new Set<string>();
    if (selectedConcept) {
      connectedIds.add(selectedConcept.id);
      for (const e of data.edges) {
        if (e.source === selectedConcept.id) connectedIds.add(e.target);
        if (e.target === selectedConcept.id) connectedIds.add(e.source);
      }
      if (viewMode === 'topic') {
        visibleConcepts = visibleConcepts.filter((n) => connectedIds.has(n.id));
      }
    }

    const visibleIds = new Set(visibleConcepts.map((n) => n.id));
    const cols = Math.max(3, Math.ceil(Math.sqrt(visibleConcepts.length)));

    const categoryBorder = (category: string) => {
      const key = category.toLowerCase();
      if (key.includes('main') || key.includes('core')) return '#4f46e5';
      if (key.includes('method') || key.includes('algorithm')) return '#059669';
      if (key.includes('arch') || key.includes('process')) return '#0284c7';
      if (key.includes('metric') || key.includes('formula')) return '#d97706';
      if (key.includes('def') || key.includes('theory')) return '#7c3aed';
      return '#64748b';
    };

    const flowNodes: Node[] = visibleConcepts.map((c, idx) => {
      const row = Math.floor(idx / cols);
      const col = idx % cols;
      const accent = categoryBorder(c.category);
      const isMain = c.importance >= 5 || c.category.toLowerCase().includes('main');
      const isDimmed = Boolean(selectedConcept && viewMode !== 'topic' && !connectedIds.has(c.id));
      return {
        id: c.id,
        position: {
          x: col * 240 + (row % 2 === 1 ? 80 : 0),
          y: row * 150,
        },
        data: {
          label: (
            <div className="text-left">
              <div
                className="text-[10px] uppercase tracking-wider font-semibold"
                style={{ color: accent }}
              >
                {c.category}
              </div>
              <div
                className={`${isMain ? 'text-sm font-bold' : 'text-xs font-semibold'} text-slate-900 mt-0.5`}
              >
                {c.label}
              </div>
            </div>
          ),
        },
        style: {
          borderRadius: isMain ? 14 : 12,
          padding: isMain ? '12px 16px' : '10px 14px',
          border:
            selectedConcept?.id === c.id ? `2.5px solid ${accent}` : `1.5px solid ${accent}66`,
          borderLeft: `4px solid ${accent}`,
          background: isMain ? '#eef2ff' : '#ffffff',
          width: isMain ? 210 : 185,
          opacity: isDimmed ? 0.3 : 1,
          boxShadow: '0 2px 6px rgba(15, 23, 42, 0.06)',
        },
      };
    });

    const flowEdges: Edge[] = data.edges
      .filter((e) => visibleIds.has(e.source) && visibleIds.has(e.target))
      .map((e) => {
        const isConnectedEdge =
          !selectedConcept || e.source === selectedConcept.id || e.target === selectedConcept.id;
        return {
          id: e.id,
          source: e.source,
          target: e.target,
          label: e.relation,
          animated: Boolean(selectedConcept && isConnectedEdge),
          style: {
            stroke: isConnectedEdge ? '#4f46e5' : '#cbd5e1',
            strokeWidth: isConnectedEdge && selectedConcept ? 2.2 : 1.5,
            opacity: selectedConcept && !isConnectedEdge ? 0.25 : 1,
          },
          labelStyle: { fontSize: 10, fill: isConnectedEdge ? '#334155' : '#94a3b8' },
        };
      });

    return { flowNodes, flowEdges };
  }, [data, search, selectedConcept, viewMode]);

  const docTitleMap = useMemo(
    () => new Map(allDocs.map((d) => [d.id, d.title])),
    [allDocs]
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title="Knowledge Graph"
        description="Explore concepts and semantic relationships extracted by Gemini from your documents."
        stats={[
          { label: 'Concepts', value: data?.nodes.length ?? 0, highlight: true },
          { label: 'Links', value: data?.edges.length ?? 0 },
        ]}
      />

      {/* Controls */}
      <Card className="p-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 p-0.5 bg-white dark:bg-slate-900 text-xs">
            {(
              [
                { value: 'all', label: 'All Knowledge' },
                { value: 'document', label: 'Individual Document' },
                { value: 'topic', label: 'Topic & Connections' },
              ] as const
            ).map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setViewMode(m.value)}
                className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                  viewMode === m.value
                    ? 'bg-brand-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <Button
            size="sm"
            variant="outline"
            disabled={completedDocs.length === 0}
            isLoading={extractAllMutation.isPending}
            onClick={() => extractAllMutation.mutate()}
          >
            <Sparkles className="h-4 w-4" />
            Build Full Graph ({completedDocs.length})
          </Button>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center gap-3">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-2.5" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search concepts in graph..."
              className="pl-9"
            />
          </div>

          {viewMode === 'document' && (
            <select
              value={docFilter}
              onChange={(e) => setDocFilter(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">Select Document...</option>
              {data?.documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
          )}

          <div className="flex items-center gap-2">
            <select
              value={extractDocId}
              onChange={(e) => setExtractDocId(e.target.value)}
              className="h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="">Extract from doc...</option>
              {completedDocs.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.title}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              disabled={!extractDocId}
              isLoading={extractMutation.isPending}
              onClick={() => extractDocId && extractMutation.mutate(extractDocId)}
            >
              <Sparkles className="h-4 w-4" />
              Extract
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-8 h-[560px] overflow-hidden">
          {isLoading ? (
            <Skeleton className="h-full w-full" />
          ) : flowNodes.length === 0 ? (
            <div className="h-full flex items-center justify-center p-6">
              <EmptyState
                icon={<Network className="h-6 w-6" />}
                title="No concepts extracted yet"
                description="Select an indexed document above and click Extract to build your AI Knowledge Graph."
              />
            </div>
          ) : (
            <ReactFlow
              nodes={flowNodes}
              edges={flowEdges}
              fitView
              onNodeClick={(_event, node) => {
                const found = data?.nodes.find((c) => c.id === node.id) || null;
                setSelectedConcept(found);
                setExplanation(null);
              }}
            >
              <Background gap={18} size={1} />
              <Controls />
              <MiniMap zoomable pannable />
            </ReactFlow>
          )}
        </Card>

        <Card className="lg:col-span-4 p-5 space-y-4">
          <h2 className="text-sm font-semibold">Concept Inspector</h2>
          {!selectedConcept ? (
            <p className="text-xs text-slate-500">
              Click any concept node in the graph to view its definition, source documents, and AI
              deep-dive explanation.
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <Badge variant="brand">{selectedConcept.category}</Badge>
                <h3 className="text-base font-semibold mt-2">{selectedConcept.label}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {selectedConcept.description}
                </p>
              </div>

              <div>
                <div className="text-xs font-medium text-slate-500 mb-1.5">Related Documents</div>
                <div className="space-y-1">
                  {selectedConcept.documentIds.map((id) => (
                    <div
                      key={id}
                      className="flex items-center gap-2 text-xs p-2 rounded-lg bg-slate-50 dark:bg-slate-800/60"
                    >
                      <FileText className="h-3.5 w-3.5 text-brand-600 shrink-0" />
                      <span className="truncate">{docTitleMap.get(id) || id}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Button
                size="sm"
                className="w-full"
                isLoading={explainMutation.isPending}
                onClick={() => explainMutation.mutate(selectedConcept.label)}
              >
                <Sparkles className="h-4 w-4" />
                Explain Concept with AI
              </Button>

              {explanation && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3 max-h-60 overflow-y-auto">
                  <MarkdownView content={explanation} />
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
