import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { authApi } from '../../services/api';
import { Button, Card, Input } from '../../components/ui/Primitives';

const schema = z.object({
  email: z.string().email('Enter a valid email address'),
});

export function ForgotPasswordPage() {
  const [result, setResult] = useState<{
    message: string;
    devResetToken?: string;
    devNote?: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<{ email: string }>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: { email: string }) => {
    setError(null);
    try {
      const res = await authApi.forgotPassword(values.email);
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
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
          <h1 className="text-2xl font-semibold">Reset your password</h1>
          <p className="text-sm text-slate-500 mt-1">
            Enter your account email to generate a reset token
          </p>
        </div>

        <Card className="p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {result ? (
            <div className="space-y-4">
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/60 p-3 text-sm text-emerald-800 dark:text-emerald-200">
                <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{result.message}</span>
              </div>
              {result.devResetToken && (
                <div className="rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/50 p-3 text-xs space-y-2">
                  <p className="font-medium text-amber-900 dark:text-amber-200">{result.devNote}</p>
                  <Link
                    to={`/reset-password?token=${result.devResetToken}`}
                    className="inline-block font-medium text-brand-600 dark:text-brand-400 underline"
                  >
                    Continue to Reset Password &rarr;
                  </Link>
                </div>
              )}
              <Link to="/login" className="block text-center text-xs text-brand-600 hover:underline">
                Back to Sign In
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">Email address</label>
                <Input type="email" placeholder="you@example.com" {...register('email')} />
                {errors.email && (
                  <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>
                )}
              </div>
              <Button type="submit" className="w-full" isLoading={isSubmitting}>
                Request Password Reset
              </Button>
              <Link
                to="/login"
                className="block text-center text-xs text-slate-500 hover:text-slate-900 dark:hover:text-slate-200"
              >
                Back to Sign In
              </Link>
            </form>
          )}
        </Card>
      </div>
    </div>
  );
}
