import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  FileQuestion,
  Play,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { aiApi, documentsApi, notesApi, quizzesApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { DifficultyLevel, Quiz, QuizAttempt } from '../../types/api';
import { formatDate } from '../../utils/format';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  PageHeader,
  Skeleton,
} from '../../components/ui/Primitives';

export function QuizzesPage() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  // Generator state
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('medium');
  const [questionCount, setQuestionCount] = useState(5);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [selectedNoteIds, setSelectedNoteIds] = useState<string[]>([]);

  // Active quiz taking state
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [latestAttempt, setLatestAttempt] = useState<QuizAttempt | null>(null);

  const { data: quizData, isLoading } = useQuery({
    queryKey: ['quizzes'],
    queryFn: quizzesApi.list,
  });

  const { data: documents = [] } = useQuery({
    queryKey: ['documents'],
    queryFn: () => documentsApi.list(),
  });

  const { data: notes = [] } = useQuery({
    queryKey: ['notes'],
    queryFn: () => notesApi.list(),
  });

  const generateMutation = useMutation({
    mutationFn: () =>
      aiApi.generateQuiz({
        topic: topic.trim() || undefined,
        difficulty,
        questionCount,
        documentIds: selectedDocIds,
        noteIds: selectedNoteIds,
      }),
    onSuccess: (quiz) => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      setActiveQuiz(quiz);
      setAnswers({});
      setLatestAttempt(null);
      toast('AI Quiz generated!', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const submitMutation = useMutation({
    mutationFn: ({
      quizId,
      payload,
    }: {
      quizId: string;
      payload: Array<{ questionId: string; selectedAnswer: string }>;
    }) => quizzesApi.submitAttempt(quizId, payload),
    onSuccess: (attempt) => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      queryClient.invalidateQueries({ queryKey: ['revisions'] });
      setLatestAttempt(attempt);
      toast(`Quiz scored ${attempt.percentage}%!`, 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => quizzesApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['quizzes'] });
      toast('Quiz deleted', 'info');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const completedDocs = documents.filter((d) => d.status === 'Completed');

  const toggleId = (id: string, list: string[], setter: (v: string[]) => void) => {
    setter(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const handleSubmitQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuiz) return;
    const payload = activeQuiz.questions.map((q) => ({
      questionId: q.id,
      selectedAnswer: answers[q.id] || '',
    }));
    submitMutation.mutate({ quizId: activeQuiz.id, payload });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Quizzes"
        description="Generate MCQ, True/False, and Fill-in-the-Blank assessments from your documents or notes."
        stats={[
          { label: 'Quizzes', value: quizData?.quizzes.length ?? 0, highlight: true },
          { label: 'Docs', value: completedDocs.length },
        ]}
      />

      {/* Generator Studio */}
      <div className="rounded-2xl p-6 kos-studio space-y-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-[#315fe8] text-white flex items-center justify-center shrink-0 shadow-sm ring-4 ring-[#ffd84d]/50">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h2 className="font-display text-base font-bold text-[var(--kos-text)]">
              Generate New Quiz
            </h2>
            <p className="text-xs text-[var(--kos-muted)]">
              Build unique MCQs, True/False, and Fill-in-the-Blank questions
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="kos-label">Topic Focus</label>
            <Input
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="Optional topic focus..."
            />
          </div>
          <div>
            <label className="kos-label">Difficulty</label>
            <select
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as DifficultyLevel)}
              className="w-full h-10 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface)] px-3.5 text-sm font-medium"
            >
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="kos-label">Questions (1–40)</label>
            <div className="flex items-center gap-2">
              <Input
                type="number"
                min={1}
                max={40}
                value={questionCount}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (!Number.isNaN(val)) {
                    setQuestionCount(Math.max(1, Math.min(40, val)));
                  }
                }}
                className="w-24"
                aria-label="Custom question count"
              />
              <span className="text-xs text-[var(--kos-muted)] whitespace-nowrap">questions</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-slate-500 mr-1">Presets:</span>
          {[5, 10, 15, 20, 30, 40].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setQuestionCount(n)}
              className={`px-2.5 py-1 rounded-lg border transition-colors ${
                questionCount === n
                  ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300 font-medium'
                  : 'border-slate-200 dark:border-slate-700 hover:border-brand-400'
              }`}
            >
              {n}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <div className="kos-label">Source Documents</div>
            {completedDocs.length === 0 ? (
              <p className="text-[var(--kos-muted)]">No indexed documents available.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {completedDocs.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggleId(d.id, selectedDocIds, setSelectedDocIds)}
                    className={`px-3 py-1.5 rounded-xl border font-medium transition-all ${
                      selectedDocIds.includes(d.id)
                        ? 'border-[#315fe8] bg-[#315fe8] text-white shadow-sm'
                        : 'border-[var(--kos-border)] bg-[var(--kos-surface)] text-[var(--kos-text)] hover:border-[#315fe8]'
                    }`}
                  >
                    {d.title}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <div className="kos-label">Source Notes</div>
            {notes.length === 0 ? (
              <p className="text-[var(--kos-muted)]">No notes available.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {notes.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => toggleId(n.id, selectedNoteIds, setSelectedNoteIds)}
                    className={`px-3 py-1.5 rounded-xl border font-medium transition-all ${
                      selectedNoteIds.includes(n.id)
                        ? 'border-[#315fe8] bg-[#315fe8] text-white shadow-sm'
                        : 'border-[var(--kos-border)] bg-[var(--kos-surface)] text-[var(--kos-text)] hover:border-[#315fe8]'
                    }`}
                  >
                    {n.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <Button
          isLoading={generateMutation.isPending}
          disabled={selectedDocIds.length === 0 && selectedNoteIds.length === 0}
          onClick={() => generateMutation.mutate()}
        >
          <Sparkles className="h-4 w-4" />
          Generate Quiz with Gemini
        </Button>
      </div>

      {/* Active Quiz Player */}
      {activeQuiz && (
        <Card className="p-6 space-y-5 border-brand-300 dark:border-brand-700">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">{activeQuiz.title}</h2>
              <p className="text-xs text-slate-500">
                {activeQuiz.questions.length} questions &middot; {activeQuiz.difficulty}
              </p>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveQuiz(null)}>
              Close
            </Button>
          </div>

          {latestAttempt && (
            <div className="rounded-xl border border-brand-200 dark:border-brand-800 bg-brand-50/70 dark:bg-brand-950/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-sm font-semibold">
                  Score: {latestAttempt.score} / {latestAttempt.totalQuestions} (
                  {latestAttempt.percentage}%)
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-300">
                  {latestAttempt.percentage < 70
                    ? 'Weak concepts were automatically added to your Smart Revision schedule.'
                    : 'Great mastery! Topic performance has been updated.'}
                </div>
              </div>
              <Badge variant={latestAttempt.percentage >= 70 ? 'success' : 'warning'}>
                {latestAttempt.percentage >= 70 ? 'Passed' : 'Needs Review'}
              </Badge>
            </div>
          )}

          <form onSubmit={handleSubmitQuiz} className="space-y-5">
            {activeQuiz.questions.map((q, idx) => {
              const evalItem = latestAttempt?.answers.find((a) => a.questionId === q.id);
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="text-sm font-medium">
                      {idx + 1}. {q.question}
                    </div>
                    <Badge>{q.topic}</Badge>
                  </div>

                  {q.type === 'fill_blank' || !q.options || q.options.length === 0 ? (
                    <Input
                      value={answers[q.id] || ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [q.id]: e.target.value }))}
                      placeholder="Type your answer..."
                      disabled={Boolean(latestAttempt)}
                    />
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt) => (
                        <label
                          key={opt}
                          className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                            answers[q.id] === opt
                              ? 'border-brand-500 bg-brand-50/70 dark:bg-brand-950/50'
                              : 'border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          <input
                            type="radio"
                            name={q.id}
                            value={opt}
                            checked={answers[q.id] === opt}
                            disabled={Boolean(latestAttempt)}
                            onChange={() => setAnswers((p) => ({ ...p, [q.id]: opt }))}
                          />
                          <span>{opt}</span>
                        </label>
                      ))}
                    </div>
                  )}

                  {evalItem && (
                    <div
                      className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
                        evalItem.isCorrect
                          ? 'bg-emerald-50 text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'bg-rose-50 text-rose-900 dark:bg-rose-950/40 dark:text-rose-200'
                      }`}
                    >
                      {evalItem.isCorrect ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                      ) : (
                        <XCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="font-semibold">
                          {evalItem.isCorrect
                            ? 'Correct!'
                            : `Incorrect — Correct Answer: ${q.correctAnswer}`}
                        </div>
                        <p className="mt-0.5 opacity-90">{q.explanation}</p>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {!latestAttempt && (
              <Button type="submit" isLoading={submitMutation.isPending}>
                Submit Answers
              </Button>
            )}
          </form>
        </Card>
      )}

      {/* Saved Quizzes & Attempt History */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5">
          <h2 className="font-display text-base font-bold mb-3.5">Saved Quizzes</h2>
          {isLoading ? (
            <Skeleton className="h-40" />
          ) : !quizData || quizData.quizzes.length === 0 ? (
            <EmptyState
              icon={<FileQuestion className="h-5 w-5" />}
              title="No quizzes yet"
              description="Generate a quiz from your uploaded documents or notes above."
            />
          ) : (
            <div className="space-y-2.5">
              {quizData.quizzes.map((q) => (
                <div
                  key={q.id}
                  className="p-3.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/35 hover:border-[#315fe8] flex items-center justify-between gap-3 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{q.title}</div>
                    <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-0.5">
                      {q.questions.length} questions &middot; {q.difficulty} &middot;{' '}
                      {formatDate(q.createdAt)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setActiveQuiz(q);
                        setAnswers({});
                        setLatestAttempt(null);
                      }}
                    >
                      <Play className="h-3.5 w-3.5" />
                      Take
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-rose-600"
                      onClick={() => deleteMutation.mutate(q.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-5">
          <h2 className="font-display text-base font-bold mb-3.5">Attempt History</h2>
          {!quizData || quizData.attempts.length === 0 ? (
            <p className="text-xs text-[var(--kos-muted)]">No quiz attempts recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {quizData.attempts.map((a) => (
                <div
                  key={a.id}
                  className="p-3.5 rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/35 hover:border-[#315fe8] flex items-center justify-between gap-2 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">{a.quizTitle}</div>
                    <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-0.5">
                      {a.score}/{a.totalQuestions} correct &middot; {formatDate(a.completedAt)}
                    </div>
                  </div>
                  <Badge variant={a.percentage >= 70 ? 'success' : 'warning'}>
                    {a.percentage}%
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
