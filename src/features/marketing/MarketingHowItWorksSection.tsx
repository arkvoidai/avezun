import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Reveal } from '@/components/Reveal';
import { Section } from '@/components/Section';

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Build',
    description:
      'Configure client branding, game rules, and optional lead capture in one workspace.',
  },
  {
    number: '02',
    title: 'Publish by QR',
    description:
      'Generate crisp QR links and open the dark big-screen leaderboard ready for booth screens.',
  },
  {
    number: '03',
    title: 'Run and report',
    description:
      'Monitor plays live during the event and export clean CSV or summary reports after wrap.',
  },
];

export function MarketingHowItWorksSection() {
  return (
    <Section
      id="how-it-works"
      tone="alt"
      padding="lg"
      aria-labelledby="how-it-works-headline"
    >
      <Container size="visual">
        <div className="max-w-[680px]">
          <Eyebrow>How it works</Eyebrow>
          <Headline
            id="how-it-works-headline"
            as="h2"
            size="section"
            className="mt-3"
          >
            Three steps from brief to live stage.
          </Headline>
        </div>

        <ol className="relative mt-12 md:mt-16 grid grid-cols-1 gap-10 md:grid-cols-3 md:gap-8">
          <li
            aria-hidden="true"
            className="hidden md:block list-none pointer-events-none absolute top-[22px] left-6 right-6 h-px bg-[var(--surface-line)]"
          />
          <li
            aria-hidden="true"
            className="md:hidden list-none pointer-events-none absolute top-6 bottom-6 left-[22px] w-px bg-[var(--surface-line)]"
          />

          {WORKFLOW_STEPS.map((step, index) => (
            <li key={step.number} className="relative">
              <Reveal index={index}>
                <div className="flex gap-5 md:block">
                  <div className="relative z-10 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--surface-bg)] text-[17px] font-semibold tracking-[-0.02em] text-[var(--blue)] ring-1 ring-[var(--surface-line)] tabular-nums md:h-12 md:w-12 md:text-[20px]">
                    {step.number}
                  </div>
                  <div className="md:mt-6">
                    <Headline as="h3" size="card">
                      {step.title}
                    </Headline>
                    <p className="mt-2.5 text-[15px] leading-[1.47] text-[var(--surface-fg-muted)]">
                      {step.description}
                    </p>
                  </div>
                </div>
              </Reveal>
            </li>
          ))}
        </ol>
      </Container>
    </Section>
  );
}
