import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BrainCircuit,
  CalendarClock,
  ChevronDown,
  FileSearch,
  FileText,
  Layers,
  Moon,
  Network,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { Button, Card } from '../components/ui/Primitives';

const features = [
  {
    icon: FileText,
    title: 'Multi-Format Knowledge Hub',
    description:
      'Upload PDF, DOCX, TXT, Markdown, and image files. Extract structured text with page traceability and build compact study PDFs.',
  },
  {
    icon: FileSearch,
    title: 'Grounded RAG AI Assistant',
    description:
      'Ask standard, marks-based, or topic-summary questions across your documents with inline source citations and voice mode.',
  },
  {
    icon: Network,
    title: 'Visual Knowledge Graph',
    description:
      'Automatically map concepts and relationships from your uploads so you can explore how every topic connects.',
  },
  {
    icon: BrainCircuit,
    title: 'Quizzes & Gap Detector',
    description:
      'Generate unique MCQs, True/False, and Fill-in-the-Blank quizzes, then surface weak concepts from real attempt data.',
  },
  {
    icon: Layers,
    title: 'Active Recall Flashcards',
    description:
      'Review AI-generated or personal flashcards with flip animations, difficulty ratings, and Last-Minute Notes.',
  },
  {
    icon: CalendarClock,
    title: 'Smart Revision & Roadmaps',
    description:
      'Stay consistent with SM-2 spaced repetition, daily revision plans, and AI or manual study roadmaps.',
  },
];

const steps = [
  {
    num: '01',
    title: 'Upload your knowledge',
    desc: 'Bring PDFs, lecture notes, Word docs, Markdown files, and study images into one structured library.',
  },
  {
    num: '02',
    title: 'Understand using AI',
    desc: 'Generate quick, detailed, exam-prep, chapter-wise, or complete study notes backed strictly by your sources.',
  },
  {
    num: '03',
    title: 'Connect related concepts',
    desc: 'Build a visual knowledge graph showing prerequisites, definitions, and relationships across documents.',
  },
  {
    num: '04',
    title: 'Test your understanding',
    desc: 'Take customizable quizzes and review active-recall flashcards grounded in the exact material you uploaded.',
  },
  {
    num: '05',
    title: 'Identify learning gaps',
    desc: 'Spot weak or overdue topics from real assessment performance instead of guessing what to revise next.',
  },
  {
    num: '06',
    title: 'Improve and remember',
    desc: 'Follow spaced revision schedules, focus sessions, and study roadmaps that keep knowledge sharp long-term.',
  },
];

const faqs = [
  {
    q: 'Are AI answers grounded in my uploaded files?',
    a: 'Yes. The RAG assistant retrieves matching chunks from your authorized documents and cites exact document titles and page numbers.',
  },
  {
    q: 'Can I generate complete study PDFs from long documents?',
    a: 'Yes. Large PDFs are processed section-by-section with zero accidental blank pages so headings, definitions, examples, code blocks, and tables stay intact.',
  },
  {
    q: 'Do both dark and light themes work everywhere?',
    a: 'Yes. Toggle once from the top taskbar and every page, modal, chart, checkbox, and editor switches cleanly between Daybreak night and daylight.',
  },
];

export function LandingPage() {
  const { isAuthenticated } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const [activeStep, setActiveStep] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen flex flex-col bg-[var(--kos-bg)] text-[var(--kos-text)]">
      {/* Theme-Aware Header: Crisp Daylight in Light Mode, Deep Navy in Dark Mode */}
      <header className="sticky top-0 z-30 border-b border-[var(--kos-border)] bg-white/90 text-[#10182b] dark:border-white/10 dark:bg-[#0c111e]/95 dark:text-white backdrop-blur-md transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <img
              src="/mindmap-logo.png"
              alt="MindMap logo"
              className="h-9 w-9 rounded-xl object-cover shadow-sm shrink-0"
            />
            <span className="font-display font-bold text-base tracking-tight">
              Mind<span className="kos-highlight ml-0.5 !px-1.5 !py-0">Map</span>
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#4f5d7a] dark:text-[#cbd5e1]">
            <a href="#home" className="hover:text-[#315fe8] dark:hover:text-[#ffd84d] transition-colors">
              Home
            </a>
            <a href="#features" className="hover:text-[#315fe8] dark:hover:text-[#ffd84d] transition-colors">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-[#315fe8] dark:hover:text-[#ffd84d] transition-colors">
              How It Works
            </a>
            <a href="#faq" className="hover:text-[#315fe8] dark:hover:text-[#ffd84d] transition-colors">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="h-9 w-9 rounded-full border border-[var(--kos-border)] bg-[var(--kos-surface-muted)] text-[#10182b] dark:border-white/20 dark:bg-white/5 dark:text-white flex items-center justify-center hover:border-[#315fe8] dark:hover:border-[#ffd84d] transition-colors"
              aria-label="Toggle theme"
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4 text-[#ffd84d]" />
              ) : (
                <Moon className="h-4 w-4 text-[#315fe8]" />
              )}
            </button>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button variant="highlight" size="sm">
                  Dashboard <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-[#10182b] hover:bg-[#eef3ff] dark:text-white dark:hover:bg-white/10"
                  >
                    Sign In
                  </Button>
                </Link>
                <Link to="/register">
                  <Button variant="highlight" size="sm">
                    Get Started
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Exact Dashboard Deep-Navy -> Royal-Cobalt Hero Banner */}
        <section
          id="home"
          className="relative overflow-hidden bg-gradient-to-br from-[#10182b] via-[#172b59] to-[#2647ab] text-white pt-16 pb-24 lg:pt-24 lg:pb-28 border-b border-[#315fe8]/30"
        >
          <div className="pointer-events-none absolute -top-24 -right-20 h-96 w-96 rounded-full bg-[#ffd84d]/18 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-28 left-12 h-80 w-80 rounded-full bg-[#315fe8]/35 blur-3xl" />
          <div className="relative max-w-6xl mx-auto px-4 sm:px-6 text-center space-y-6">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="space-y-6"
            >
              <h1 className="font-display text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-tight leading-[1.2] text-white">
                Turn Your <span className="kos-highlight">Knowledge</span> Into{' '}
                <span className="underline decoration-[#ffd84d] decoration-4 underline-offset-8">
                  Intelligence.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-[#dbe4f8] max-w-2xl mx-auto leading-relaxed">
                Your personal AI-powered learning workspace to organise knowledge, understand
                concepts, identify learning gaps and remember what matters.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                  <Button variant="highlight" size="lg">
                    Get Started <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link to="/login">
                  <Button
                    variant="outline"
                    size="lg"
                    className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:border-[#ffd84d]/70"
                  >
                    Sign In
                  </Button>
                </Link>
              </div>
            </motion.div>

            {/* Preview Trio */}
            <div className="pt-12 max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
              <div className="rounded-2xl border border-white/15 border-t-2 border-t-[#ffd84d] bg-white/10 backdrop-blur-md text-white p-5 space-y-2.5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#ffd84d]">
                  01 · Library
                </div>
                <div className="font-display text-lg font-bold text-white">
                  Structured Study Notes
                </div>
                <p className="text-xs text-[#dbe4f8] leading-relaxed">
                  Multi-page PDFs extracted with page references, topic outlines, and compact
                  validated PDF exports.
                </p>
              </div>

              <div className="rounded-2xl border border-[#ffd84d]/80 bg-[#ffd84d] text-[#10182b] p-5 space-y-2.5 shadow-xl">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider">
                  02 · RAG AI
                </div>
                <div className="font-display text-lg font-bold">
                  Marks-Based Answers With Citations
                </div>
                <p className="text-xs text-[#172b59] leading-relaxed">
                  Ask 2, 5, 8, 10, or 15-mark exam questions grounded directly in your uploaded
                  documents.
                </p>
              </div>

              <div className="rounded-2xl border border-white/15 border-t-2 border-t-[#ffd84d] bg-white/10 backdrop-blur-md text-white p-5 space-y-2.5">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#ffd84d]">
                  03 · Retention
                </div>
                <div className="font-display text-lg font-bold text-white">
                  Adaptive Active Recall
                </div>
                <p className="text-xs text-[#dbe4f8] leading-relaxed">
                  Deduplicated quizzes, flip flashcards, gap detection, and SM-2 spaced revision
                  schedules.
                </p>
              </div>
            </div>
          </div>
        </section>

        <div className="kos-sunrise-line" />

        {/* Daylight Features Section */}
        <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
          <div className="max-w-2xl mb-10">
            <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
              Built for <span className="kos-highlight">deep</span> understanding.
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <Card
                  key={feat.title}
                  className="p-6 hover:-translate-y-0.5 hover:border-[#315fe8] hover:shadow-lift"
                >
                  <div className="h-11 w-11 rounded-2xl bg-[#315fe8] text-white flex items-center justify-center mb-4 ring-4 ring-[#fff2b8] dark:ring-[#ffd84d]/20">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="font-display text-lg font-bold tracking-tight">{feat.title}</h3>
                  <p className="text-sm text-[var(--kos-muted)] mt-2 leading-relaxed">
                    {feat.description}
                  </p>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Interactive Daybreak 6-Step Picker */}
        <section
          id="how-it-works"
          className="border-y border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/70 py-20"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
                Six steps from document to <span className="kos-highlight">mastery</span>.
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 space-y-2">
                {steps.map((s, idx) => {
                  const active = activeStep === idx;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => setActiveStep(idx)}
                      className={`w-full text-left px-4 py-3 rounded-2xl border transition-all flex items-center gap-3 ${
                        active
                          ? 'bg-[#315fe8] border-[#315fe8] text-white shadow-sm'
                          : 'bg-[var(--kos-surface)] border-[var(--kos-border)] hover:border-[#315fe8]/50'
                      }`}
                    >
                      <span
                        className={`font-mono text-xs font-semibold px-2 py-0.5 rounded-full ${
                          active
                            ? 'bg-[#ffd84d] text-[#10182b]'
                            : 'bg-[#eef3ff] text-[#172b59] dark:bg-[#222838] dark:text-[#ffd84d]'
                        }`}
                      >
                        {s.num}
                      </span>
                      <span className="font-display font-bold text-sm">{s.title}</span>
                    </button>
                  );
                })}
              </div>

              <Card className="lg:col-span-7 p-8 space-y-4 border-[#315fe8]/30">
                <div className="font-mono text-xs font-semibold text-[#315fe8] dark:text-[#ffd84d]">
                  STEP {steps[activeStep].num} OF 06
                </div>
                <h3 className="font-display text-2xl sm:text-3xl font-bold">
                  {steps[activeStep].title}
                </h3>
                <p className="text-sm sm:text-base text-[var(--kos-muted)] leading-relaxed">
                  {steps[activeStep].desc}
                </p>
                <div className="pt-2">
                  <label className="inline-flex items-center gap-2.5 text-xs font-medium text-[var(--kos-text)]">
                    <input type="checkbox" checked readOnly />
                    <span>Included in every MindMap workspace</span>
                  </label>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="max-w-3xl mx-auto px-4 sm:px-6 py-20 space-y-6">
          <div className="text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight">Common questions</h2>
          </div>

          <div className="space-y-3">
            {faqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <Card key={item.q} className="overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="font-display text-sm sm:text-base font-bold">{item.q}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#315fe8] transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-sm text-[var(--kos-muted)] leading-relaxed border-t border-[var(--kos-border)] pt-3">
                      {item.a}
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </section>

        {/* Theme-Aware Closing CTA */}
        <section className="max-w-5xl mx-auto px-4 sm:px-6 pb-20">
          <Card className="p-8 sm:p-14 text-center bg-gradient-to-br from-[#eef3ff] via-[#dce6ff] to-[#fff2b8]/65 text-[#10182b] border-[#315fe8]/25 dark:from-[#10182b] dark:via-[#172b59] dark:to-[#315fe8] dark:text-white dark:border-[#315fe8]/40 rounded-3xl space-y-5">
            <h2 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
              Build a <span className="kos-highlight">smarter</span> way to learn.
            </h2>
            <p className="text-sm sm:text-base text-[#4f5d7a] dark:text-[#dbe4f8] max-w-xl mx-auto">
              Create your workspace, upload your first document, and experience focused AI-assisted
              active learning.
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-3">
              <Link to={isAuthenticated ? '/dashboard' : '/register'}>
                <Button variant="highlight" size="lg">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/login">
                <Button
                  size="lg"
                  variant="outline"
                  className="bg-white border-[#315fe8]/30 text-[#10182b] hover:bg-[#eef3ff] dark:bg-white/10 dark:border-white/25 dark:text-white dark:hover:bg-white/20"
                >
                  Sign In
                </Button>
              </Link>
            </div>
          </Card>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[var(--kos-border)] bg-[var(--kos-surface)] pt-12 pb-8 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex flex-col sm:flex-row justify-between gap-6 pb-8">
            <div className="space-y-2 max-w-xs">
              <div className="flex items-center gap-2">
                <img
                  src="/mindmap-logo.png"
                  alt="MindMap logo"
                  className="h-8 w-8 rounded-lg object-cover shrink-0"
                />
                <span className="font-display font-bold text-sm">MindMap</span>
              </div>
              <p className="text-xs text-[var(--kos-muted)]">
                AI-powered personal knowledge management and active learning platform.
              </p>
            </div>

            <div className="flex flex-wrap gap-8 text-xs font-medium text-[var(--kos-muted)]">
              <a href="#features" className="hover:text-[#315fe8]">
                Features
              </a>
              <a href="#how-it-works" className="hover:text-[#315fe8]">
                How It Works
              </a>
              <Link to="/login" className="hover:text-[#315fe8]">
                Sign In
              </Link>
              <Link to="/register" className="hover:text-[#315fe8]">
                Register
              </Link>
            </div>
          </div>

          <div className="font-display text-[clamp(2.8rem,11vw,9rem)] font-bold tracking-tight leading-none text-[#315fe8]/10 dark:text-[#ffd84d]/10 select-none text-center">
            MindMap
          </div>
        </div>
      </footer>
    </div>
  );
}
