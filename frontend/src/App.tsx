import { Loader2 } from 'lucide-react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/common/ProtectedRoute';
import { PublicAuthRoute } from './components/common/PublicAuthRoute';
import { AppLayout } from './components/layout/AppLayout';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/auth/ResetPasswordPage';
import { DashboardPage } from './pages/dashboard/DashboardPage';
import { KnowledgePage } from './pages/knowledge/KnowledgePage';
import { AssistantPage } from './pages/assistant/AssistantPage';
import { GraphPage } from './pages/graph/GraphPage';
import { NotesPage } from './pages/notes/NotesPage';
import { QuizzesPage } from './pages/quizzes/QuizzesPage';
import { FlashcardsPage } from './pages/flashcards/FlashcardsPage';
import { GapsPage } from './pages/gaps/GapsPage';
import { RevisionPage } from './pages/revision/RevisionPage';
import { AnalyticsPage } from './pages/analytics/AnalyticsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { TimelinePage } from './pages/timeline/TimelinePage';
import { RoadmapPage } from './pages/roadmap/RoadmapPage';
import { FocusPage } from './pages/focus/FocusPage';
import { MasteryMapPage } from './pages/mastery/MasteryMapPage';

function HomeRedirect() {
  const { isAuthenticated, isLoading } = useAuth();
  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 gap-3">
        <img
          src="/mindmap-logo.png"
          alt="MindMap logo"
          className="h-11 w-11 rounded-2xl object-cover shadow-sm"
        />
        <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Checking your session...</span>
        </div>
      </div>
    );
  }
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : <LandingPage />;
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 30_000,
    },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<HomeRedirect />} />

                <Route
                  path="/login"
                  element={
                    <PublicAuthRoute>
                      <LoginPage />
                    </PublicAuthRoute>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <PublicAuthRoute>
                      <RegisterPage />
                    </PublicAuthRoute>
                  }
                />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />

                <Route
                  element={
                    <ProtectedRoute>
                      <AppLayout />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/dashboard" element={<DashboardPage />} />
                  <Route path="/knowledge" element={<KnowledgePage />} />
                  <Route path="/assistant" element={<AssistantPage />} />
                  <Route path="/graph" element={<GraphPage />} />
                  <Route path="/notes" element={<NotesPage />} />
                  <Route path="/quizzes" element={<QuizzesPage />} />
                  <Route path="/flashcards" element={<FlashcardsPage />} />
                  <Route path="/gaps" element={<GapsPage />} />
                  <Route path="/revision" element={<RevisionPage />} />
                  <Route path="/badges" element={<Navigate to="/profile?tab=progress&section=badges" replace />} />
                  <Route path="/levels" element={<Navigate to="/profile?tab=progress&section=levels" replace />} />
                  <Route path="/xp" element={<Navigate to="/profile?tab=progress&section=xp" replace />} />
                  <Route path="/progress" element={<Navigate to="/profile?tab=progress" replace />} />
                  <Route path="/profile" element={<SettingsPage defaultTab="profile" />} />
                  <Route path="/timeline" element={<TimelinePage />} />
                  <Route path="/roadmap" element={<RoadmapPage />} />
                  <Route path="/focus" element={<FocusPage />} />
                  <Route path="/mastery" element={<MasteryMapPage />} />
                  <Route path="/analytics" element={<AnalyticsPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
