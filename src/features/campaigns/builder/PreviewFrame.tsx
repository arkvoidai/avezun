import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/Button';
import { SoftCard } from '@/components/SoftCard';

export type PreviewWidth = 320 | 390 | 768;

export interface PreviewFrameProps {
  slug: string;
  previewToken: string | null;
  previewExpiresAt: string | null;
  previewError: string | null;
  isIssuingToken: boolean;
  refreshCounter: number;
  width: PreviewWidth;
  onWidthChange: (width: PreviewWidth) => void;
  onRefresh: () => void;
}

export function PreviewFrame({
  slug,
  previewToken,
  previewExpiresAt,
  previewError,
  isIssuingToken,
  refreshCounter,
  width,
  onWidthChange,
  onRefresh,
}: PreviewFrameProps) {
  const iframeSrc = previewToken
    ? `/play/${slug}?preview=${encodeURIComponent(previewToken)}&r=${refreshCounter}`
    : null;

  return (
    <SoftCard radius="md" padding="sm" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          role="group"
          aria-label="Preview viewport width"
          className="inline-flex rounded-[var(--radius-control)] border border-[var(--surface-line)] bg-[var(--surface-card)] p-1"
        >
          {([320, 390, 768] as const).map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => onWidthChange(preset)}
              aria-pressed={width === preset}
              className={`min-h-[36px] rounded-[8px] px-2.5 text-[12px] font-medium tabular-nums cursor-pointer transition-colors whitespace-nowrap ${
                width === preset
                  ? 'bg-[var(--surface-bg)] text-[var(--surface-fg)] shadow-sm'
                  : 'text-[var(--surface-fg-muted)] hover:text-[var(--surface-fg)]'
              }`}
            >
              {preset} px
            </button>
          ))}
        </div>

        <Button
          size="sm"
          variant="ghost"
          loading={isIssuingToken}
          onClick={onRefresh}
        >
          <RefreshCw
            aria-hidden="true"
            className="h-3.5 w-3.5"
            strokeWidth={1.5}
          />
          Refresh
        </Button>
      </div>

      <div className="w-full overflow-x-auto pb-2">
        <div
          className="mx-auto rounded-[28px] border-[6px] border-[#1D1D1F] bg-[#000000] overflow-hidden shadow-[var(--shadow-card)]"
          style={{ width: `${width}px`, maxWidth: width === 768 ? 'none' : '100%' }}
        >
          {previewError ? (
            <div className="flex h-[560px] items-center justify-center p-6 text-center text-[length:var(--text-small)] text-[var(--text-inv-2)]">
              <div className="space-y-3">
                <p>{previewError}</p>
                <Button size="sm" variant="secondary" onClick={onRefresh}>
                  Retry preview
                </Button>
              </div>
            </div>
          ) : iframeSrc ? (
            <iframe
              title={`Live campaign preview (${width} px)`}
              src={iframeSrc}
              className="block w-full h-[560px] bg-black border-0"
            />
          ) : (
            <div className="flex h-[560px] items-center justify-center p-6 text-center text-[length:var(--text-small)] text-[var(--text-inv-2)]">
              Preparing 15-minute draft preview...
            </div>
          )}
        </div>
      </div>

      {previewExpiresAt ? (
        <p className="text-center text-[12px] text-[var(--surface-fg-muted)] tabular-nums">
          Signed preview expires at{' '}
          {new Date(previewExpiresAt).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
          })}
        </p>
      ) : null}
    </SoftCard>
  );
}
