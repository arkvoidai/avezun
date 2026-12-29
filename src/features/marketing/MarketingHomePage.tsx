import { SiteFooter } from '@/components/SiteFooter';
import { SiteNav } from '@/components/SiteNav';
import { MarketingAgenciesSection } from '@/features/marketing/MarketingAgenciesSection';
import { MarketingDemoSection } from '@/features/marketing/MarketingDemoSection';
import { MarketingFairPlaySection } from '@/features/marketing/MarketingFairPlaySection';
import { MarketingFormatsSection } from '@/features/marketing/MarketingFormatsSection';
import { MarketingHeroSection } from '@/features/marketing/MarketingHeroSection';
import { MarketingHowItWorksSection } from '@/features/marketing/MarketingHowItWorksSection';
import { MarketingPricingAndFaqSection } from '@/features/marketing/MarketingPricingAndFaqSection';
import { MarketingUseCaseStrip } from '@/features/marketing/MarketingUseCaseStrip';
import { MarketingWorkflowSection } from '@/features/marketing/MarketingWorkflowSection';
import { SeoHead } from '@/lib/seo';

const HOME_JSON_LD = [
  {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Avezun',
    url: 'https://avezun.com',
    email: 'heyarkvoid@gmail.com',
    description:
      'Multi-tenant campaign workspace for agencies running branded browser event games.',
  },
  {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Avezun',
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Web Browser',
    url: 'https://avezun.com',
    description:
      'Create branded event games, live stage leaderboards, and consent-aware lead capture campaigns without app installs.',
    offers: {
      '@type': 'Offer',
      price: '24999',
      priceCurrency: 'INR',
    },
  },
];

export default function MarketingHomePage() {
  return (
    <div className="min-h-[100dvh] min-w-0 bg-[var(--bg)] text-[var(--text)] flex flex-col">
      <SeoHead
        title="Avezun — Branded games for every event"
        description="The campaign workspace for agencies running branded browser event games, live leaderboards, and transparent consent capture."
        canonicalPath="/"
        jsonLd={HOME_JSON_LD}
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
        <MarketingHeroSection />
        <MarketingUseCaseStrip />
        <MarketingWorkflowSection />
        <MarketingDemoSection />
        <MarketingFormatsSection />
        <MarketingAgenciesSection />
        <MarketingFairPlaySection />
        <MarketingHowItWorksSection />
        <MarketingPricingAndFaqSection />
      </main>
      <SiteFooter />
    </div>
  );
}
