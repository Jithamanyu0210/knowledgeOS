import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  BarChart3,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Compass,
  FileQuestion,
  FolderKanban,
  History,
  Layers,
  LayoutDashboard,
  LogOut,
  Map as MapIcon,
  Menu,
  MessageSquare,
  Mic,
  Moon,
  Network,
  Search,
  Settings,
  Sparkles,
  StickyNote,
  Sun,
  Timer,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useToast } from '../../context/ToastContext';
import { cn } from '../../utils/format';
import { SemanticSearchModal } from '../common/SemanticSearchModal';

const navGroups = [
  {
    label: 'Workspace',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/knowledge', label: 'My Knowledge', icon: FolderKanban },
      { to: '/notes', label: 'Notes', icon: StickyNote },
    ],
  },
  {
    label: 'AI & Discovery',
    items: [
      { to: '/assistant', label: 'AI Assistant', icon: MessageSquare },
      { to: '/graph', label: 'Knowledge Graph', icon: Network },
    ],
  },
  {
    label: 'Active Learning',
    items: [
      { to: '/quizzes', label: 'Quizzes', icon: FileQuestion },
      { to: '/flashcards', label: 'Flashcards', icon: Layers },
      { to: '/gaps', label: 'Gap Detector', icon: AlertTriangle },
      { to: '/revision', label: 'Smart Revision', icon: CalendarClock },
      { to: '/roadmap', label: 'Study Roadmap', icon: Compass },
    ],
  },
  {
    label: 'Learning Experience',
    items: [
      { to: '/timeline', label: 'Learning Journey Timeline', icon: History },
      { to: '/roadmap?mode=ai', label: 'AI Study Roadmap', icon: Compass },
      { to: '/assistant?feature=voice', label: 'Voice-Based AI Learning', icon: Mic },
      { to: '/focus', label: 'Focus & Study Mode', icon: Timer },
      { to: '/mastery', label: 'Knowledge Mastery Map', icon: MapIcon },
    ],
  },
  {
    label: 'Progress',
    items: [
      { to: '/badges', label: 'Badges', icon: Award },
      { to: '/levels', label: 'Levels', icon: Trophy },
      { to: '/xp', label: 'XP', icon: Zap },
    ],
  },
  {
    label: 'Insights',
    items: [
      { to: '/analytics', label: 'Analytics', icon: BarChart3 },
      { to: '/settings', label: 'Settings', icon: Settings },
    ],
  },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [progressOpen, setProgressOpen] = useState(() =>
    ['/badges', '/levels', '/xp'].includes(location.pathname)
  );
  const [activeLearningOpen, setActiveLearningOpen] = useState(() =>
    ['/quizzes', '/flashcards', '/gaps', '/revision', '/roadmap'].includes(location.pathname)
  );
  const [newFeaturesOpen, setNewFeaturesOpen] = useState(() =>
    ['/timeline', '/focus', '/mastery'].includes(location.pathname)
  );

  const handleLogout = async () => {
    setProfileOpen(false);
    await logout();
    toast('Signed out successfully', 'info');
    navigate('/login', { replace: true });
  };

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <div className="h-16 px-5 flex items-center gap-2.5 border-b border-slate-200/80 dark:border-slate-800">
        <div className="h-8 w-8 rounded-lg bg-brand-600 text-white flex items-center justify-center shadow-sm">
          <Sparkles className="h-4 w-4" />
        </div>
        <div className="leading-tight">
          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            KnowledgeOS
          </div>
        </div>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-4">
        {navGroups
          .filter((group) => group.label !== 'Insights')
          .map((group) => {
            const isProgress = group.label === 'Progress';
            const isActiveLearning = group.label === 'Active Learning';
            const isLearningExperience = group.label === 'Learning Experience';
            const isDropdown = isProgress || isActiveLearning || isLearningExperience;
            const isOpen = isProgress
              ? progressOpen
              : isActiveLearning
              ? activeLearningOpen
              : isLearningExperience
              ? newFeaturesOpen
              : true;
            const toggle = () => {
              if (isProgress) setProgressOpen((p) => !p);
              if (isActiveLearning) setActiveLearningOpen((p) => !p);
              if (isLearningExperience) setNewFeaturesOpen((p) => !p);
            };

            const headerStyles = isLearningExperience
              ? 'border border-brand-200 dark:border-brand-800/80 bg-brand-50/70 dark:bg-brand-950/40 text-brand-700 dark:text-brand-300 hover:bg-brand-100/70 dark:hover:bg-brand-900/50'
              : isActiveLearning
              ? 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              : 'border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/40 text-slate-600 dark:text-slate-300 hover:bg-slate-100/70 dark:hover:bg-slate-800/70';

            return (
              <div key={group.label}>
                {isDropdown ? (
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={toggle}
                    className={cn(
                      'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors',
                      headerStyles
                    )}
                  >
                    <span>{group.label}</span>
                    {isOpen ? (
                      <ChevronUp className="h-4 w-4 shrink-0" />
                    ) : (
                      <ChevronDown className="h-4 w-4 shrink-0" />
                    )}
                  </button>
                ) : (
                  <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {group.label}
                  </div>
                )}

                {(!isDropdown || isOpen) && (
                  <div className={cn('space-y-0.5', isDropdown && 'mt-1.5 pl-2 border-l border-slate-200 dark:border-slate-800 ml-2')}>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <NavLink
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          className={({ isActive }) =>
                            cn(
                              'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                              isActive
                                ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                            )
                          }
                        >
                          <Icon className="h-4 w-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                        </NavLink>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
      </nav>

      {/* Pinned bottom Insights section */}
      {navGroups
        .filter((group) => group.label === 'Insights')
        .map((group) => (
          <div
            key={group.label}
            className="mt-auto shrink-0 border-t border-slate-200/80 dark:border-slate-800 px-3 py-3"
          >
            <div className="px-3 mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              {group.label}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300'
                          : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-50 w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-16 border-b border-slate-200/80 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex items-center gap-2.5 w-full max-w-md h-9 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 text-sm text-slate-400 hover:border-slate-300 dark:hover:border-slate-600 transition-colors"
            >
              <Search className="h-4 w-4 shrink-0" />
              <span className="truncate">Semantic search across documents & notes...</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              aria-label="Toggle theme"
              title={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} mode`}
            >
              {resolvedTheme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((p) => !p)}
                className="flex items-center gap-2 h-9 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <div className="h-6 w-6 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center">
                  {user?.name?.charAt(0).toUpperCase() || 'U'}
                </div>
                <span className="hidden sm:block text-sm font-medium text-slate-700 dark:text-slate-200 max-w-[120px] truncate">
                  {user?.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>

              {profileOpen && (
                <>
                  <div
                    className="fixed inset-0 z-10"
                    onClick={() => setProfileOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-lg py-1.5 z-20">
                    <div className="px-3.5 py-2 border-b border-slate-100 dark:border-slate-800">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {user?.name}
                      </div>
                      <div className="text-xs text-slate-500 truncate">{user?.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/settings');
                      }}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Settings className="h-4 w-4" />
                      <span>Settings</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="w-full flex items-center gap-2 px-3.5 py-2 text-sm text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>

      <SemanticSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
