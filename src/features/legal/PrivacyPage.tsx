import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Section } from '@/components/Section';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';
import { SoftCard } from '@/components/SoftCard';
import { SeoHead } from '@/lib/seo';

export default function PrivacyPage() {
  return (
    <div className="min-h-[100dvh] min-w-0 flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <SeoHead
        title="Privacy Notice — Avezun"
        description="Draft privacy notice placeholder for Avezun marketing and event campaign operations."
        canonicalPath="/privacy"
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
        <Section tone="light" padding="md" aria-labelledby="privacy-headline">
          <Container size="text">
            <Eyebrow>Legal</Eyebrow>
            <Headline
              id="privacy-headline"
              as="h1"
              size="section"
              className="mt-3"
            >
              Privacy Notice
            </Headline>
            <p className="mt-3 text-[14px] font-medium text-[var(--blue)]">
              Draft: to be reviewed by counsel
            </p>

            <SoftCard radius="lg" padding="lg" className="mt-8 space-y-6">
              <div className="space-y-2">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                  Marketing website posture
                </h2>
                <p className="text-[15px] leading-[1.6] text-[var(--surface-fg-muted)]">
                  Avezun marketing pages run without third-party advertising
                  trackers or behavioural cookies. Inquiries sent via email are
                  used solely to respond to workspace or billing requests.
                </p>
              </div>

              <div className="space-y-2 border-t border-[var(--surface-line)] pt-6">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                  Event participant consent records
                </h2>
                <p className="text-[15px] leading-[1.6] text-[var(--surface-fg-muted)]">
                  When an event organiser enables optional lead capture inside a
                  campaign, purpose checkboxes start unticked by default and
                  consent records capture the exact notice version and time of
                  submission under the organiser&apos;s instructions.
                </p>
              </div>

              <div className="space-y-2 border-t border-[var(--surface-line)] pt-6">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                  Contact
                </h2>
                <p className="text-[15px] leading-[1.6] text-[var(--surface-fg-muted)]">
                  Questions regarding data handling or deletion requests can be
                  addressed to{' '}
                  <a
                    href="mailto:heyarkvoid@gmail.com"
                    className="text-[var(--surface-link)] hover:underline"
                  >
                    heyarkvoid@gmail.com
                  </a>
                  .
                </p>
              </div>
            </SoftCard>
          </Container>
        </Section>
      </main>

      <SiteFooter />
    </div>
  );
}
