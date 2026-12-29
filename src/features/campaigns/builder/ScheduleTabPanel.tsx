import { Input } from '@/components/Input';
import type { ConfigJson } from '@/lib/schemas';

export interface ScheduleTabPanelProps {
  config: ConfigJson;
  canEdit: boolean;
  onChange: (next: ConfigJson) => void;
}

function isoToLocalDateTimeInput(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function localDateTimeInputToIso(localValue: string): string | undefined {
  if (!localValue) return undefined;
  const date = new Date(localValue);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function ScheduleTabPanel({
  config,
  canEdit,
  onChange,
}: ScheduleTabPanelProps) {
  const startsVal = isoToLocalDateTimeInput(config.schedule.starts_at);
  const endsVal = isoToLocalDateTimeInput(config.schedule.ends_at);
  const invalidWindow =
    Boolean(config.schedule.starts_at && config.schedule.ends_at) &&
    Date.parse(config.schedule.ends_at!) <=
      Date.parse(config.schedule.starts_at!);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Input
          label="Opens at (optional)"
          type="datetime-local"
          disabled={!canEdit}
          hint="Leave blank to open immediately on publish."
          value={startsVal}
          onChange={(event) => {
            const nextStart = localDateTimeInputToIso(event.target.value);
            const nextSchedule = { ...config.schedule };
            if (nextStart) {
              nextSchedule.starts_at = nextStart;
            } else {
              delete nextSchedule.starts_at;
            }
            onChange({
              ...config,
              schedule: nextSchedule,
            });
          }}
        />

        <Input
          label="Closes at (optional)"
          type="datetime-local"
          disabled={!canEdit}
          hint="Must be later than open time."
          error={
            invalidWindow
              ? 'Close time must be later than open time.'
              : undefined
          }
          value={endsVal}
          onChange={(event) => {
            const nextEnd = localDateTimeInputToIso(event.target.value);
            const nextSchedule = { ...config.schedule };
            if (nextEnd) {
              nextSchedule.ends_at = nextEnd;
            } else {
              delete nextSchedule.ends_at;
            }
            onChange({
              ...config,
              schedule: nextSchedule,
            });
          }}
        />
      </div>

      <Input
        label="Play limit per device"
        type="number"
        min={0}
        max={100}
        disabled={!canEdit}
        hint="0 = unlimited plays per device (1–100 to cap entries)."
        value={config.schedule.play_limit_per_device ?? 0}
        onChange={(event) => {
          const parsed = Number.parseInt(event.target.value, 10);
          const limit = Number.isNaN(parsed)
            ? 0
            : Math.max(0, Math.min(100, parsed));
          onChange({
            ...config,
            schedule: {
              ...config.schedule,
              play_limit_per_device: limit,
            },
          });
        }}
      />
    </div>
  );
}
