import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Check,
  Copy,
  Download,
  Edit2,
  FileText,
  MessageSquarePlus,
  Mic,
  MicOff,
  Pause,
  RefreshCw,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
} from 'lucide-react';
import { aiApi, documentsApi, usageApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Conversation } from '../../types/api';
import { formatRelativeTime } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
} from '../../components/ui/Primitives';
import { MarkdownView } from '../../components/common/MarkdownView';

export function AssistantPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [activeConvId, setActiveConvId] = useState<string | undefined>(
    searchParams.get('id') || undefined
  );
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [answerMode, setAnswerMode] = useState<'standard' | 'marks' | 'topic_summary'>('standard');
  const [marks, setMarks] = useState<number>(5);
  const [prompt, setPrompt] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [listening, setListening] = useState(false);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [speechPaused, setSpeechPaused] = useState(false);
  const [speechRate, setSpeechRate] = useState(1);

  const toggleVoiceInput = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;

    if (!SpeechRec) {
      toast('Voice input is not supported in this browser. Please use Chrome or Edge.', 'error');
      return;
    }

    const recognition = new SpeechRec();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    setListening(true);
    recognition.onresult = (event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript) {
        setPrompt((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };
    recognition.onerror = () => {
      toast('Could not capture voice. Check microphone permissions.', 'error');
      setListening(false);
    };
    recognition.onend = () => setListening(false);
    recognition.start();
  };

  const speakMessage = (id: string, text: string) => {
    if (!('speechSynthesis' in window)) {
      toast('Text-to-speech is not supported in this browser.', 'error');
      return;
    }
    if (speakingId === id) {
      if (speechPaused) {
        window.speechSynthesis.resume();
        setSpeechPaused(false);
      } else {
        window.speechSynthesis.pause();
        setSpeechPaused(true);
      }
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/[#*_`>~]/g, '');
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.rate = speechRate;
    utter.onend = () => {
      setSpeakingId(null);
      setSpeechPaused(false);
    };
    utter.onerror = () => {
      setSpeakingId(null);
      setSpeechPaused(false);
    };
    setSpeakingId(id);
    setSpeechPaused(false);
    window.speechSynthesis.speak(utter);
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
    setSpeechPaused(false);
  };

  const { data: usage } = useQuery({
    queryKey: ['usage'],
    queryFn: usageApi.get,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const { data: conversations = [] } = useQuery({
    queryKey: ['conversations'],
    queryFn: aiApi.listConversations,
  });

  const activeConversation: Conversation | undefined = conversations.find(
    (c) => c.id === activeConvId
  );

  useEffect(() => {
    if (activeConversation) {
      setSelectedDocIds(activeConversation.documentIds);
    }
  }, [activeConvId]);

  const chatMutation = useMutation({
    mutationFn: (payload: {
      conversationId?: string;
      message: string;
      documentIds?: string[];
      answerMode?: 'standard' | 'marks' | 'topic_summary';
      marks?: number;
    }) => aiApi.chat(payload),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['usage'] });
      setActiveConvId(res.conversation.id);
      setSearchParams({ id: res.conversation.id });
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const renameMutation = useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) =>
      aiApi.renameConversation(id, title),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      setRenamingId(null);
      toast('Conversation renamed', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => aiApi.deleteConversation(id),
    onSuccess: (_data, deletedId) => {
      queryClient.invalidateQueries({ queryKey: ['conversations'] });
      if (activeConvId === deletedId) {
        setActiveConvId(undefined);
        setSearchParams({});
      }
      toast('Conversation deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const completedDocs = documents.filter((d) => d.status === 'Completed');

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSend = (text?: string) => {
    const msg = (text ?? prompt).trim();
    if (!msg || chatMutation.isPending) return;
    if (!text) setPrompt('');
    chatMutation.mutate({
      conversationId: activeConvId,
      message: msg,
      documentIds: selectedDocIds,
      answerMode,
      marks: answerMode === 'marks' ? marks : undefined,
    });
  };

  const handleRetryLast = () => {
    if (!activeConversation) return;
    const lastUser = [...activeConversation.messages].reverse().find((m) => m.role === 'user');
    if (lastUser) {
      handleSend(lastUser.content);
    }
  };

  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1500);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="AI Assistant"
        description="Ask questions grounded in your uploaded documents via local embeddings + Gemini RAG."
        stats={[
          { label: 'Chats', value: conversations.length, highlight: true },
          { label: 'Docs', value: completedDocs.length },
        ]}
        actions={
          <Button
            size="md"
            variant="highlight"
            onClick={() => {
              setActiveConvId(undefined);
              setSearchParams({});
            }}
          >
            <MessageSquarePlus className="h-4 w-4" />
            New Chat
          </Button>
        }
      />

      {usage && !usage.aiConfigured && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-4 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-200">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold">Gemini API Key Not Configured</div>
            <p className="text-xs mt-0.5">
              Add a valid <code>GEMINI_API_KEY</code> in <code>backend/.env</code> and restart the
              backend server to enable AI responses.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Sidebar: Conversations + Document Scope */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Document Scope ({selectedDocIds.length || 'All'})
            </div>
            {completedDocs.length === 0 ? (
              <p className="text-xs text-slate-500">
                No indexed documents yet. Upload documents in My Knowledge first.
              </p>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                {completedDocs.map((doc) => {
                  const checked = selectedDocIds.includes(doc.id);
                  return (
                    <label
                      key={doc.id}
                      className="flex items-center gap-2 text-xs p-1.5 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-800/60 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleDocSelection(doc.id)}
                        className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                      />
                      <FileText className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{doc.title}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="p-4">
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
              Conversations
            </div>
            {conversations.length === 0 ? (
              <p className="text-xs text-slate-500">No conversations yet.</p>
            ) : (
              <div className="space-y-1.5 max-h-80 overflow-y-auto pr-1">
                {conversations.map((c) => (
                  <div
                    key={c.id}
                    className={`group flex items-center justify-between gap-2 p-2 rounded-lg text-xs cursor-pointer transition-colors ${
                      c.id === activeConvId
                        ? 'bg-brand-50 text-brand-800 dark:bg-brand-950/60 dark:text-brand-200'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                    }`}
                    onClick={() => {
                      setActiveConvId(c.id);
                      setSearchParams({ id: c.id });
                    }}
                  >
                    {renamingId === c.id ? (
                      <form
                        className="flex-1 flex gap-1"
                        onClick={(e) => e.stopPropagation()}
                        onSubmit={(e) => {
                          e.preventDefault();
                          renameMutation.mutate({ id: c.id, title: renameValue });
                        }}
                      >
                        <Input
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          className="h-7 text-xs"
                          autoFocus
                        />
                        <Button type="submit" size="sm" className="h-7 px-2">
                          Save
                        </Button>
                      </form>
                    ) : (
                      <>
                        <div className="min-w-0 flex-1">
                          <div className="font-medium truncate">{c.title}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatRelativeTime(c.updatedAt)}
                          </div>
                        </div>
                        <div
                          className="flex items-center gap-1 opacity-70 group-hover:opacity-100"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setRenamingId(c.id);
                              setRenameValue(c.title);
                            }}
                            className="p-1 hover:text-brand-600"
                            title="Rename"
                          >
                            <Edit2 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteMutation.mutate(c.id)}
                            className="p-1 hover:text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Right Chat Area */}
        <Card className="lg:col-span-8 flex flex-col h-[70vh] min-h-[500px]">
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {!activeConversation || activeConversation.messages.length === 0 ? (
              <EmptyState
                icon={<Sparkles className="h-6 w-6" />}
                title="Ask anything across your knowledge base"
                description="Select specific documents on the left (or search across all), then ask a question. Answers include page-level citations."
              />
            ) : (
              activeConversation.messages.map((msg, idx) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${
                    msg.role === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm ${
                      msg.role === 'user'
                        ? 'bg-brand-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800/80 text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {msg.role === 'user' ? (
                      <p className="whitespace-pre-wrap">{msg.content}</p>
                    ) : (
                      <MarkdownView content={msg.content} />
                    )}
                  </div>

                  {msg.role === 'assistant' && (
                    <div className="mt-2 space-y-2 max-w-[90%]">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => speakMessage(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          {speakingId === msg.id && !speechPaused ? (
                            <>
                              <Pause className="h-3 w-3 text-brand-500" /> Pause
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3" /> {speakingId === msg.id ? 'Resume' : 'Listen'}
                            </>
                          )}
                        </button>
                        {speakingId === msg.id && (
                          <>
                            <button
                              type="button"
                              onClick={stopSpeaking}
                              className="inline-flex items-center gap-1 text-[11px] text-rose-500 hover:text-rose-600"
                            >
                              <Square className="h-2.5 w-2.5" /> Stop
                            </button>
                            <select
                              value={speechRate}
                              onChange={(e) => setSpeechRate(Number(e.target.value))}
                              className="text-[11px] bg-transparent border border-slate-200 dark:border-slate-700 rounded px-1"
                              aria-label="Speech speed"
                            >
                              <option value={0.8}>0.8x</option>
                              <option value={1}>1x</option>
                              <option value={1.25}>1.25x</option>
                              <option value={1.5}>1.5x</option>
                            </select>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopy(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-500" /> Copied
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" /> Copy
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            aiApi
                              .exportPdf({
                                title:
                                  answerMode === 'marks'
                                    ? `MindMap Answer (${marks} Marks)`
                                    : 'MindMap AI Answer',
                                subtitle: activeConversation.title,
                                content: msg.content,
                              })
                              .catch((err: Error) => toast(err.message, 'error'))
                          }
                          className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </button>
                        {idx === activeConversation.messages.length - 1 && (
                          <button
                            type="button"
                            onClick={handleRetryLast}
                            className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                          >
                            <RefreshCw className="h-3 w-3" /> Retry
                          </button>
                        )}
                      </div>

                      {msg.citations && msg.citations.length > 0 && (
                        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-3 space-y-1.5">
                          <div className="text-[11px] font-semibold text-slate-500">
                            Source Citations
                          </div>
                          {msg.citations.map((cit, cIdx) => (
                            <div
                              key={cIdx}
                              className="text-xs border-l-2 border-brand-500 pl-2.5 py-0.5"
                            >
                              <div className="font-medium flex items-center gap-1.5">
                                <span>{cit.documentTitle}</span>
                                <Badge>p.{cit.pageNumber}</Badge>
                                <Badge variant="brand">
                                  {Math.round(cit.score * 100)}% match
                                </Badge>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-2">
                                {cit.excerpt}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}

                      {msg.followUpQuestions && msg.followUpQuestions.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {msg.followUpQuestions.map((q, qIdx) => (
                            <button
                              key={qIdx}
                              type="button"
                              onClick={() => handleSend(q)}
                              className="text-xs px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-brand-400 hover:bg-brand-50/50 dark:hover:bg-brand-950/40 text-left transition-colors"
                            >
                              {q}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            )}

            {chatMutation.isPending && (
              <div className="flex items-start">
                <div className="rounded-2xl px-4 py-3 text-sm bg-slate-100 dark:bg-slate-800/80 text-slate-500 dark:text-slate-300 inline-flex items-center gap-2">
                  <Sparkles className="h-3.5 w-3.5 animate-pulse text-brand-600 dark:text-brand-400" />
                  <span>Searching your documents and generating answer...</span>
                </div>
              </div>
            )}
          </div>

          <div className="px-4 pt-3 pb-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-500 font-medium">Mode:</span>
            {(
              [
                { value: 'standard', label: 'Standard' },
                { value: 'marks', label: 'Marks-Based' },
                { value: 'topic_summary', label: 'Topic Summary' },
              ] as const
            ).map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setAnswerMode(m.value)}
                className={`px-2.5 py-1 rounded-lg border transition-colors ${
                  answerMode === m.value
                    ? 'border-brand-500 bg-brand-600 text-white font-medium'
                    : 'border-slate-200 dark:border-slate-700 hover:border-brand-400'
                }`}
              >
                {m.label}
              </button>
            ))}

            {answerMode === 'marks' && (
              <div className="flex flex-wrap items-center gap-1.5 ml-auto">
                {[2, 5, 8, 10, 15].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMarks(m)}
                    className={`px-2 py-0.5 rounded-md border ${
                      marks === m
                        ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-medium'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {m}m
                  </button>
                ))}
                <Input
                  type="number"
                  min={1}
                  max={20}
                  value={marks}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isNaN(v)) setMarks(Math.max(1, Math.min(20, v)));
                  }}
                  className="w-16 h-7 text-xs px-2"
                  aria-label="Custom marks"
                />
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="px-4 pb-4 pt-2 flex gap-2"
          >
            <Input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Ask a question grounded in your documents..."
              disabled={chatMutation.isPending}
              className="flex-1 h-10"
            />
            <Button
              type="button"
              variant={listening ? 'danger' : 'outline'}
              size="md"
              className="h-10 px-3"
              onClick={toggleVoiceInput}
              title={listening ? 'Listening...' : 'Speak your question'}
            >
              {listening ? <MicOff className="h-4 w-4 animate-pulse" /> : <Mic className="h-4 w-4" />}
            </Button>
            <Button
              type="submit"
              size="md"
              className="h-10"
              isLoading={chatMutation.isPending}
              disabled={!prompt.trim() || (usage ? !usage.aiConfigured : false)}
            >
              <Send className="h-4 w-4" />
              Send
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
