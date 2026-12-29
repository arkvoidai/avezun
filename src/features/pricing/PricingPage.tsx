import { useMemo, useState, type KeyboardEvent } from 'react';
import {
  ComparisonTable,
  type ComparisonRow,
} from '@/components/ComparisonTable';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Lede } from '@/components/Lede';
import { PlanCard } from '@/components/PlanCard';
import { Reveal } from '@/components/Reveal';
import { Section } from '@/components/Section';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';
import { SoftCard } from '@/components/SoftCard';
import {
  filterPlansByBilling,
  recommendPlan,
  type ClientsCountOption,
  type EventsPerYearOption,
  type PlanFilterTab,
  type PlanFitAnswers,
} from '@/features/pricing/planRecommendation';
import { PRICING_PLANS } from '@/features/pricing/pricingData';
import { SeoHead } from '@/lib/seo';

const COMPARISON_COLUMNS = PRICING_PLANS.map((plan) => plan.name);

const COMPARISON_ROWS: ComparisonRow[] = [
  {
    feature: 'Active campaign window',
    values: ['30 days', '90 days', '12 months', '12 months', '12 months'],
  },
  {
    feature: 'Plays included',
    values: ['1,000', '5,000', '20,000 / yr', '75,000 / yr', 'Annual cap'],
  },
  {
    feature: 'Game formats',
    values: [
      '1 format',
      '2 formats',
      'All formats',
      'All formats',
      'All formats',
    ],
  },
  {
    feature: 'Client workspaces',
    values: ['1', '1', '5', '15', '1 organisation'],
  },
  {
    feature: 'White-label branding',
    values: [false, true, true, true, true],
  },
  {
    feature: 'Custom domain',
    values: [false, false, true, true, true],
  },
  {
    feature: 'Operator console & display',
    values: ['Leaderboard', true, true, true, true],
  },
  {
    feature: 'Exports & reports',
    values: [
      'CSV + Basic',
      'CSV + PDF',
      'CSV + PDF',
      'CSV + PDF',
      'Annual + retention',
    ],
  },
  {
    feature: 'Priority support',
    values: [false, false, false, true, false],
  },
];

const BILLING_TABS: Array<{ id: PlanFilterTab; label: string }> = [
  { id: 'all', label: 'All plans' },
  { id: 'campaign', label: 'Per campaign' },
  { id: 'annual', label: 'Annual' },
];

const PRICING_JSON_LD = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: 'Avezun',
  applicationCategory: 'BusinessApplication',
  operatingSystem: 'Web Browser',
  url: 'https://avezun.com/pricing',
  offers: {
    '@type': 'AggregateOffer',
    priceCurrency: 'INR',
    lowPrice: '24999',
    highPrice: '399000',
    offerCount: String(PRICING_PLANS.length),
  },
};

export default function PricingPage() {
  const [billingTab, setBillingTab] = useState<PlanFilterTab>('all');
  const [helperEngaged, setHelperEngaged] = useState(false);
  const [answers, setAnswers] = useState<PlanFitAnswers>({
    eventsPerYear: '1',
    clientsCount: '1',
    needsWhiteLabel: false,
  });

  const visiblePlans = useMemo(
    () => filterPlansByBilling(billingTab),
    [billingTab],
  );
  const recommendation = useMemo(() => recommendPlan(answers), [answers]);
  const activeTabIndex = BILLING_TABS.findIndex((t) => t.id === billingTab);

  function updateAnswers(patch: Partial<PlanFitAnswers>) {
    setHelperEngaged(true);
    setBillingTab('all');
    setAnswers((prev) => ({ ...prev, ...patch }));
  }

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % BILLING_TABS.length
        : (index - 1 + BILLING_TABS.length) % BILLING_TABS.length;
    const next = BILLING_TABS[nextIndex];
    if (next) {
      setBillingTab(next.id);
    }
  }

  return (
    <div className="min-h-[100dvh] min-w-0 flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <SeoHead
        title="Pricing — Avezun"
        description="Compare Avezun per-campaign passes and annual studio plans for branded event games. Prices exclude GST."
        canonicalPath="/pricing"
        jsonLd={PRICING_JSON_LD}
      />
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <SiteNav />

      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 min-w-0 focus:outline-none"
      >
        <Section tone="light" padding="md" aria-labelledby="pricing-heading">
          <Container size="visual">
            <div className="max-w-[780px]">
              <Eyebrow>Campaign &amp; Studio Plans</Eyebrow>
              <Headline
                id="pricing-heading"
                as="h1"
                size="section"
                className="mt-3"
              >
                Straightforward pricing for one booth or a full agency calendar.
              </Headline>
              <Lede className="mt-4 max-w-[640px]">
                These figures are starting hypotheses while we onboard early
                organisers. Prices exclude GST. Extra play packs available.
              </Lede>
            </div>

            <SoftCard
              radius="lg"
              padding="md"
              className="mt-10 space-y-6"
              aria-labelledby="plan-helper-heading"
            >
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2
                    id="plan-helper-heading"
                    className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]"
                  >
                    Which plan fits?
                  </h2>
                  <p className="text-[14px] text-[var(--surface-fg-muted)]">
                    Answer three questions to highlight the matching plan below.
                  </p>
                </div>
                <p
                  aria-live="polite"
                  className="text-[14px] font-medium text-[var(--surface-link)]"
                >
                  Suggested fit: {recommendation.planName}
                </p>
              </div>

              <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
                <fieldset className="space-y-2.5">
                  <legend className="text-[13px] font-semibold text-[var(--surface-fg)]">
                    Events per year
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { value: '1', label: '1 event' },
                        { value: '2-6', label: '2–6 events' },
                        { value: '7+', label: '7+ events' },
                      ] as Array<{ value: EventsPerYearOption; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={answers.eventsPerYear === opt.value}
                        onClick={() => updateAnswers({ eventsPerYear: opt.value })}
                        className={`min-h-[44px] rounded-[var(--radius-pill)] px-4 text-[13px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          answers.eventsPerYear === opt.value
                            ? 'bg-[var(--blue)] text-[var(--bg)]'
                            : 'bg-[var(--surface-bg)] text-[var(--surface-fg)] ring-1 ring-[var(--surface-line)] hover:bg-[var(--surface-line)]/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="space-y-2.5">
                  <legend className="text-[13px] font-semibold text-[var(--surface-fg)]">
                    Number of clients
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { value: '1', label: '1 brand' },
                        { value: '2-5', label: '2–5 clients' },
                        { value: '6-15', label: '6–15 clients' },
                      ] as Array<{ value: ClientsCountOption; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={answers.clientsCount === opt.value}
                        onClick={() => updateAnswers({ clientsCount: opt.value })}
                        className={`min-h-[44px] rounded-[var(--radius-pill)] px-4 text-[13px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          answers.clientsCount === opt.value
                            ? 'bg-[var(--blue)] text-[var(--bg)]'
                            : 'bg-[var(--surface-bg)] text-[var(--surface-fg)] ring-1 ring-[var(--surface-line)] hover:bg-[var(--surface-line)]/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset className="space-y-2.5">
                  <legend className="text-[13px] font-semibold text-[var(--surface-fg)]">
                    Need white-label?
                  </legend>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { value: false, label: 'Standard Avezun' },
                      { value: true, label: 'White-label' },
                    ].map((opt) => (
                      <button
                        key={opt.label}
                        type="button"
                        aria-pressed={answers.needsWhiteLabel === opt.value}
                        onClick={() =>
                          updateAnswers({ needsWhiteLabel: opt.value })
                        }
                        className={`min-h-[44px] rounded-[var(--radius-pill)] px-4 text-[13px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                          answers.needsWhiteLabel === opt.value
                            ? 'bg-[var(--blue)] text-[var(--bg)]'
                            : 'bg-[var(--surface-bg)] text-[var(--surface-fg)] ring-1 ring-[var(--surface-line)] hover:bg-[var(--surface-line)]/25'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>

              <p className="border-t border-[var(--surface-line)] pt-4 text-[14px] text-[var(--surface-fg-muted)]">
                {recommendation.reason}
              </p>
            </SoftCard>
          </Container>
        </Section>

        <Section tone="alt" padding="md" aria-label="Pricing plans">
          <Container size="visual">
            <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="radiogroup"
                aria-label="Filter plans by billing cadence"
                className="relative grid w-full max-w-[360px] grid-cols-3 rounded-[var(--radius-pill)] bg-[var(--bg)] p-1 ring-1 ring-[var(--surface-line)]"
              >
                <span
                  aria-hidden="true"
                  className="avezun-thumb-glide pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-8px)/3)] rounded-[var(--radius-pill)] bg-[var(--surface-card)] shadow-sm ring-1 ring-[var(--surface-line)]/40"
                  style={{
                    transform: `translate3d(${activeTabIndex * 100}%, 0, 0)`,
                  }}
                />
                {BILLING_TABS.map((tab, index) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="radio"
                    aria-checked={billingTab === tab.id}
                    onClick={() => setBillingTab(tab.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    className={`relative z-10 min-h-[44px] rounded-[var(--radius-pill)] px-3 text-[13px] font-medium whitespace-nowrap cursor-pointer transition-colors motion-reduce:transition-none ${
                      billingTab === tab.id
                        ? 'text-[var(--surface-fg)]'
                        : 'text-[var(--surface-fg-muted)] hover:text-[var(--surface-fg)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <p className="text-[14px] text-[var(--surface-fg-muted)]">
                Prices exclude GST.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-6">
              {visiblePlans.map((plan, index) => (
                <Reveal
                  key={plan.id}
                  index={index}
                  className={
                    visiblePlans.length <= 2
                      ? 'lg:col-span-3'
                      : visiblePlans.length === 3
                        ? 'lg:col-span-2'
                        : index < 3
                          ? 'lg:col-span-2'
                          : 'lg:col-span-3'
                  }
                >
                  <PlanCard
                    plan={plan}
                    highlighted={helperEngaged && plan.id === recommendation.planId}
                  />
                </Reveal>
              ))}
            </div>

            <p className="mt-8 text-[14px] text-[var(--surface-fg-muted)]">
              Prices exclude GST. Extra play packs available.
            </p>
          </Container>
        </Section>

        <Section tone="light" padding="lg" aria-labelledby="comparison-heading">
          <Container size="visual">
            <div className="max-w-[640px]">
              <Eyebrow>Plan comparison</Eyebrow>
              <Headline
                id="comparison-heading"
                as="h2"
                size="card"
                className="mt-3"
              >
                Compare included plays, branding, and workspaces across all five
                plans.
              </Headline>
            </div>

            <ComparisonTable
              caption="Avezun plan capabilities comparison"
              columns={COMPARISON_COLUMNS}
              rows={COMPARISON_ROWS}
              className="mt-10"
            />
          </Container>
        </Section>
      </main>

      <SiteFooter />
    </div>
  );
}
