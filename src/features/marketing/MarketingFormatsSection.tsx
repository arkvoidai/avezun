import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Carousel } from '@/components/Carousel';
import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Section } from '@/components/Section';
import { SoftCard } from '@/components/SoftCard';

function MemoryIllustration() {
  return (
    <svg
      viewBox="0 0 120 76"
      className="h-20 w-32"
      fill="none"
      aria-hidden="true"
    >
      <rect x="6" y="4" width="30" height="30" rx="7" stroke="#0071E3" strokeWidth="1.5" fill="#0071E3" fillOpacity="0.12" />
      <rect x="45" y="4" width="30" height="30" rx="7" stroke="#D2D2D7" strokeWidth="1.5" fill="#FFFFFF" />
      <rect x="84" y="4" width="30" height="30" rx="7" stroke="#0071E3" strokeWidth="1.5" fill="#0071E3" fillOpacity="0.12" />
      <rect x="6" y="42" width="30" height="30" rx="7" stroke="#D2D2D7" strokeWidth="1.5" fill="#FFFFFF" />
      <rect x="45" y="42" width="30" height="30" rx="7" stroke="#D2D2D7" strokeWidth="1.5" fill="#FFFFFF" />
      <rect x="84" y="42" width="30" height="30" rx="7" stroke="#D2D2D7" strokeWidth="1.5" fill="#FFFFFF" />
      <path d="M21 13L27 19L21 25L15 19L21 13Z" stroke="#0071E3" strokeWidth="1.5" />
      <path d="M99 13L105 19L99 25L93 19L99 13Z" stroke="#0071E3" strokeWidth="1.5" />
    </svg>
  );
}

function QuizIllustration() {
  return (
    <svg
      viewBox="0 0 140 76"
      className="h-20 w-36"
      fill="none"
      aria-hidden="true"
    >
      <rect x="8" y="6" width="68" height="8" rx="4" fill="#D2D2D7" />
      <rect x="8" y="24" width="124" height="20" rx="7" stroke="#0071E3" strokeWidth="1.5" fill="#0071E3" fillOpacity="0.1" />
      <circle cx="22" cy="34" r="4" stroke="#0071E3" strokeWidth="1.5" fill="#0071E3" />
      <rect x="34" y="31" width="62" height="6" rx="3" fill="#1D1D1F" fillOpacity="0.7" />
      <rect x="8" y="50" width="124" height="20" rx="7" stroke="#D2D2D7" strokeWidth="1.5" fill="#FFFFFF" />
      <circle cx="22" cy="60" r="4" stroke="#86868B" strokeWidth="1.5" />
      <rect x="34" y="57" width="48" height="6" rx="3" fill="#86868B" fillOpacity="0.45" />
    </svg>
  );
}

function ReactionIllustration() {
  return (
    <svg
      viewBox="0 0 88 88"
      className="h-20 w-20"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="44" cy="44" r="36" stroke="#D2D2D7" strokeWidth="1.5" />
      <circle cx="44" cy="44" r="23" stroke="#0071E3" strokeOpacity="0.45" strokeWidth="1.5" />
      <circle cx="44" cy="44" r="10" stroke="#0071E3" strokeWidth="1.5" fill="#0071E3" fillOpacity="0.16" />
      <circle cx="44" cy="44" r="3.5" fill="#0071E3" />
    </svg>
  );
}

function CatchIllustration() {
  return (
    <svg
      viewBox="0 0 132 76"
      className="h-20 w-32"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="32" cy="18" r="7" stroke="#0071E3" strokeWidth="1.5" fill="#0071E3" fillOpacity="0.15" />
      <rect x="60" y="28" width="12" height="12" rx="3" stroke="#86868B" strokeWidth="1.5" />
      <circle cx="100" cy="14" r="6" stroke="#86868B" strokeWidth="1.5" />
      <path d="M32 30V46" stroke="#0071E3" strokeWidth="1.5" strokeDasharray="3 3" />
      <rect x="24" y="58" width="84" height="10" rx="5" stroke="#1D1D1F" strokeWidth="1.5" fill="#1D1D1F" fillOpacity="0.88" />
    </svg>
  );
}

const GAME_FORMATS = [
  {
    id: 'memory-match',
    title: 'Memory match',
    description: 'Flip-pair challenges tailored for product families and skus.',
    illustration: <MemoryIllustration />,
  },
  {
    id: 'quiz',
    title: 'Quiz',
    description: 'Timed knowledge rounds for keynotes, briefings, and dealers.',
    illustration: <QuizIllustration />,
  },
  {
    id: 'reaction-tap',
    title: 'Reaction tap',
    description:
      'High-frequency millisecond sprints built for busy booth queues.',
    illustration: <ReactionIllustration />,
  },
  {
    id: 'catch-and-dodge',
    title: 'Catch and dodge',
    description: 'Fast thumb-controlled collecting tuned for one-handed play.',
    illustration: <CatchIllustration />,
  },
];

export function MarketingFormatsSection() {
  return (
    <Section
      id="formats"
      tone="light"
      padding="lg"
      aria-labelledby="formats-headline"
    >
      <Container size="visual">
        <div className="max-w-[680px]">
          <Eyebrow>Game formats</Eyebrow>
          <Headline
            id="formats-headline"
            as="h2"
            size="section"
            className="mt-3"
          >
            Four mechanics, tuned for live queues.
          </Headline>
        </div>

        <div className="mt-12 md:mt-16">
          <Carousel
            label="Event game formats"
            items={GAME_FORMATS.map((format) => ({
              id: format.id,
              content: (
                <SoftCard
                  radius="lg"
                  padding="md"
                  interactive
                  className="flex h-full min-h-[296px] flex-col justify-between gap-6"
                >
                  <div className="flex h-28 items-center justify-center rounded-[var(--radius-card-md)] bg-[var(--bg-alt)] p-4">
                    {format.illustration}
                  </div>
                  <div className="flex items-end justify-between gap-4">
                    <div>
                      <h3 className="text-[20px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                        {format.title}
                      </h3>
                      <p className="mt-1.5 text-[14px] leading-[1.47] text-[var(--surface-fg-muted)]">
                        {format.description}
                      </p>
                    </div>
                    <Link
                      to="/play/demo"
                      aria-label={`Preview ${format.title} player stage`}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-pill)] bg-[var(--bg-alt)] text-[var(--surface-fg)] hover:bg-[var(--surface-line)]/55"
                    >
                      <ChevronRight
                        aria-hidden="true"
                        className="h-4 w-4"
                        strokeWidth={1.5}
                      />
                    </Link>
                  </div>
                </SoftCard>
              ),
            }))}
          />
        </div>
      </Container>
    </Section>
  );
}
