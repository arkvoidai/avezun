import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Carousel } from '@/components/Carousel';
import { Container } from '@/components/Container';
import { DarkCard } from '@/components/DarkCard';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { PillButton } from '@/components/PillButton';
import { PlanCard } from '@/components/PlanCard';
import { Section } from '@/components/Section';
import { SoftCard } from '@/components/SoftCard';
import { TextLink } from '@/components/TextLink';
import { PRICING_PLANS } from '@/features/pricing/pricingData';

function ActionsGrid({ tone }: { tone: 'light' | 'dark' }) {
  const isDark = tone === 'dark';

  return (
    <div
      data-tone={tone}
      data-surface={isDark ? 'stage' : undefined}
      className="rounded-[var(--radius-card-lg)] bg-[var(--surface-bg)] text-[var(--surface-fg)] p-6 sm:p-8 shadow-[var(--shadow-card)] space-y-8"
    >
      <Eyebrow>{isDark ? 'Dark Stage' : 'Light Workspace'}</Eyebrow>

      <div className="space-y-3">
        <h3 className="text-[18px] font-semibold">PillButton &amp; TextLink</h3>
        <div className="flex flex-wrap items-center gap-3">
          <PillButton variant="primary" size="hero">
            Hero pill
          </PillButton>
          <PillButton variant="primary" size="md">
            Primary md
          </PillButton>
          <PillButton variant="secondary" size="md">
            Secondary
          </PillButton>
          <PillButton variant="primary" loading>
            Loading
          </PillButton>
          <TextLink to="/pricing">Learn more</TextLink>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-[18px] font-semibold">
          Workspace Button variants &amp; states
        </h3>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="primary" size="sm">
            Primary sm
          </Button>
          <Button variant="primary" size="md">
            Primary md
          </Button>
          <Button variant="primary" size="lg">
            Primary lg
          </Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="secondary" disabled>
            Disabled
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {isDark ? (
          <DarkCard radius="md" padding="md">
            <p className="font-semibold mb-1">DarkCard surface</p>
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              Gradient charcoal-to-black panel without borders.
            </p>
          </DarkCard>
        ) : (
          <SoftCard radius="md" padding="md" interactive>
            <p className="font-semibold mb-1">Interactive SoftCard</p>
            <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
              Calm elevation shadow with 4px pointer-fine lift.
            </p>
          </SoftCard>
        )}

        <Card surface={isDark ? 'stage' : 'light'} padding="md">
          <p className="font-semibold mb-1">Standard Card</p>
          <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
            Clean surface container without hard 1px borders.
          </p>
        </Card>
      </div>
    </div>
  );
}

export function ButtonsAndTilesShowcase() {
  const samplePlans = PRICING_PLANS.slice(0, 2);

  return (
    <Section tone="light" padding="md" aria-labelledby="gallery-actions">
      <Container size="visual" className="space-y-8">
        <Headline id="gallery-actions" as="h2" size="card">
          Actions, Typography, Cards, Carousel &amp; Pricing
        </Headline>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ActionsGrid tone="light" />
          <ActionsGrid tone="dark" />
        </div>

        <Carousel
          label="Design gallery sample carousel"
          items={[1, 2, 3, 4].map((num) => ({
            id: `slide-${num}`,
            content: (
              <SoftCard radius="md" padding="md" className="min-h-[140px]">
                <Eyebrow>Slide 0{num}</Eyebrow>
                <p className="mt-2 font-semibold">CSS scroll-snap card</p>
              </SoftCard>
            ),
          }))}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {samplePlans.map((plan) => (
            <PlanCard key={plan.id} plan={plan} />
          ))}
        </div>
      </Container>
    </Section>
  );
}
