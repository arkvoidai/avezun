export function ConsentMockup() {
  return (
    <div
      aria-hidden="true"
      className="relative mx-auto w-full max-w-[460px] overflow-hidden rounded-[var(--radius-card-lg)] bg-[var(--bg-dark)] p-6 sm:p-8 text-[var(--text-inv)] ring-1 ring-inset ring-white/[0.08] shadow-[var(--shadow-card-hover)]"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(135deg, rgba(255,255,255,0.04) 0%, rgba(255,255,255,0) 48%)',
        }}
      />

      <div className="relative flex items-center justify-between border-b border-[var(--line-dark)] pb-4">
        <div>
          <p className="text-[12px] text-[var(--text-inv-2)]">
            Optional lead form
          </p>
          <p className="text-[18px] font-semibold tracking-tight text-[var(--text-inv)]">
            Brand Name
          </p>
        </div>
        <span className="rounded-[var(--radius-pill)] bg-[var(--bg-dark-2)] px-3 py-1 text-[12px] font-medium text-[var(--link-dark)] tabular-nums">
          Score 1,240
        </span>
      </div>

      <div className="relative mt-5 space-y-3">
        <div className="rounded-[12px] bg-[var(--bg-dark-2)] px-4 py-3">
          <p className="text-[11px] text-[var(--text-inv-2)]">Work email</p>
          <p className="mt-0.5 text-[14px] text-[var(--text-inv)]">
            attendee@company.example
          </p>
        </div>

        <div className="space-y-2.5 pt-1">
          <div className="flex items-start gap-3 rounded-[12px] bg-[var(--bg-dark-2)] p-3.5">
            <span className="mt-0.5 h-5 w-5 shrink-0 rounded-[6px] border border-[var(--line-dark-control)] bg-[var(--bg-dark)]" />
            <div>
              <p className="text-[13px] font-medium text-[var(--text-inv)]">
                Accept event prize rules and privacy notice
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-inv-2)]">
                Unticked by default. Recorded with notice version and timestamp.
              </p>
            </div>
          </div>

          <div className="flex items-start gap-3 rounded-[12px] bg-[var(--bg-dark-2)] p-3.5">
            <span className="mt-0.5 h-5 w-5 shrink-0 rounded-[6px] border border-[var(--line-dark-control)] bg-[var(--bg-dark)]" />
            <div>
              <p className="text-[13px] font-medium text-[var(--text-inv)]">
                Send follow-up product information
              </p>
              <p className="mt-0.5 text-[11px] text-[var(--text-inv-2)]">
                Optional marketing opt-in.
              </p>
            </div>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between gap-4">
          <span className="text-[12px] text-[var(--text-inv-2)]">
            Notice v2.1
          </span>
          <span className="inline-flex h-10 items-center rounded-[var(--radius-pill)] bg-[var(--blue)] px-5 text-[14px] font-medium text-[var(--bg)]">
            Save score
          </span>
        </div>
      </div>
    </div>
  );
}
