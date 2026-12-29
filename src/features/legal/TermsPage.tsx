import { Container } from '@/components/Container';
import { Eyebrow } from '@/components/Eyebrow';
import { Headline } from '@/components/Headline';
import { Section } from '@/components/Section';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';
import { SoftCard } from '@/components/SoftCard';
import { SeoHead } from '@/lib/seo';

export default function TermsPage() {
  return (
    <div className="min-h-[100dvh] min-w-0 flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <SeoHead
        title="Terms of Service — Avezun"
        description="Draft terms of service placeholder governing Avezun campaign workspaces and event activations."
        canonicalPath="/terms"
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
        <Section tone="light" padding="md" aria-labelledby="terms-headline">
          <Container size="text">
            <Eyebrow>Legal</Eyebrow>
            <Headline
              id="terms-headline"
              as="h1"
              size="section"
              className="mt-3"
            >
              Terms of Service
            </Headline>
            <p className="mt-3 text-[14px] font-medium text-[var(--blue)]">
              Draft: to be reviewed by counsel
            </p>

            <SoftCard radius="lg" padding="lg" className="mt-8 space-y-6">
              <div className="space-y-2">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                  Workspace &amp; campaign responsibility
                </h2>
                <p className="text-[15px] leading-[1.6] text-[var(--surface-fg-muted)]">
                  Organisations configuring campaigns in Avezun are responsible
                  for uploaded creative assets, published prize rules,
                  eligibility terms, and compliance with applicable event and
                  promotional laws.
                </p>
              </div>

              <div className="space-y-2 border-t border-[var(--surface-line)] pt-6">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                  Plan windows and play quotas
                </h2>
                <p className="text-[15px] leading-[1.6] text-[var(--surface-fg-muted)]">
                  Active campaign durations, included play limits, and client
                  workspace counts follow the active plan entitlement. Prices
                  listed on the pricing page are starting hypotheses and exclude
                  GST.
                </p>
              </div>

              <div className="space-y-2 border-t border-[var(--surface-line)] pt-6">
                <h2 className="text-[19px] font-semibold tracking-[-0.015em] text-[var(--surface-fg)]">
                  Billing &amp; inquiries
                </h2>
                <p className="text-[15px] leading-[1.6] text-[var(--surface-fg-muted)]">
                  To request an invoice or commercial agreement prior to going
                  live, write to{' '}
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
