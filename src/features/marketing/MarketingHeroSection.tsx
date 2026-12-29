import { Link } from 'react-router-dom';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Lede } from '@/components/Lede';
import { pillButtonVariants } from '@/components/PillButton';
import { Section } from '@/components/Section';
import { TextLink } from '@/components/TextLink';
import { DisplayMockup } from '@/features/marketing/mockups/DisplayMockup';
import { PhoneMockup } from '@/features/marketing/mockups/PhoneMockup';

export function MarketingHeroSection() {
  return (
    <Section
      tone="light"
      padding="none"
      aria-labelledby="hero-headline"
      className="pt-12 pb-14 md:pt-20 md:pb-[96px]"
    >
      <Container size="visual">
        <div className="mx-auto max-w-[820px] text-center">
          <Eyebrow>Browser event games platform</Eyebrow>
          <Headline id="hero-headline" as="h1" size="hero" className="mt-4">
            Branded games for every event.
          </Headline>
          <Lede className="mx-auto mt-5 max-w-[600px]">
            The campaign workspace for agencies running branded event games.
          </Lede>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            <Link
              to="/pricing"
              className={pillButtonVariants({
                variant: 'primary',
                size: 'hero',
              })}
            >
              View pricing
            </Link>
            <TextLink to="/demo">See the player stage</TextLink>
          </div>
        </div>

        <div
          style={{ background: 'var(--hero-radial)' }}
          className="avezun-hero-mockups relative mt-10 md:mt-16 rounded-[var(--radius-card-lg)] px-2 py-6 sm:px-6 md:py-10"
        >
          <div className="mx-auto flex max-w-[1020px] flex-col items-center gap-6 lg:flex-row lg:items-end lg:justify-center lg:gap-0">
            <div className="relative z-20 lg:-mr-[78px] lg:pb-2">
              <PhoneMockup />
            </div>
            <div className="relative z-10 w-full max-w-[540px] lg:max-w-[650px] lg:flex-1">
              <DisplayMockup />
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
