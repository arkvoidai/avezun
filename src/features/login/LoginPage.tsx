import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { PasswordInput } from '@/components/PasswordInput';
import { Toast } from '@/components/Toast';
import { AuthCardLayout } from '@/features/auth/AuthCardLayout';
import { ENABLE_GOOGLE_AUTH, useAuth } from '@/features/auth/AuthContext';
import { loginFormSchema, type LoginFormValues } from '@/lib/schemas';

export default function LoginPage() {
  const { signIn, signInWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const fromLocation = (
    location.state as { from?: { pathname?: string; search?: string } } | null
  )?.from;

  useEffect(() => {
    document.title = 'Staff sign in — Avezun';
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginFormSchema),
    shouldFocusError: true,
    defaultValues: {
      email: '',
      password: '',
    },
  });

  async function onSubmit(values: LoginFormValues) {
    setFormError(null);
    const result = await signIn(values.email, values.password);
    if (result.error) {
      setFormError(result.error);
      return;
    }

    if (fromLocation?.pathname) {
      navigate(`${fromLocation.pathname}${fromLocation.search ?? ''}`, {
        replace: true,
      });
      return;
    }

    navigate('/app', { replace: true });
  }

  async function handleGoogleSignIn() {
    setFormError(null);
    setGoogleLoading(true);
    const redirectTo = `${window.location.origin}/app`;
    const result = await signInWithGoogle(redirectTo);
    setGoogleLoading(false);
    if (result.error) {
      setFormError(result.error);
    }
  }

  return (
    <AuthCardLayout
      title="Workspace sign in"
      subtitle="Staff only. Players join browser games directly by QR code without accounts."
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>
            New agency or brand?{' '}
            <Link
              to="/signup"
              state={{ from: fromLocation }}
              className="text-[var(--surface-link)] font-medium hover:underline"
            >
              Create an account
            </Link>
          </span>
        </div>
      }
    >
      {formError ? (
        <Toast tone="error" title="Unable to sign in" description={formError} />
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input
          label="Work email"
          type="email"
          autoComplete="email"
          placeholder="alex@agency.com"
          error={errors.email?.message}
          {...register('email')}
        />

        <div className="space-y-1.5">
          <PasswordInput
            label="Password"
            autoComplete="current-password"
            placeholder="At least 10 characters"
            error={errors.password?.message}
            {...register('password')}
          />
          <div className="flex justify-end">
            <Link
              to="/forgot-password"
              className="text-[length:var(--text-small)] text-[var(--surface-link)] hover:underline"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <div className="pt-1 flex flex-col gap-3">
          <Button type="submit" loading={isSubmitting} className="w-full">
            Sign in
          </Button>

          {ENABLE_GOOGLE_AUTH ? (
            <Button
              type="button"
              variant="secondary"
              loading={googleLoading}
              onClick={handleGoogleSignIn}
              className="w-full"
            >
              Continue with Google
            </Button>
          ) : null}
        </div>
      </form>
    </AuthCardLayout>
  );
}
