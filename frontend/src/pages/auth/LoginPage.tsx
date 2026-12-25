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
    <div className="relative min-h-screen flex flex-col overflow-hidden bg-gradient-to-br from-[#10182b] via-[#172b59] to-[#2647ab] text-white">
      <div className="pointer-events-none absolute -top-28 -right-24 h-96 w-96 rounded-full bg-[#ffd84d]/18 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 left-16 h-96 w-96 rounded-full bg-[#315fe8]/35 blur-3xl" />
      {/* Top Bar: Branding, Theme Toggle, Sign In & Sign Up */}
      <header className="relative z-20 h-16 border-b border-white/10 bg-[#10182b]/60 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-3">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/mindmap-logo.png"
              alt="MindMap logo"
              className="h-9 w-9 rounded-xl object-cover shadow-sm shrink-0"
            />
            <span className="font-display text-base font-bold tracking-tight">
              Mind<span className="kos-highlight ml-0.5 !px-1.5 !py-0">Map</span>
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="h-9 w-9 rounded-full border border-white/20 bg-white/10 text-white flex items-center justify-center hover:border-[#ffd84d] transition-colors"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
            <Link to="/login">
              <Button
                variant="outline"
                size="sm"
                className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-[#ffd84d]/70"
              >
                Sign In
              </Button>
            </Link>
            <Link to="/register">
              <Button variant="highlight" size="sm">
                Sign Up
              </Button>
            </Link>
          </div>
        </div>
      </header>

      {/* Full-Viewport Split Content */}
      <main className="relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-10 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left Info Showcase */}
        <div className="lg:col-span-7 space-y-6">
          <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.24]">
            Turn scattered study material into{' '}
            <span className="kos-highlight">connected knowledge.</span>
          </h1>

          <p className="text-sm sm:text-base text-[#dbe4f8] max-w-xl leading-relaxed">
            Upload your PDFs, notes, and images. Summarize them into exam-ready study guides, ask
            grounded questions with citations, and master every topic with adaptive quizzes,
            flashcards, and spaced repetition.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-md p-4 flex items-start gap-3 text-white"
                >
                  <div className="h-9 w-9 rounded-xl bg-[#ffd84d] text-[#10182b] flex items-center justify-center shrink-0">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <p className="text-xs text-[#dbe4f8] mt-0.5 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Sign In Card */}
        <div className="lg:col-span-5 w-full max-w-md mx-auto">
          <Card className="p-6 sm:p-7 text-[var(--kos-text)]">
            <div className="mb-5">
              <h2 className="text-xl font-bold tracking-tight">Sign in to your workspace</h2>
              <p className="text-xs text-[var(--kos-muted)] mt-1">
                Access your documents, AI assistant, and revision schedule
              </p>
            </div>

            {serverError && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-700 dark:text-rose-300">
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
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.email.message}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-medium">Password</label>
                  <Link
                    to="/forgot-password"
                    className="text-xs text-[#315fe8] dark:text-[#ffd84d] hover:underline"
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
                  <p className="text-xs text-rose-600 dark:text-rose-400 mt-1">{errors.password.message}</p>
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
                className="font-semibold text-[#315fe8] dark:text-[#ffd84d] hover:underline"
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
