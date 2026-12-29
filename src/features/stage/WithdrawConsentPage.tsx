import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Eyebrow } from '@/components/Eyebrow';
import { PillButton } from '@/components/PillButton';
import { StageShell } from '@/components/StageShell';
import { readSupabaseEnvConfig } from '@/lib/env';

export default function WithdrawConsentPage() {
  const { receiptId } = useParams<{ receiptId: string }>();
  const searchParams = new URLSearchParams(window.location.search);
  const token = searchParams.get('t') ?? '';

  const [state, setState] = useState<
    | { status: 'idle' }
    | { status: 'loading' }
    | { status: 'success'; message: string }
    | { status: 'error'; message: string }
  >({ status: 'idle' });

  useEffect(() => {
    document.title = 'Withdraw Consent — Avezun';
  }, []);

  const handleWithdraw = async () => {
    if (!receiptId || !token) {
      setState({ status: 'error', message: 'Missing receipt ID or withdrawal token.' });
      return;
    }

    setState({ status: 'loading' });
    const env = readSupabaseEnvConfig();
    if (!env) {
      setState({ status: 'error', message: 'Service not connected.' });
      return;
    }

    try {
      const res = await fetch(`${env.url}/functions/v1/consent-withdraw`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', apikey: env.anonKey },
        body: JSON.stringify({ receiptId, withdrawToken: token }),
      });

      const payload = (await res.json()) as { success?: boolean; message?: string; error?: string };
      if (!res.ok || !payload.success) {
        throw new Error(payload.error ?? 'Could not process consent withdrawal.');
      }

      setState({
        status: 'success',
        message: payload.message ?? 'Consent successfully withdrawn and personal lead data deleted.',
      });
    } catch (err) {
      setState({
        status: 'error',
        message: err instanceof Error ? err.message : 'Withdrawal failed.',
      });
    }
  };

  return (
    <StageShell layout="centered">
      <div className="w-full max-w-md rounded-[var(--radius-card-lg)] bg-[var(--bg-dark-2)] p-8 space-y-6 text-center text-[var(--text-inv)]">
        <Eyebrow className="text-[var(--link-dark)]">Privacy &amp; Consent</Eyebrow>
        <h1 className="text-[24px] font-semibold tracking-tight">Withdraw Event Consent</h1>
        <p className="text-[length:var(--text-small)] text-[var(--text-inv-2)]">
          Receipt ID: <code className="font-mono text-white">{receiptId}</code>
        </p>

        {state.status === 'idle' && (
          <div className="space-y-4">
            <p className="text-[length:var(--text-small)] opacity-90">
              Clicking below will withdraw your consent and immediately delete your personal contact details from the event database while preserving an anonymised score record.
            </p>
            <PillButton
              variant="primary"
              size="md"
              onClick={handleWithdraw}
              className="w-full justify-center bg-red-600 hover:bg-red-700"
            >
              Confirm Withdrawal &amp; Data Deletion
            </PillButton>
          </div>
        )}

        {state.status === 'loading' && <p className="text-[length:var(--text-small)] opacity-80">Processing withdrawal...</p>}

        {state.status === 'success' && (
          <div className="space-y-4">
            <p className="text-[length:var(--text-small)] text-emerald-400 font-semibold">{state.message}</p>
            <Link to="/" className="inline-block text-[length:var(--text-small)] font-medium text-[var(--link-dark)] hover:underline">
              Return to Avezun
            </Link>
          </div>
        )}

        {state.status === 'error' && (
          <div className="space-y-4">
            <p className="text-[length:var(--text-small)] text-red-400">{state.message}</p>
            <button
              type="button"
              onClick={() => setState({ status: 'idle' })}
              className="text-[length:var(--text-small)] font-medium text-[var(--link-dark)] hover:underline"
            >
              Try Again
            </button>
          </div>
        )}
      </div>
    </StageShell>
  );
}
