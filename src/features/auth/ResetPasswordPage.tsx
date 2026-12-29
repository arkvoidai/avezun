import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import { useToast } from '@/app/providers/ToastContext';
import { Button } from '@/components/Button';
import { PasswordInput } from '@/components/PasswordInput';
import { Toast } from '@/components/Toast';
import { AuthCardLayout } from '@/features/auth/AuthCardLayout';
import { useAuth } from '@/features/auth/AuthContext';
import { resetPasswordSchema, type ResetPasswordValues } from '@/lib/schemas';

export default function ResetPasswordPage() {
  const { updatePassword } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Choose a new password — Avezun';
  }, []);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    shouldFocusError: true,
    defaultValues: { password: '', confirmPassword: '' },
  });

  async function onSubmit(values: ResetPasswordValues) {
    setFormError(null);
    const result = await updatePassword(values.password);
    if (result.error) {
      setFormError(result.error);
      return;
    }

    pushToast({
      tone: 'success',
      title: 'Password updated',
      description: 'Your new password is saved.',
    });
    navigate('/app', { replace: true });
  }

  return (
    <AuthCardLayout
      title="Choose a new password"
      subtitle="Enter a new password of at least 10 characters for your staff account."
      footer={
        <Link
          to="/login"
          className="text-[var(--surface-link)] font-medium hover:underline"
        >
          Return to sign in
        </Link>
      }
    >
      {formError ? (
        <Toast
          tone="error"
          title="Could not update password"
          description={formError}
        />
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <PasswordInput
          label="New password"
          autoComplete="new-password"
          placeholder="At least 10 characters"
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordInput
          label="Confirm new password"
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" loading={isSubmitting} className="w-full">
          Update password
        </Button>
      </form>
    </AuthCardLayout>
  );
}
