import { Link } from 'react-router-dom';
import { Accordion } from '@/components/Accordion';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Lede } from '@/components/Lede';
import { pillButtonVariants } from '@/components/PillButton';
import { PlanCard } from '@/components/PlanCard';
import { Reveal } from '@/components/Reveal';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';
import { PRICING_PLANS } from '@/features/pricing/pricingData';

const FAQ_ITEMS = [
  {
    value: 'no-install',
    trigger: 'Do attendees need to install an app?',
    content:
      'No. Every campaign runs directly in standard mobile and desktop browsers from a QR code or link.',
  },
  {
    value: 'staff-accounts',
    trigger: 'Who uses staff login accounts?',
    content:
      'Only agency and client staff sign in to build campaigns and export reports. Players enter the stage without creating an account.',
  },
  {
    value: 'white-label',
    trigger: 'Can campaigns use our client branding?',
    content:
      'Yes. Event Pass Pro and Agency Studio plans include white-label styling, with custom domains supported on Agency Studio.',
  },
  {
    value: 'consent-records',
    trigger: 'How is participant consent recorded?',
    content:
      'Lead submission is optional. When enabled, checkboxes default to unticked and each submission stores the timestamp and notice version.',
  },
  {
    value: 'big-screen',
    trigger: 'Can we run a leaderboard on a venue TV or LED wall?',
    content:
      'Yes. Dedicated big-screen display routes present high-contrast leaderboards and QR join prompts on dark stage surfaces.',
  },
  {
    value: 'preview-testing',
    trigger: 'Can we test a campaign before publishing it?',
    content:
      'Yes. Every draft generates a 15-minute signed preview link inside the campaign builder so teams can verify branding and copy safely.',
  },
  {
    value: 'play-capacity',
    trigger: 'What happens if an event exceeds its included plays?',
    content:
      'Published campaigns stay cached as static JSON for fast loading, and extra play packs can be added when booth traffic exceeds the plan quota.',
  },
  {
    value: 'pricing-final',
    trigger: 'Are listed prices final?',
    content:
      'Listed prices are starting hypotheses and exclude GST. Invoices are issued per campaign pass or annual studio plan.',
  },
];

export function MarketingPricingAndFaqSection() {
  const previewPlans = PRICING_PLANS.slice(0, 3);

  return (
    <>
      <Section
        id="pricing-preview"
        tone="light"
        padding="lg"
        aria-labelledby="pricing-preview-headline"
      >
        <Container size="visual">
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-[660px]">
              <Eyebrow>Pricing</Eyebrow>
              <Headline
                id="pricing-preview-headline"
                as="h2"
                size="section"
                className="mt-3"
              >
                Per-campaign passes and annual studios.
              </Headline>
            </div>
            <TextLink to="/pricing" className="self-start md:self-auto">
              Compare all plans
            </TextLink>
          </div>

          <div className="no-scrollbar mt-12 flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 md:grid md:grid-cols-3 md:gap-4 lg:gap-6 md:overflow-visible md:pb-0">
            {previewPlans.map((plan, index) => (
              <Reveal
                key={plan.id}
                index={index}
                className="w-[84vw] max-w-[340px] shrink-0 snap-start md:w-auto md:max-w-none md:shrink"
              >
                <PlanCard plan={plan} />
              </Reveal>
            ))}
          </div>

          <p className="mt-8 text-[14px] text-[var(--surface-fg-muted)]">
            Prices exclude GST. Extra play packs available.
          </p>
        </Container>
      </Section>

      <Section
        id="faq"
        tone="alt"
        padding="lg"
        aria-labelledby="faq-headline"
      >
        <Container size="text">
          <div className="mx-auto max-w-[760px]">
            <Eyebrow>FAQ</Eyebrow>
            <Headline id="faq-headline" as="h2" size="section" className="mt-3">
              Common questions before an event goes live.
            </Headline>
            <Accordion items={FAQ_ITEMS} className="mt-12" />
          </div>
        </Container>
      </Section>

      <Section tone="dark" padding="lg" aria-labelledby="closing-cta-headline">
        <Container size="text" className="text-center">
          <Reveal>
            <Headline
              id="closing-cta-headline"
              as="h2"
              size="section"
              className="mx-auto max-w-[720px]"
            >
              Launch your next event stage.
            </Headline>
            <Lede className="mx-auto mt-5 max-w-[540px]">
              Built for agencies, brands, and live event teams delivering
              browser-first activations.
            </Lede>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
              <Link
                to="/app"
                className={pillButtonVariants({
                  variant: 'primary',
                  size: 'hero',
                })}
              >
                Open workspace
              </Link>
              <TextLink to="/pricing">View pricing</TextLink>
            </div>
          </Reveal>
        </Container>
      </Section>
    </>
  );
}
