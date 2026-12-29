import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { PasswordInput } from '@/components/PasswordInput';
import { Toast } from '@/components/Toast';
import { AuthCardLayout } from '@/features/auth/AuthCardLayout';
import { useAuth } from '@/features/auth/AuthContext';
import { signupFormSchema, type SignupFormValues } from '@/lib/schemas';

export default function SignupPage() {
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [verificationEmail, setVerificationEmail] = useState<string | null>(
    null,
  );

  const fromLocation = (
    location.state as { from?: { pathname?: string; search?: string } } | null
  )?.from;

  useEffect(() => {
    document.title = 'Create staff account — Avezun';
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupFormValues>({
    resolver: zodResolver(signupFormSchema),
    shouldFocusError: true,
    defaultValues: {
      displayName: '',
      email: '',
      password: '',
    },
  });

  async function onSubmit(values: SignupFormValues) {
    setFormError(null);
    const nextPath = fromLocation?.pathname
      ? `${fromLocation.pathname}${fromLocation.search ?? ''}`
      : '/onboarding';
    const emailRedirectTo = `${window.location.origin}${nextPath}`;

    const result = await signUp({
      email: values.email,
      password: values.password,
      displayName: values.displayName,
      emailRedirectTo,
    });

    if (result.error) {
      setFormError(result.error);
      return;
    }

    if (result.needsVerification) {
      setVerificationEmail(values.email.trim().toLowerCase());
      return;
    }

    navigate(nextPath, { replace: true });
  }

  return (
    <AuthCardLayout
      title={verificationEmail ? 'Verify your email' : 'Create a staff account'}
      subtitle={
        verificationEmail
          ? 'Open the confirmation link in your inbox before setting up your workspace.'
          : 'Create your agency staff login. Use a password with at least 10 characters.'
      }
      footer={
        <span>
          Already have an account?{' '}
          <Link
            to="/login"
            state={{ from: fromLocation }}
            className="text-[var(--surface-link)] font-medium hover:underline"
          >
            Sign in
          </Link>
        </span>
      }
    >
      {verificationEmail ? (
        <div className="space-y-4">
          <Toast
            tone="success"
            title="Confirmation email sent"
            description={`We sent a verification link to ${verificationEmail}. After confirming your address, sign in to continue.`}
          />
          <Link
            to="/login"
            state={{ from: fromLocation }}
            className="inline-flex min-h-[44px] w-full items-center justify-center rounded-[var(--radius-pill)] bg-[var(--blue)] px-5 py-2.5 text-[length:var(--text-small)] font-medium text-[var(--bg)] hover:bg-[var(--blue-hover)]"
          >
            Return to sign in
          </Link>
        </div>
      ) : (
        <>
          {formError ? (
            <Toast
              tone="error"
              title="Could not create account"
              description={formError}
            />
          ) : null}

          <form
            onSubmit={handleSubmit(onSubmit)}
            noValidate
            className="space-y-4"
          >
            <Input
              label="Full name"
              type="text"
              autoComplete="name"
              placeholder="Samira Patel"
              error={errors.displayName?.message}
              {...register('displayName')}
            />
            <Input
              label="Work email"
              type="email"
              autoComplete="email"
              placeholder="samira@agency.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <PasswordInput
              label="Password"
              autoComplete="new-password"
              placeholder="At least 10 characters"
              hint="Use 10 or more characters."
              error={errors.password?.message}
              {...register('password')}
            />
            <div className="pt-1">
              <Button type="submit" loading={isSubmitting} className="w-full">
                Create account
              </Button>
            </div>
          </form>
        </>
      )}
    </AuthCardLayout>
  );
}
