import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  FileSearch,
  FileText,
  Layers,
  Moon,
  Network,
  ShieldCheck,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button, Card } from '../components/ui/Primitives';

const features = [
  {
    icon: FileText,
    title: 'Multi-Format Knowledge Ingestion',
    description:
      'Upload PDF, DOCX, TXT, and Markdown files. KnowledgeOS extracts text with page references and indexes local embeddings.',
  },
  {
    icon: FileSearch,
    title: 'Grounded RAG AI Assistant',
    description:
      'Ask questions across one or multiple documents. Responses use retrieved semantic chunks with inline source citations.',
  },
  {
    icon: Network,
    title: 'AI Knowledge Graph',
    description:
      'Automatically extract real concepts and relationships from your documents and explore them interactively.',
  },
  {
    icon: BrainCircuit,
    title: 'Quizzes & Knowledge Gap Detector',
    description:
      'Generate MCQ, True/False, and Fill-in-the-Blank quizzes, then pinpoint weak topics from real attempt performance.',
  },
  {
    icon: Layers,
    title: 'Active Recall Flashcards',
    description:
      'Build or AI-generate flashcards with interactive flip cards and adaptive easy/difficult review tracking.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Spaced Revision',
    description:
      'SM-2 spaced repetition schedules daily, upcoming, and overdue revision tasks based on your actual recall.',
  },
];

const steps = [
  {
    step: '01',
    title: 'Ingest Your Material',
    desc: 'Drag and drop lecture PDFs, research papers, Markdown notes, or Word docs into organized collections.',
  },
  {
    step: '02',
    title: 'Index & Connect Concepts',
    desc: 'Local Transformers.js embeddings chunk and vectorize every page while Gemini maps key concepts and edges.',
  },
  {
    step: '03',
    title: 'Query, Test & Retain',
    desc: 'Chat with citations, run semantic search, generate quizzes & flashcards, and close knowledge gaps automatically.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-brand-600 text-white flex items-center justify-center">
              <Sparkles className="h-4 w-4" />
            </div>
            <span className="font-semibold text-base tracking-tight">KnowledgeOS</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button>
                  Open Dashboard <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost">Sign In</Button>
                </Link>
                <Link to="/register">
                  <Button>Get Started</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-16 pb-20 lg:pt-24 lg:pb-24">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="max-w-3xl mx-auto text-center"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-brand-200 dark:border-brand-800/80 bg-brand-50/70 dark:bg-brand-950/50 text-brand-700 dark:text-brand-300 text-xs font-medium mb-6">
              <Sparkles className="h-3.5 w-3.5" />
              <span>AI-Powered Personal Knowledge Management</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.1]">
              Turn scattered information into{' '}
              <span className="text-brand-600 dark:text-brand-400">
                connected, searchable and actionable
              </span>{' '}
              knowledge.
            </h1>

            <p className="mt-6 text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl mx-auto">
              KnowledgeOS unifies your documents, Markdown notes, semantic search, grounded Gemini
              Q&amp;A, concept graphs, quizzes, flashcards, and spaced repetition in one focused
              workspace.
            </p>

            <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button size="lg" className="w-full sm:w-auto">
                  {isAuthenticated ? 'Go to Workspace' : 'Get Started Free'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              {!isAuthenticated && (
                <Link to="/login">
                  <Button variant="outline" size="lg" className="w-full sm:w-auto">
                    Sign In to Existing Account
                  </Button>
                </Link>
              )}
            </div>
          </motion.div>
        </section>

        {/* Features */}
        <section className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/40 py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mb-12">
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                Everything you need to understand and retain complex material
              </h2>
              <p className="mt-2 text-slate-600 dark:text-slate-400">
                Built for students, developers, researchers, and lifelong learners who demand
                verifiable answers over generic chat.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {features.map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title} className="p-6 hover:border-brand-300 dark:hover:border-brand-700 transition-colors">
                    <div className="h-10 w-10 rounded-xl bg-brand-50 dark:bg-brand-950/70 text-brand-600 dark:text-brand-400 flex items-center justify-center mb-4">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold mb-2">{f.title}</h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                      {f.description}
                    </p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="py-20 max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight">How KnowledgeOS works</h2>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              From raw files to long-term mastery in three structured stages.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {steps.map((s) => (
              <Card key={s.step} className="p-6">
                <span className="text-xs font-mono font-semibold text-brand-600 dark:text-brand-400">
                  STEP {s.step}
                </span>
                <h3 className="text-lg font-semibold mt-2 mb-2">{s.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {s.desc}
                </p>
              </Card>
            ))}
          </div>
        </section>

        {/* Security & CTA */}
        <section className="border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900/40 py-16">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-3 py-1 rounded-full mb-4">
              <ShieldCheck className="h-4 w-4" />
              <span>Private HttpOnly Sessions &amp; Server-Side AI Keys</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-semibold">
              Ready to organize your knowledge base?
            </h2>
            <p className="mt-2 text-slate-600 dark:text-slate-400">
              Create your account and upload your first document in under a minute.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button size="lg">
                  {isAuthenticated ? 'Enter KnowledgeOS' : 'Create Account'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80 dark:border-slate-800 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Sparkles className="h-3.5 w-3.5 text-brand-600" />
            <span>KnowledgeOS — Turn scattered information into connected, searchable and actionable knowledge.</span>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-slate-200">
              Sign In
            </Link>
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-slate-200">
              Sign Up
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
