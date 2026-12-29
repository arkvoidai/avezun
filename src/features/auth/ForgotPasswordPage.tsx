import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Toast } from '@/components/Toast';
import { AuthCardLayout } from '@/features/auth/AuthCardLayout';
import { useAuth } from '@/features/auth/AuthContext';
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/lib/schemas';

export default function ForgotPasswordPage() {
  const { requestPasswordReset } = useAuth();
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    document.title = 'Reset password — Avezun';
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    shouldFocusError: true,
    defaultValues: { email: '' },
  });

  async function onSubmit(values: ForgotPasswordValues) {
    const redirectTo = `${window.location.origin}/reset-password`;
    await requestPasswordReset(values.email, redirectTo);
    // Uniform response regardless of whether an account exists for that email.
    setSubmitted(true);
  }

  return (
    <AuthCardLayout
      title="Reset your password"
      subtitle="Enter your work email and we will send password reset instructions."
      footer={
        <Link
          to="/login"
          className="text-[var(--surface-link)] font-medium hover:underline"
        >
          Back to sign in
        </Link>
      }
    >
      {submitted ? (
        <div role="status" aria-live="polite" className="space-y-4">
          <Toast
            tone="info"
            title="Check your inbox"
            description="If an account exists for that email address, we have sent a link to choose a new password."
          />
          <Button
            type="button"
            variant="secondary"
            className="w-full"
            onClick={() => setSubmitted(false)}
          >
            Send another link
          </Button>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="space-y-4"
        >
          <Input
            label="Work email"
            type="email"
            autoComplete="email"
            placeholder="alex@agency.com"
            error={errors.email?.message}
            {...register('email')}
          />
          <Button type="submit" loading={isSubmitting} className="w-full">
            Send reset link
          </Button>
        </form>
      )}
    </AuthCardLayout>
  );
}
