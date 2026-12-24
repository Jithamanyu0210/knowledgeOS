import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  AlertCircle,
  ArrowRight,
  BrainCircuit,
  FileText,
  Layers,
  Moon,
  Network,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { ApiClientError } from '../../services/apiClient';
import { Button, Card, Input } from '../../components/ui/Primitives';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const highlights = [
  {
    icon: FileText,
    title: 'Multi-Format Knowledge Hub',
    desc: 'Upload PDFs, DOCX, TXT, Markdown & images with structured summaries and PDF export.',
  },
  {
    icon: BrainCircuit,
    title: 'Grounded RAG AI Assistant',
    desc: 'Ask marks-based questions with citations, voice input, and speech playback.',
  },
  {
    icon: Layers,
    title: 'Active Learning Suite',
    desc: 'Adaptive quizzes, flashcards, Last-Minute Notes, and SM-2 smart revision.',
  },
  {
    icon: Network,
    title: 'Knowledge Graph & Roadmaps',
    desc: 'Visualize concept connections and follow AI or manual study roadmaps.',
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);

  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const user = await login(values);
      toast(`Welcome back, ${user.name}`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      const message =
        err instanceof ApiClientError
          ? err.message
          : 'Unable to sign in. Please check your credentials.';
      setServerError(message);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--kos-bg)] text-[var(--kos-text)]">
      {/* Top Bar: Branding, Theme Toggle, Sign In & Sign Up */}
      <header className="sticky top-0 z-20 h-16 border-b border-[var(--kos-border)] bg-[var(--kos-header)] backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link to="/login" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-[#d9ff43] text-[#0a0a0a] flex items-center justify-center shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="text-base font-bold tracking-tight">KnowledgeOS</span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full border border-[var(--kos-border)] bg-[var(--kos-surface)] flex items-center justify-center hover:border-[#d9ff43] transition-colors"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link to="/login">
              <Button variant="outline" size="sm">
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button size="sm">Sign Up</Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Full-Viewport Split Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Info Showcase */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d9ff43] text-[#0a0a0a] text-xs font-bold uppercase tracking-wider">
            <Sparkles className="h-3.5 w-3.5" />
            AI Knowledge Workspace
          </div>

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-[1.1]">
            Turn scattered study material into{' '}
            <span className="underline decoration-[#d9ff43] decoration-4 underline-offset-4">
              connected knowledge.
            </span>
          </h1>

          <p className="text-sm sm:text-base text-[var(--kos-muted)] max-w-xl leading-relaxed">
            Upload your PDFs, notes, and images. Summarize them into exam-ready study guides, ask
            grounded questions with citations, and master every topic with adaptive quizzes,
            flashcards, and spaced repetition.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <Card key={item.title} className="p-4 flex items-start gap-3">
                  <div className="h-9 w-9 rounded-xl bg-[#d9ff43] text-[#0a0a0a] flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <p className="text-xs text-[var(--kos-muted)] mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Right Sign In Card */}
        <div className="lg:col-span-5 w-full max-w-md mx-auto">
          <Card className="p-6 sm:p-7">
            <div className="mb-5">
              <h2 className="text-xl font-bold tracking-tight">Sign in to your workspace</h2>
              <p className="text-xs text-[var(--kos-muted)] mt-1">
                Access your documents, AI assistant, and revision schedule
              </p>
            </div>

            {serverError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#ff5722]/40 bg-[#ff5722]/10 px-3.5 py-2.5 text-sm text-[#ff5722]">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{serverError}</span>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">Email address</label>
                <Input
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  {...register('email')}
                />
                {errors.email && (
                  <p className="text-xs text-[#ff5722] mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-brand-700 dark:text-[#d9ff43] hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  type="password"
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  {...register('password')}
                />
                {errors.password && (
                  <p className="text-xs text-[#ff5722] mt-1">{errors.password.message}</p>
                )}
              </div>

              <Button type="submit" className="w-full" size="lg" isLoading={isSubmitting}>
                Sign In
                <ArrowRight className="h-4 w-4" />
              </Button>
            </form>

            <p className="mt-5 text-center text-xs text-[var(--kos-muted)]">
              Don&apos;t have an account?{' '}
              <Link
                to="/register"
                className="font-semibold text-brand-700 dark:text-[#d9ff43] hover:underline"
              >
                Create an account
              </Link>
            </p>
          </Card>
        </div>
      </main>
    </div>
  );
}
