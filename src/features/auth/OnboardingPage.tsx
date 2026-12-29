import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/app/providers/ToastContext';
import { Button } from '@/components/Button';
import { Input } from '@/components/Input';
import { Toast } from '@/components/Toast';
import { AuthCardLayout } from '@/features/auth/AuthCardLayout';
import { useAuth } from '@/features/auth/AuthContext';
import {
  createOrganisationSchema,
  sanitizeSlug,
  type CreateOrganisationValues,
} from '@/lib/schemas';
import { supabase } from '@/lib/supabase';

type SlugAvailability = 'idle' | 'checking' | 'available' | 'taken';

export default function OnboardingPage() {
  const { user, signOut, refreshMembership, invokeEdgeFunction } = useAuth();
  const { pushToast } = useToast();
  const navigate = useNavigate();

  const [slugTouched, setSlugTouched] = useState(false);
  const [slugResult, setSlugResult] = useState<{
    slug: string;
    status: SlugAvailability;
  }>({ slug: '', status: 'idle' });
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Create your organisation — Avezun';
  }, []);

  const {
    control,
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateOrganisationValues>({
    resolver: zodResolver(createOrganisationSchema),
    shouldFocusError: true,
    defaultValues: {
      name: '',
      slug: '',
    },
  });

  const watchedName = useWatch({ control, name: 'name' });
  const watchedSlug = useWatch({ control, name: 'slug' });
  const cleanSlug = sanitizeSlug(watchedSlug);
  const slugStatus: SlugAvailability =
    cleanSlug.length < 2 || !supabase
      ? 'idle'
      : slugResult.slug === cleanSlug
        ? slugResult.status
        : 'checking';

  useEffect(() => {
    if (!slugTouched) {
      setValue('slug', sanitizeSlug(watchedName), {
        shouldValidate: watchedName.length > 0,
      });
    }
  }, [watchedName, slugTouched, setValue]);

  useEffect(() => {
    if (cleanSlug.length < 2 || !supabase) {
      return;
    }

    let cancelled = false;

    const timer = window.setTimeout(async () => {
      if (!supabase) return;
      const { data, error } = await supabase.rpc('is_org_slug_available', {
        p_slug: cleanSlug,
      });
      if (cancelled) return;
      if (error || typeof data !== 'boolean') {
        setSlugResult({ slug: cleanSlug, status: 'idle' });
        return;
      }
      setSlugResult({
        slug: cleanSlug,
        status: data ? 'available' : 'taken',
      });
    }, 300);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [cleanSlug]);

  async function onSubmit(values: CreateOrganisationValues) {
    setFormError(null);

    if (slugStatus === 'taken') {
      setFormError('That workspace slug is already taken. Choose another.');
      return;
    }

    const result = await invokeEdgeFunction<{ organisation: { id: string } }>(
      'create-organisation',
      {
        name: values.name.trim(),
        slug: sanitizeSlug(values.slug),
      },
    );

    if (result.error) {
      setFormError(result.error);
      return;
    }

    await refreshMembership();
    pushToast({
      tone: 'success',
      title: 'Organisation created',
      description: `${values.name.trim()} is ready.`,
    });
    navigate('/app', { replace: true });
  }

  const slugHint =
    slugStatus === 'checking'
      ? 'Checking availability...'
      : slugStatus === 'available'
        ? `Available: ${sanitizeSlug(watchedSlug)}`
        : slugStatus === 'taken'
          ? 'That workspace slug is already taken.'
          : 'Lowercase letters, numbers, and hyphens only.';

  const slugField = register('slug', {
    onChange: (event) => {
      setSlugTouched(true);
      const cleaned = sanitizeSlug(event.target.value);
      if (cleaned !== event.target.value) {
        setValue('slug', cleaned, { shouldValidate: true });
      }
    },
  });

  return (
    <AuthCardLayout
      title="Create your organisation"
      subtitle={`Signed in as ${user?.email ?? 'staff user'}. Set up your agency or brand workspace to get started.`}
      footer={
        <div className="flex items-center justify-between gap-2">
          <span>Wrong account?</span>
          <button
            type="button"
            onClick={() => void signOut()}
            className="text-[var(--surface-link)] font-medium hover:underline cursor-pointer"
          >
            Sign out
          </button>
        </div>
      }
    >
      {formError ? (
        <Toast
          tone="error"
          title="Could not create organisation"
          description={formError}
        />
      ) : null}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        <Input
          label="Organisation name"
          type="text"
          placeholder="Northstar Live"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="space-y-1.5">
          <Input
            label="Workspace slug"
            type="text"
            placeholder="northstar-live"
            hint={slugHint}
            error={
              errors.slug?.message ??
              (slugStatus === 'taken'
                ? 'That workspace slug is already taken.'
                : undefined)
            }
            {...slugField}
          />
          <p className="sr-only" aria-live="polite">
            {slugHint}
          </p>
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={slugStatus === 'taken'}
          className="w-full"
        >
          Create organisation
        </Button>
      </form>
    </AuthCardLayout>
  );
}
