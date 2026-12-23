import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Cpu, Globe, KeyRound, LogOut, Trash2, User } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { authApi, settingsApi } from '../../services/api';
import { formatDate } from '../../utils/format';
import { Button, Card, Input, PageHeader } from '../../components/ui/Primitives';

export function SettingsPage() {
  const { user, setUser, logout } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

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
    <div className="space-y-6 max-w-4xl">
      <PageHeader title="Settings" />

      {/* Profile & Account */}
      <Card className="p-6 space-y-4">
        <div className="flex items-center gap-2">
          <User className="h-4 w-4 text-brand-600" />
          <h2 className="text-sm font-semibold">Profile &amp; Account Details</h2>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            profileMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        >
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <Input value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email Address</label>
            <Input value={user?.email || ''} disabled className="opacity-70" />
          </div>
          <div className="sm:col-span-2 flex items-center justify-between pt-1">
            <span className="text-xs text-slate-500">
              Member since {user?.createdAt ? formatDate(user.createdAt) : '—'}
            </span>
            <Button type="submit" size="sm" isLoading={profileMutation.isPending}>
              Update Profile
            </Button>
          </div>
        </form>
      </Card>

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

      {/* Security: Password Change & Logout */}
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
  );
}
