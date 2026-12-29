import { useState } from 'react';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Reveal } from '@/components/Reveal';
import { Section } from '@/components/Section';

const BRAND_PRESETS = {
  northwind: {
    name: 'Northwind Co.',
    domain: 'play.northwind.example',
    surfaceTone: 'bg-[#2C2C2E] text-[#F5F5F7]',
    swatchClass: 'bg-[var(--blue)]',
  },
  solstice: {
    name: 'Solstice Lab',
    domain: 'events.solsticelab.example',
    surfaceTone: 'bg-[#F5F5F7] text-[#1D1D1F]',
    swatchClass: 'bg-[#1D1D1F]',
  },
} as const;

type BrandPresetKey = keyof typeof BRAND_PRESETS;

function WhiteLabelPreview() {
  const [preset, setPreset] = useState<BrandPresetKey>('northwind');
  const active = BRAND_PRESETS[preset];

  return (
    <div className="mt-5 space-y-3 rounded-[18px] bg-[var(--bg-dark)] p-3.5">
      <div
        role="radiogroup"
        aria-label="Preview client brand swap"
        className="inline-flex rounded-[var(--radius-pill)] bg-[var(--bg-dark-3)] p-1"
      >
        {(Object.keys(BRAND_PRESETS) as BrandPresetKey[]).map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={preset === key}
            onClick={() => setPreset(key)}
            className={`min-h-[36px] rounded-[var(--radius-pill)] px-3 text-[12px] font-medium cursor-pointer transition-colors motion-reduce:transition-none ${
              preset === key
                ? 'bg-[var(--surface-fg)] text-[var(--bg-dark)]'
                : 'text-[var(--surface-fg-muted)] hover:text-[var(--surface-fg)]'
            }`}
          >
            {BRAND_PRESETS[key].name}
          </button>
        ))}
      </div>

      <div
        className={`flex items-center justify-between gap-3 rounded-[12px] px-3.5 py-2.5 transition-colors duration-200 motion-reduce:transition-none ${active.surfaceTone}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={`h-3 w-3 shrink-0 rounded-[var(--radius-pill)] ${active.swatchClass}`}
          />
          <span className="truncate text-[13px] font-semibold">
            {active.name}
          </span>
        </div>
        <span className="truncate text-[11px] opacity-75">{active.domain}</span>
      </div>
    </div>
  );
}

const AGENCY_TILES = [
  {
    title: 'Client workspaces',
    description:
      'Keep campaigns, creative assets, staff permissions, and participant exports separated inside each client workspace.',
    span: 'lg:col-span-7',
  },
  {
    title: 'White-label',
    description:
      'Switch every stage screen and custom domain cleanly to match each client brief.',
    span: 'lg:col-span-5',
    widget: 'white-label' as const,
  },
  {
    title: 'Templates',
    description:
      'Duplicate proven game rules, prize schedules, and scoring boundaries across multi-city roadshows.',
    span: 'lg:col-span-5',
  },
  {
    title: 'Live operator console',
    description:
      'Monitor active sessions, booth queue status, and stage display screens from one calm console while doors are open.',
    span: 'lg:col-span-7',
  },
  {
    title: 'Consent records',
    description:
      'Capture unticked purpose opt-ins paired with exact notice version and timestamp on every lead row.',
    span: 'lg:col-span-6',
  },
  {
    title: 'Client-ready reports',
    description:
      'Deliver crisp post-event summaries alongside structured CSV play and consented lead exports after wrap.',
    span: 'lg:col-span-6',
  },
];

export function MarketingAgenciesSection() {
  return (
    <Section
      id="agencies"
      tone="dark"
      padding="lg"
      aria-labelledby="agencies-headline"
    >
      <Container size="visual">
        <div className="max-w-[680px]">
          <Eyebrow>Why agencies choose Avezun</Eyebrow>
          <Headline
            id="agencies-headline"
            as="h2"
            size="section"
            className="mt-3"
          >
            Built for teams running multiple client accounts.
          </Headline>
        </div>

        <div className="mt-12 md:mt-16 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-12">
          {AGENCY_TILES.map((tile, index) => (
            <Reveal key={tile.title} index={index} className={tile.span}>
              <article className="h-full rounded-[var(--radius-card-lg)] bg-[linear-gradient(180deg,var(--bg-dark-2)_0%,#121214_100%)] p-7 sm:p-9 flex flex-col justify-between">
                <div>
                  <Headline as="h3" size="card">
                    {tile.title}
                  </Headline>
                  <p className="mt-3 max-w-lg text-[15px] leading-[1.47] text-[var(--surface-fg-muted)]">
                    {tile.description}
                  </p>
                </div>
                {tile.widget === 'white-label' ? <WhiteLabelPreview /> : null}
              </article>
            </Reveal>
          ))}
        </div>

        <p className="mt-10 text-[14px] text-[var(--surface-fg-muted)]">
          Case study coming — verified rollout metrics will be published here
          following our first live agency deployments.
        </p>
      </Container>
    </Section>
  );
}
