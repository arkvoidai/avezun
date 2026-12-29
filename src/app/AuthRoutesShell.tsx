import { lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { CoreProviders } from '@/app/providers/AppProviders';
import {
  RequireAuth,
  RequireGuest,
  RequireOnboarding,
} from '@/features/auth/RouteGuards';
import NotFoundPage from '@/features/not-found/NotFoundPage';

const LoginPage = lazy(() => import('@/features/login/LoginPage'));
const SignupPage = lazy(() => import('@/features/auth/SignupPage'));
const ForgotPasswordPage = lazy(
  () => import('@/features/auth/ForgotPasswordPage'),
);
const ResetPasswordPage = lazy(
  () => import('@/features/auth/ResetPasswordPage'),
);
const OnboardingPage = lazy(() => import('@/features/auth/OnboardingPage'));
const AcceptInvitePage = lazy(() => import('@/features/auth/AcceptInvitePage'));
const WorkspaceRoutes = lazy(
  () => import('@/features/workspace/WorkspaceRoutes'),
);

export default function AuthRoutesShell() {
  return (
    <CoreProviders>
      <Routes>
        <Route
          path="/login"
          element={
            <RequireGuest>
              <LoginPage />
            </RequireGuest>
          }
        />
        <Route
          path="/signup"
          element={
            <RequireGuest>
              <SignupPage />
            </RequireGuest>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <RequireGuest>
              <ForgotPasswordPage />
            </RequireGuest>
          }
        />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/accept-invite" element={<AcceptInvitePage />} />
        <Route
          path="/onboarding"
          element={
            <RequireOnboarding>
              <OnboardingPage />
            </RequireOnboarding>
          }
        />
        <Route
          path="/app/*"
          element={
            <RequireAuth>
              <WorkspaceRoutes />
            </RequireAuth>
          }
        />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </CoreProviders>
  );
}
