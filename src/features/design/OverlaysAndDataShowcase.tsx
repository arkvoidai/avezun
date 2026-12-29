import { Sparkles } from 'lucide-react';
import { useState } from 'react';
import { Accordion } from '@/components/Accordion';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Container } from '@/components/Container';
import { Dialog } from '@/components/Dialog';
import { EmptyState } from '@/components/EmptyState';
import { Headline } from '@/components/Headline';
import { Section } from '@/components/Section';
import { Skeleton } from '@/components/Skeleton';
import { Table, type TableColumn } from '@/components/Table';
import { Tabs } from '@/components/Tabs';
import { Toast } from '@/components/Toast';
import { Tooltip, TooltipProvider } from '@/components/Tooltip';

interface SampleRow {
  id: string;
  format: string;
  plays: number;
  state: 'success' | 'warning' | 'error' | 'info';
  stateLabel: string;
}

const ROWS: SampleRow[] = [
  {
    id: '1',
    format: 'Memory match',
    plays: 420,
    state: 'success',
    stateLabel: 'Active',
  },
  {
    id: '2',
    format: 'Quiz',
    plays: 185,
    state: 'warning',
    stateLabel: 'Draft',
  },
  {
    id: '3',
    format: 'Reaction tap',
    plays: 0,
    state: 'info',
    stateLabel: 'Scheduled',
  },
];

const COLUMNS: TableColumn<SampleRow>[] = [
  { key: 'format', header: 'Format', render: (r) => r.format },
  { key: 'plays', header: 'Plays', align: 'right', render: (r) => r.plays },
  {
    key: 'state',
    header: 'Status',
    render: (r) => <Badge tone={r.state}>{r.stateLabel}</Badge>,
  },
];

function OverlaysBlock({ tone }: { tone: 'light' | 'dark' }) {
  const [showToast, setShowToast] = useState(true);
  const surface = tone === 'dark' ? 'stage' : 'light';

  return (
    <div
      data-tone={tone}
      data-surface={tone === 'dark' ? 'stage' : undefined}
      className="rounded-[var(--radius-card-lg)] bg-[var(--surface-bg)] text-[var(--surface-fg)] p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-6"
    >
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">Neutral</Badge>
        <Badge tone="accent">Accent</Badge>
        <Badge tone="success">Success</Badge>
        <Badge tone="warning">Warning</Badge>
        <Badge tone="error">Error</Badge>
        <Badge tone="info">Info</Badge>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Dialog
          surface={surface}
          title="Publish campaign"
          description="Verify keyboard focus trap and Escape dismissal."
          trigger={<Button variant="primary">Open dialog</Button>}
        >
          <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
            Press Tab to move between controls inside this modal, or press
            Escape to close and return focus to the trigger button.
          </p>
        </Dialog>

        <TooltipProvider>
          <Tooltip
            surface={surface}
            content="Tooltip passes contrast on both workspace and stage."
          >
            <Button variant="secondary">Hover or focus tooltip</Button>
          </Tooltip>
        </TooltipProvider>
      </div>

      <div className="space-y-2">
        {showToast ? (
          <Toast
            tone="info"
            title="Info notification"
            description="Dismissible toast banner."
            onDismiss={() => setShowToast(false)}
          />
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setShowToast(true)}>
            Restore info toast
          </Button>
        )}
        <Toast tone="success" title="Success notification" />
        <Toast tone="warning" title="Warning notification" />
        <Toast tone="error" title="Error notification" />
      </div>

      <Tabs
        aria-label={`Example tabs (${tone})`}
        items={[
          {
            value: 'overview',
            label: 'Overview',
            content: (
              <p className="text-[length:var(--text-small)]">
                Use left/right arrow keys to move across tabs.
              </p>
            ),
          },
          {
            value: 'export',
            label: 'Export',
            content: (
              <p className="text-[length:var(--text-small)]">
                CSV and PDF export preview panel.
              </p>
            ),
          },
          {
            value: 'locked',
            label: 'Disabled',
            disabled: true,
            content: (
              <p className="text-[length:var(--text-small)]">
                Disabled content
              </p>
            ),
          },
        ]}
      />

      <Accordion
        items={[
          {
            value: 'a1',
            trigger: 'Accordion item example',
            content:
              'Radix Accordion with hairline dividers and rotated plus glyph.',
          },
        ]}
      />

      <Table
        caption="Tabular numerals & badges"
        columns={COLUMNS}
        rows={ROWS}
        getRowKey={(r) => r.id}
      />

      <div className="space-y-2">
        <Skeleton className="h-4 w-2/3" />
        <Skeleton className="h-4 w-1/2" />
        <Skeleton circle width="40px" height="40px" />
      </div>

      <EmptyState
        icon={
          <Sparkles aria-hidden="true" className="h-5 w-5" strokeWidth={1.5} />
        }
        title="Empty state pattern"
        description="Clean tonal panel with accessible action slot."
        action={
          <Button variant="secondary" size="sm">
            Create item
          </Button>
        }
      />
    </div>
  );
}

export function OverlaysAndDataShowcase() {
  return (
    <Section tone="light" padding="md" aria-labelledby="gallery-overlays">
      <Container size="visual" className="space-y-6">
        <Headline id="gallery-overlays" as="h2" size="card">
          Feedback, Overlays, Accordion, Navigation &amp; Data
        </Headline>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <OverlaysBlock tone="light" />
          <OverlaysBlock tone="dark" />
        </div>
      </Container>
    </Section>
  );
}
