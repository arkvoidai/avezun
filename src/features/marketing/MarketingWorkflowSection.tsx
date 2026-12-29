import { FileCheck2, Globe, ShieldCheck } from 'lucide-react';
import { Container } from '@/components/Container';
import { Headline } from '@/components/Headline';
import { Reveal } from '@/components/Reveal';
import { Section } from '@/components/Section';

const STATEMENT_POINTS = [
  {
    icon: Globe,
    title: 'Opens in any browser',
    description:
      'Runs cleanly on iOS, Android, and booth display browsers with no download.',
  },
  {
    icon: ShieldCheck,
    title: 'Scores verified on the server',
    description:
      'Session timing and rule bounds are checked before publishing ranks.',
  },
  {
    icon: FileCheck2,
    title: 'Consent recorded per lead',
    description:
      'Optional lead capture stores explicit opt-in state and notice version.',
  },
];

export function MarketingWorkflowSection() {
  return (
    <Section
      tone="dark"
      padding="none"
      aria-labelledby="statement-headline"
      className="py-20 md:py-[120px]"
    >
      <Container size="text">
        <Reveal>
          <Headline
            id="statement-headline"
            as="h2"
            size="section"
            className="mx-auto max-w-[780px] text-center"
          >
            No app. No account. Just scan and play.
          </Headline>
        </Reveal>

        <div className="mt-12 md:mt-14 grid grid-cols-1 gap-8 md:grid-cols-3 md:gap-8 border-t border-[var(--surface-line)] pt-10">
          {STATEMENT_POINTS.map((point, index) => {
            const Icon = point.icon;
            return (
              <Reveal key={point.title} index={index}>
                <div className="space-y-2.5">
                  <Icon
                    aria-hidden="true"
                    className="h-5 w-5 text-[var(--link-dark)]"
                    strokeWidth={1.5}
                  />
                  <h3 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                    {point.title}
                  </h3>
                  <p className="text-[15px] leading-[1.47] text-[var(--surface-fg-muted)]">
                    {point.description}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </Container>
    </Section>
  );
}
