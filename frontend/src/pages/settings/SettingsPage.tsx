import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  Award,
  Cpu,
  Flame,
  Globe,
  KeyRound,
  LogOut,
  Trash2,
  Trophy,
  User,
  Zap,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { analyticsApi, authApi, settingsApi } from '../../services/api';
import { formatDate, formatRelativeTime } from '../../utils/format';
import { Button, Card, Input, PageHeader, Skeleton } from '../../components/ui/Primitives';
import { BadgesPage } from '../gamification/BadgesPage';
import { LevelsPage } from '../gamification/LevelsPage';
import { XpPage } from '../gamification/XpPage';

type SettingsTab = 'profile' | 'progress' | 'preferences' | 'security';
type ProgressSection = 'overview' | 'badges' | 'levels' | 'xp';

export function SettingsPage({ defaultTab }: { defaultTab?: SettingsTab }) {
  const { user, setUser, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const tabParam = searchParams.get('tab') as SettingsTab | null;
  const activeTab: SettingsTab =
    tabParam && ['profile', 'progress', 'preferences', 'security'].includes(tabParam)
      ? tabParam
      : defaultTab || 'profile';

  const sectionParam = searchParams.get('section') as ProgressSection | null;
  const activeProgressSection: ProgressSection =
    sectionParam && ['overview', 'badges', 'levels', 'xp'].includes(sectionParam)
      ? sectionParam
      : 'overview';

  const setTab = (tab: SettingsTab, section?: ProgressSection) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    if (section) next.set('section', section);
    else if (tab !== 'progress') next.delete('section');
    setSearchParams(next, { replace: true });
  };

  const [name, setName] = useState(user?.name || '');
  const [aiTone, setAiTone] = useState<'concise' | 'detailed' | 'academic'>('detailed');
  const [aiMaxCitations, setAiMaxCitations] = useState(5);
  const [dailyRevisionGoal, setDailyRevisionGoal] = useState(5);
  const [aiResponseLanguage, setAiResponseLanguage] = useState('auto');
  const [summaryOutputLanguage, setSummaryOutputLanguage] = useState('auto');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState('');

  const { data: settings } = useQuery({
    queryKey: ['settings'],
    queryFn: settingsApi.get,
  });

  const { data: analytics, isLoading: analyticsLoading } = useQuery({
    queryKey: ['analytics', 'overview'],
    queryFn: analyticsApi.overview,
    enabled: activeTab === 'profile' || activeTab === 'progress',
  });

  useEffect(() => {
    if (settings) {
      setAiTone(settings.aiPreferredTone);
      setAiMaxCitations(settings.aiMaxCitations);
      setDailyRevisionGoal(settings.dailyRevisionGoal);
      setAiResponseLanguage(settings.aiResponseLanguage || 'auto');
      setSummaryOutputLanguage(settings.summaryOutputLanguage || 'auto');
    }
  }, [settings]);

  const profileMutation = useMutation({
    mutationFn: () => authApi.updateProfile(name),
    onSuccess: (updated) => {
      setUser(updated);
      toast('Profile updated', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const settingsMutation = useMutation({
    mutationFn: (patch: {
      aiPreferredTone?: 'concise' | 'detailed' | 'academic';
      aiMaxCitations?: number;
      dailyRevisionGoal?: number;
      aiResponseLanguage?: string;
      summaryOutputLanguage?: string;
    }) => settingsApi.update(patch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['settings'] });
      toast('Preferences saved', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const passwordMutation = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword, newPassword, confirmPassword }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      toast('Password updated successfully', 'success');
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const deleteAccountMutation = useMutation({
    mutationFn: authApi.deleteAccount,
    onSuccess: () => {
      queryClient.clear();
      setUser(null);
      toast('Account permanently deleted', 'info');
      navigate('/', { replace: true });
    },
    onError: (err: Error) => toast(err.message, 'error'),
  });

  const languageOptions = [
    { value: 'auto', label: 'Auto (Match Document / Query)' },
    { value: 'English', label: 'English' },
    { value: 'Telugu', label: 'Telugu (తెలుగు)' },
    { value: 'Hindi', label: 'Hindi (हिन्दी)' },
    { value: 'Tamil', label: 'Tamil (தமிழ்)' },
    { value: 'Kannada', label: 'Kannada (ಕನ್ನಡ)' },
    { value: 'Spanish', label: 'Spanish' },
    { value: 'French', label: 'French' },
    { value: 'German', label: 'German' },
  ];

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title={activeTab === 'progress' ? 'Profile & Progress' : defaultTab === 'profile' ? 'Profile' : 'Settings'}
        description="Manage your personal details, learning progress, AI preferences, and account security."
        stats={
          analytics?.gamification
            ? [
                { label: 'Level', value: analytics.gamification.level, highlight: true },
                { label: 'XP', value: analytics.gamification.totalXp },
                { label: 'Streak', value: `${analytics.gamification.currentStreak}d` },
              ]
            : undefined
        }
      />

      {/* Section Navigation */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl p-1.5 kos-studio">
        {[
          { id: 'profile' as SettingsTab, label: 'Profile & Account', icon: User },
          { id: 'progress' as SettingsTab, label: 'Learning Progress', icon: Trophy },
          { id: 'preferences' as SettingsTab, label: 'Preferences', icon: Cpu },
          { id: 'security' as SettingsTab, label: 'Security', icon: KeyRound },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                active
                  ? 'bg-[#315fe8] text-white shadow-sm ring-2 ring-[#ffd84d]/60'
                  : 'text-[var(--kos-muted)] hover:bg-[var(--kos-surface)] hover:text-[var(--kos-text)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Profile & Account */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <Card className="p-6 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-[#315fe8] text-white flex items-center justify-center ring-2 ring-[#ffd84d]/50">
                <User className="h-4 w-4" />
              </div>
              <h2 className="font-display text-base font-bold">Profile &amp; Account Details</h2>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                profileMutation.mutate();
              }}
              className="grid grid-cols-1 sm:grid-cols-2 gap-4"
            >
              <div>
                <label className="kos-label">Full Name</label>
                <Input value={name} onChange={(e) => setName(e.target.value)} required />
              </div>
              <div>
                <label className="kos-label">Email Address</label>
                <Input value={user?.email || ''} disabled className="opacity-70" />
              </div>
              <div className="sm:col-span-2 flex items-center justify-between pt-1">
                <span className="font-mono text-xs text-[var(--kos-muted)]">
                  Member since {user?.createdAt ? formatDate(user.createdAt) : '—'}
                </span>
                <Button type="submit" size="sm" isLoading={profileMutation.isPending}>
                  Update Profile
                </Button>
              </div>
            </form>
          </Card>

          {/* Compact Learning Progress Summary inside Profile */}
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-8 w-8 rounded-xl bg-[#10182b] text-[#ffd84d] flex items-center justify-center">
                  <Trophy className="h-4 w-4" />
                </div>
                <h2 className="font-display text-base font-bold">Learning Progress</h2>
              </div>
              <Button size="sm" variant="highlight" onClick={() => setTab('progress', 'overview')}>
                View Full Progress
              </Button>
            </div>
            {analyticsLoading || !analytics ? (
              <Skeleton className="h-20" />
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="rounded-2xl bg-gradient-to-br from-[#10182b] to-[#172b59] text-white border border-[#315fe8]/30 p-3.5">
                  <div className="text-[#cbd5e1] flex items-center gap-1 font-mono text-[10px] uppercase">
                    <Flame className="h-3.5 w-3.5 text-[#ffd84d]" /> Streak
                  </div>
                  <div className="font-mono text-xl font-bold text-[#ffd84d] mt-1 tabular-nums">
                    {analytics.gamification?.currentStreak ?? 0}d
                  </div>
                </div>
                <div className="rounded-2xl bg-[#eef3ff] dark:bg-[#172b59]/60 border border-[#315fe8]/25 p-3.5">
                  <div className="text-[var(--kos-muted)] flex items-center gap-1 font-mono text-[10px] uppercase">
                    <Trophy className="h-3.5 w-3.5 text-[#315fe8]" /> Level
                  </div>
                  <div className="font-mono text-xl font-bold mt-1 tabular-nums">
                    Lv {analytics.gamification?.level ?? 1}
                  </div>
                </div>
                <div className="rounded-2xl bg-[#fff2b8]/70 dark:bg-[#ffd84d]/15 border border-[#ffd84d]/70 p-3.5">
                  <div className="text-[#172b59] dark:text-[#fff2b8] flex items-center gap-1 font-mono text-[10px] uppercase">
                    <Zap className="h-3.5 w-3.5" /> Total XP
                  </div>
                  <div className="font-mono text-xl font-bold text-[#10182b] dark:text-[#ffd84d] mt-1 tabular-nums">
                    {analytics.gamification?.totalXp ?? 0} XP
                  </div>
                </div>
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3">
                  <div className="text-slate-500 flex items-center gap-1">
                    <Award className="h-3.5 w-3.5 text-emerald-500" /> Badges
                  </div>
                  <div className="text-lg font-bold mt-1">
                    {(analytics.gamification?.badges ?? []).filter((b) => b.unlocked).length} /{' '}
                    {(analytics.gamification?.badges ?? []).length}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      )}

      {/* Full Learning Progress Section */}
      {activeTab === 'progress' && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'overview' as ProgressSection, label: 'Overview' },
              { id: 'badges' as ProgressSection, label: 'Badges' },
              { id: 'levels' as ProgressSection, label: 'Levels' },
              { id: 'xp' as ProgressSection, label: 'XP' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setTab('progress', s.id)}
                className={`px-3 py-1.5 rounded-lg text-xs border transition-colors ${
                  activeProgressSection === s.id
                    ? 'border-brand-500 bg-brand-50 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 font-semibold'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-brand-400'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>

          {activeProgressSection === 'badges' ? (
            <BadgesPage />
          ) : activeProgressSection === 'levels' ? (
            <LevelsPage />
          ) : activeProgressSection === 'xp' ? (
            <XpPage />
          ) : analyticsLoading || !analytics ? (
            <Skeleton className="h-64" />
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <Card className="p-4">
                  <div className="kos-label">Current Streak</div>
                  <div className="font-display text-2xl font-bold mt-1">
                    {analytics.gamification?.currentStreak ?? 0}{' '}
                    {(analytics.gamification?.currentStreak ?? 0) === 1 ? 'day' : 'days'}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-0.5">
                    Longest: {analytics.gamification?.longestStreak ?? 0}d
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="kos-label">Level &amp; XP</div>
                  <div className="font-display text-2xl font-bold mt-1">
                    Level {analytics.gamification?.level ?? 1}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-0.5">
                    {analytics.gamification?.totalXp ?? 0} total XP
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="kos-label">Documents &amp; Notes</div>
                  <div className="font-display text-2xl font-bold mt-1">
                    {analytics.totals.documents + analytics.totals.notes}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-0.5">
                    {analytics.totals.documents} {analytics.totals.documents === 1 ? 'doc' : 'docs'} •{' '}
                    {analytics.totals.notes} {analytics.totals.notes === 1 ? 'note' : 'notes'}
                  </div>
                </Card>
                <Card className="p-4">
                  <div className="kos-label">Avg Quiz Score</div>
                  <div className="font-display text-2xl font-bold mt-1">
                    {Math.round(analytics.totals.averageQuizScore)}%
                  </div>
                  <div className="font-mono text-[11px] text-[var(--kos-muted)] mt-0.5">
                    {analytics.totals.quizAttempts}{' '}
                    {analytics.totals.quizAttempts === 1 ? 'attempt' : 'attempts'}
                  </div>
                </Card>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="p-5 space-y-3">
                  <h3 className="font-display text-base font-bold">Learning Statistics</h3>
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/45 p-3">
                      <div className="text-[var(--kos-muted)]">Flashcards Reviewed</div>
                      <div className="font-mono text-lg font-bold mt-0.5">
                        {analytics.totals.flashcardReviews}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/45 p-3">
                      <div className="text-[var(--kos-muted)]">Revisions Completed</div>
                      <div className="font-mono text-lg font-bold mt-0.5">
                        {analytics.totals.completedRevisions}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/45 p-3">
                      <div className="text-[var(--kos-muted)]">Active Days</div>
                      <div className="font-mono text-lg font-bold mt-0.5">
                        {analytics.gamification?.totalActiveDays ?? 0}
                      </div>
                    </div>
                    <div className="rounded-xl border border-[var(--kos-border)] bg-[var(--kos-surface-muted)]/45 p-3">
                      <div className="text-[var(--kos-muted)]">AI Conversations</div>
                      <div className="font-mono text-lg font-bold mt-0.5">
                        {analytics.totals.conversations}
                      </div>
                    </div>
                  </div>
                </Card>

                <Card className="p-5 space-y-3">
                  <h3 className="font-display text-base font-bold">Recent Study Activity</h3>
                  {analytics.recentActivity.length === 0 ? (
                    <p className="text-xs text-[var(--kos-muted)]">No study activity recorded yet.</p>
                  ) : (
                    <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                      {analytics.recentActivity.slice(0, 8).map((act) => (
                        <div
                          key={act.id}
                          className="flex items-center justify-between gap-2 text-xs border-b border-[var(--kos-border)] pb-2 last:border-b-0"
                        >
                          <span className="truncate font-medium">{act.title}</span>
                          <span className="font-mono text-[10px] text-[var(--kos-muted)] shrink-0">
                            {formatRelativeTime(act.createdAt)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Preferences */}
      {activeTab === 'preferences' && (
        <div className="space-y-6">
          {/* Language Preferences */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-semibold">Language Preferences</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">AI Response Language</label>
            <select
              value={aiResponseLanguage}
              onChange={(e) => setAiResponseLanguage(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {languageOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Document Summary Output Language</label>
            <select
              value={summaryOutputLanguage}
              onChange={(e) => setSummaryOutputLanguage(e.target.value)}
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              {languageOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
        <Button
          type="button"
          size="sm"
          isLoading={settingsMutation.isPending}
          onClick={() =>
            settingsMutation.mutate({ aiResponseLanguage, summaryOutputLanguage })
          }
        >
          Save Languages
        </Button>
      </Card>

      {/* AI Preferences */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-semibold">AI &amp; Study Preferences</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            settingsMutation.mutate({
              aiPreferredTone: aiTone,
              aiMaxCitations,
              dailyRevisionGoal,
            });
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Response Tone</label>
            <select
              value={aiTone}
              onChange={(e) =>
                setAiTone(e.target.value as 'concise' | 'detailed' | 'academic')
              }
              className="w-full h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 text-sm"
            >
              <option value="concise">Concise &amp; Direct</option>
              <option value="detailed">Detailed &amp; Structured</option>
              <option value="academic">Academic &amp; Rigorous</option>
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Max RAG Citations</label>
              <Input
                type="number"
                min={1}
                max={10}
                value={aiMaxCitations}
                onChange={(e) => setAiMaxCitations(Number(e.target.value))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Daily Revision Goal</label>
              <Input
                type="number"
                min={1}
                max={50}
                value={dailyRevisionGoal}
                onChange={(e) => setDailyRevisionGoal(Number(e.target.value))}
              />
            </div>
          </div>
          <Button type="submit" size="sm" isLoading={settingsMutation.isPending}>
            Save Preferences
          </Button>
        </form>
      </Card>
        </div>
      )}

      {/* Security: Password Change & Logout */}
      {activeTab === 'security' && (
        <div className="space-y-6">
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <KeyRound className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-semibold">Change Password</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            passwordMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <Input
            type="password"
            placeholder="Current password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
          />
          <Input
            type="password"
            placeholder="New password (min 8)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            required
          />
          <Input
            type="password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />
          <div className="sm:col-span-3 flex items-center justify-between pt-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                await logout();
                navigate('/login', { replace: true });
              }}
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </Button>
            <Button type="submit" size="sm" isLoading={passwordMutation.isPending}>
              Update Password
            </Button>
          </div>
        </form>
      </Card>

      {/* Danger Zone */}
      <Card className="p-6 border-rose-200 dark:border-rose-900/60 space-y-3">
        <div className="flex items-center gap-2 text-rose-600 dark:text-rose-400">
          <AlertTriangle className="h-4 w-4" />
          <h2 className="text-sm font-semibold">Danger Zone — Delete Account</h2>
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Permanently delete your account, uploaded files, notes, quizzes, flashcards, and
          analytics. Type <strong>DELETE</strong> to confirm.
        </p>
        <div className="flex flex-col sm:flex-row gap-2">
          <Input
            value={deleteConfirm}
            onChange={(e) => setDeleteConfirm(e.target.value)}
            placeholder="Type DELETE"
            className="sm:max-w-xs"
          />
          <Button
            variant="danger"
            size="sm"
            disabled={deleteConfirm !== 'DELETE'}
            isLoading={deleteAccountMutation.isPending}
            onClick={() => deleteAccountMutation.mutate()}
          >
            <Trash2 className="h-4 w-4" />
            Delete My Account
          </Button>
        </div>
      </Card>
        </div>
      )}
    </div>
  );
}
