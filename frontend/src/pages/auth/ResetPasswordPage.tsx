import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle } from 'lucide-react';
import { authApi } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { Button, Card, Input } from '../../components/ui/Primitives';

const schema = z
  .object({
    token: z.string().min(10, 'Reset token is required'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      token: params.get('token') || '',
    },
  });

  const onSubmit = async (values: FormValues) => {
    setError(null);
    try {
      await authApi.resetPassword(values);
      toast('Password updated! Please sign in.', 'success');
      navigate('/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 px-4 py-12">
      <div className="w-full max-w-md">
        <div className="text-center mb-6">
          <Link to="/" className="inline-flex items-center gap-2.5 mb-3">
            <img
              src="/mindmap-logo.png"
              alt="MindMap logo"
              className="h-9 w-9 rounded-xl object-cover shadow-sm shrink-0"
            />
            <span className="font-display text-lg font-bold tracking-tight">
              Mind<span className="kos-highlight ml-0.5 !px-1.5 !py-0">Map</span>
            </span>
          </Link>
          <h1 className="text-2xl font-semibold">Set a new password</h1>
        </div>

        <Card className="p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1.5">Reset Token</label>
              <Input type="text" placeholder="Paste reset token" {...register('token')} />
              {errors.token && (
                <p className="text-xs text-rose-600 mt-1">{errors.token.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">New Password</label>
              <Input type="password" placeholder="Minimum 8 characters" {...register('password')} />
              {errors.password && (
                <p className="text-xs text-rose-600 mt-1">{errors.password.message}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium mb-1.5">Confirm New Password</label>
              <Input
                type="password"
                placeholder="Confirm password"
                {...register('confirmPassword')}
              />
              {errors.confirmPassword && (
                <p className="text-xs text-rose-600 mt-1">{errors.confirmPassword.message}</p>
              )}
            </div>

            <Button type="submit" className="w-full" isLoading={isSubmitting}>
              Reset Password
            </Button>
          </form>
        </Card>
      </div>
    </div>
  );
}
