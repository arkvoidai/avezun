import { lazy, Suspense, type ReactNode } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { GlobalErrorBoundary } from '@/components/ErrorBoundary';
import PrivacyPage from '@/features/legal/PrivacyPage';
import TermsPage from '@/features/legal/TermsPage';
import MarketingHomePage from '@/features/marketing/MarketingHomePage';
import PricingPage from '@/features/pricing/PricingPage';

const PlayStagePage = lazy(() => import('@/features/stage/PlayStagePage'));
const DisplayStagePage = lazy(
  () => import('@/features/stage/DisplayStagePage'),
);
const SharedReportPage = lazy(() => import('@/features/reports/SharedReportPage'));
const PlatformAdminPage = lazy(() =>
  import('@/features/admin/PlatformAdminPage').then((mod) => ({ default: mod.PlatformAdminPage })),
);
const WithdrawConsentPage = lazy(() =>
  import('@/app/stageExports').then((mod) => ({ default: mod.WithdrawConsentPage })),
);
const CampaignPrivacyNoticePage = lazy(() =>
  import('@/app/stageExports').then((mod) => ({ default: mod.CampaignPrivacyNoticePage })),
);
const HealthPage = lazy(() =>
  import('@/features/health/HealthPage').then((mod) => ({
    default: mod.HealthPage,
  })),
);
const AuthRoutesShell = lazy(() => import('@/app/AuthRoutesShell'));
const NotFoundPage = lazy(() => import('@/features/not-found/NotFoundPage'));

function RouteFallback() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="min-h-[100dvh] flex items-center justify-center bg-[var(--bg)] text-[var(--text)] p-6"
    >
      <p className="text-[length:var(--text-small)] text-[var(--text-2)]">
        Loading Avezun...
      </p>
    </div>
  );
}

function LazyRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<RouteFallback />}>{children}</Suspense>;
}

export function AppRoutes() {
  const location = useLocation();

  return (
    <GlobalErrorBoundary key={location.pathname}>
      <div key={location.pathname} className="avezun-route-enter">
        <Routes location={location}>
          <Route path="/" element={<MarketingHomePage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="/terms" element={<TermsPage />} />
          <Route
            path="/play/:slug"
            element={
              <LazyRoute>
                <PlayStagePage />
              </LazyRoute>
            }
          />
          <Route
            path="/demo"
            element={
              <LazyRoute>
                <PlayStagePage />
              </LazyRoute>
            }
          />
          <Route
            path="/demo/:format"
            element={
              <LazyRoute>
                <PlayStagePage />
              </LazyRoute>
            }
          />
          <Route
            path="/display/:slug"
            element={
              <LazyRoute>
                <DisplayStagePage />
              </LazyRoute>
            }
          />
          <Route
            path="/withdraw/:receiptId"
            element={
              <LazyRoute>
                <WithdrawConsentPage />
              </LazyRoute>
            }
          />
          <Route
            path="/privacy/:slug"
            element={
              <LazyRoute>
                <CampaignPrivacyNoticePage />
              </LazyRoute>
            }
          />
          <Route
            path="/health"
            element={
              <LazyRoute>
                <HealthPage />
              </LazyRoute>
            }
          />
          <Route
            path="/r/:token"
            element={
              <LazyRoute>
                <SharedReportPage />
              </LazyRoute>
            }
          />
          <Route
            path="/admin"
            element={
              <LazyRoute>
                <PlatformAdminPage />
              </LazyRoute>
            }
          />
          <Route
            path="/login"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="/signup"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="/forgot-password"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="/reset-password"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="/accept-invite"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="/onboarding"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="/app/*"
            element={
              <LazyRoute>
                <AuthRoutesShell />
              </LazyRoute>
            }
          />
          <Route
            path="*"
            element={
              <LazyRoute>
                <NotFoundPage />
              </LazyRoute>
            }
          />
        </Routes>
      </div>
    </GlobalErrorBoundary>
  );
}
