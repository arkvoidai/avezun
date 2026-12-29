import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Container } from '@/components/Container';
import { DarkCard } from '@/components/DarkCard';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { pillButtonVariants } from '@/components/PillButton';
import { Section } from '@/components/Section';
import { SoftCard } from '@/components/SoftCard';
import { ButtonsAndTilesShowcase } from '@/features/design/ButtonsAndTilesShowcase';
import { FormsShowcase } from '@/features/design/FormsShowcase';
import { OverlaysAndDataShowcase } from '@/features/design/OverlaysAndDataShowcase';
import { useReducedMotion } from '@/lib/useReducedMotion';

export default function DesignPage() {
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    document.title = 'Design System — Avezun';
  }, []);

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text)]">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <header className="border-b border-[var(--line)] bg-[var(--bg)] px-5 sm:px-6 lg:px-8 py-8">
        <Container size="visual" className="px-0 sm:px-0 lg:px-0">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-2">
              <Eyebrow>Internal Component Gallery</Eyebrow>
              <Headline as="h1" size="section">
                Avezun Design System
              </Headline>
              <p className="text-[length:var(--text-small)] text-[var(--text-2)]">
                Light workspace + pure black event stage with single blue
                accent. Reduced motion:{' '}
                {reducedMotion ? 'reduce' : 'no-preference'}.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/app"
                className={pillButtonVariants({
                  variant: 'secondary',
                  size: 'sm',
                })}
              >
                AppShell preview
              </Link>
              <Link
                to="/play/demo"
                className={pillButtonVariants({
                  variant: 'primary',
                  size: 'sm',
                })}
              >
                StageShell preview
              </Link>
            </div>
          </div>
        </Container>
      </header>

      <main id="main-content" tabIndex={-1} className="focus:outline-none">
        <Section tone="alt" padding="md" aria-labelledby="gallery-shells">
          <Container size="visual" className="space-y-6">
            <Headline id="gallery-shells" as="h2" size="card">
              Shells &amp; Elevation
            </Headline>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <SoftCard radius="lg" padding="lg" className="space-y-3">
                <Eyebrow>AppShell</Eyebrow>
                <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                  Left sidebar at 1024px+, collapsible rail at 768–1023px,
                  bottom tab bar below 768px.
                </p>
                <div className="pt-2">
                  <Link
                    to="/app"
                    className={pillButtonVariants({
                      variant: 'secondary',
                      size: 'sm',
                    })}
                  >
                    Open /app
                  </Link>
                </div>
              </SoftCard>

              <DarkCard radius="lg" padding="lg" className="space-y-3">
                <Eyebrow className="text-[var(--link-dark)]">
                  StageShell
                </Eyebrow>
                <p className="text-[length:var(--text-small)] text-[var(--surface-fg-muted)]">
                  Pure black stage surface, 100dvh full height, safe-area inset
                  padding for mobile browsers and displays.
                </p>
                <div className="pt-2">
                  <Link
                    to="/play/demo"
                    className={pillButtonVariants({
                      variant: 'primary',
                      size: 'sm',
                    })}
                  >
                    Open /play/demo
                  </Link>
                </div>
              </DarkCard>
            </div>
          </Container>
        </Section>

        <ButtonsAndTilesShowcase />
        <FormsShowcase />
        <OverlaysAndDataShowcase />
      </main>
    </div>
  );
}
