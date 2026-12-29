import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Reveal } from '@/components/Reveal';
import { Section } from '@/components/Section';
import { ConsentMockup } from '@/features/marketing/mockups/ConsentMockup';

const FAIR_PLAY_POINTS = [
  {
    title: 'Verified scores',
    description:
      'Server-side validation checks play duration and rule bounds before an entry enters the leaderboard.',
  },
  {
    title: 'Consent records',
    description:
      'Every lead opt-in begins unticked and stores the participant timestamp and exact notice version.',
  },
  {
    title: 'Data export',
    description:
      'Export consented contacts and play totals per campaign with clear workspace retention controls.',
  },
];

export function MarketingFairPlaySection() {
  return (
    <Section
      id="fair-play"
      tone="light"
      padding="lg"
      aria-labelledby="fairplay-headline"
    >
      <Container size="visual">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          <div className="lg:col-span-6">
            <Eyebrow>Fair play and consent</Eyebrow>
            <Headline
              id="fairplay-headline"
              as="h2"
              size="section"
              className="mt-3"
            >
              Clean leaderboards and transparent lead capture.
            </Headline>

            <dl className="mt-10 space-y-6 border-t border-[var(--surface-line)] pt-8">
              {FAIR_PLAY_POINTS.map((point) => (
                <div key={point.title}>
                  <dt className="text-[18px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                    {point.title}
                  </dt>
                  <dd className="mt-1.5 text-[15px] leading-[1.47] text-[var(--surface-fg-muted)]">
                    {point.description}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <Reveal className="lg:col-span-6">
            <ConsentMockup />
          </Reveal>
        </div>
      </Container>
    </Section>
  );
}
