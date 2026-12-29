import { Textarea } from '@/components/Textarea';
import type { ConfigJson } from '@/lib/schemas';

export interface PrizesTabPanelProps {
  config: ConfigJson;
  canEdit: boolean;
  onChange: (next: ConfigJson) => void;
}

export function PrizesTabPanel({
  config,
  canEdit,
  onChange,
}: PrizesTabPanelProps) {
  return (
    <div className="space-y-4">
      <Textarea
        label="Prize details (optional)"
        rows={4}
        maxLength={1000}
        disabled={!canEdit}
        placeholder="For example: Top 3 scores each day win a branded hardware kit."
        hint={`${(config.prizes_text ?? '').length}/1000 characters`}
        value={config.prizes_text ?? ''}
        onChange={(event) =>
          onChange({
            ...config,
            prizes_text: event.target.value,
          })
        }
      />

      <div className="rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] p-3.5 text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
        You are responsible for prize rules, eligibility and local law.
      </div>
    </div>
  );
}
