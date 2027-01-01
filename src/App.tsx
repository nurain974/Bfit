import { useEffect } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useAuth } from './hooks/useAuth';
import { useModules } from './hooks/useModules';
import { useTheme } from './hooks/useTheme';
import { AuthPage } from './pages/AuthPage';
import { BillingPage } from './pages/BillingPage';
import { DailyLogPage } from './pages/DailyLogPage';
import { DashboardPage } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { JourneyPage } from './pages/JourneyPage';
import { LegalPage } from './pages/LegalPage';
import { NutritionPage } from './pages/NutritionPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { ProgressPage } from './pages/ProgressPage';
import { RecapPage } from './pages/RecapPage';
import { SettingsPage } from './pages/SettingsPage';
import { TrainingPage } from './pages/TrainingPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname]);
  return null;
}

export function App() {
  const { preference, resolvedTheme, setPreference, toggleTheme } = useTheme();
  const { modules, toggleModule } = useModules();
  const auth = useAuth();
  const userId = auth.user?.id ?? null;

  return (
    <Layout
      resolvedTheme={resolvedTheme}
      themePreference={preference}
      onToggleTheme={toggleTheme}
    >
      <ScrollToTop />
      <Routes>
        <Route
          path="/"
          element={
            <DashboardPage
              modules={modules}
              userId={userId}
              userName={auth.profile?.name || null}
              authConfigured={auth.isConfigured}
            />
          }
        />
        <Route
          path="/auth"
          element={
            <AuthPage
              isConfigured={auth.isConfigured}
              isAuthenticated={Boolean(auth.user)}
              onSignInEmail={auth.signInWithEmail}
              onSignUpEmail={auth.signUpWithEmail}
              onResetPassword={auth.resetPassword}
              onSendPhoneOtp={auth.sendPhoneOtp}
              onVerifyPhoneOtp={auth.verifyPhoneOtp}
            />
          }
        />
        <Route
          path="/onboarding"
          element={
            <OnboardingPage
              isConfigured={auth.isConfigured}
              isAuthenticated={Boolean(auth.user)}
              modules={modules}
              onToggleModule={toggleModule}
              onSaveOnboarding={auth.saveOnboarding}
            />
          }
        />
        <Route
          path="/log"
          element={
            <DailyLogPage
              userId={userId}
              authConfigured={auth.isConfigured}
              modules={modules}
            />
          }
        />
        <Route
          path="/training"
          element={
            <TrainingPage
              userId={userId}
              authConfigured={auth.isConfigured}
              modules={modules}
            />
          }
        />
        <Route
          path="/nutrition"
          element={
            <NutritionPage
              userId={userId}
              authConfigured={auth.isConfigured}
              isMinor={Boolean(auth.profile?.is_minor)}
            />
          }
        />
        <Route
          path="/progress"
          element={<ProgressPage userId={userId} authConfigured={auth.isConfigured} />}
        />
        <Route
          path="/journey"
          element={
            <JourneyPage
              userId={userId}
              authConfigured={auth.isConfigured}
              isMinor={Boolean(auth.profile?.is_minor)}
              modules={modules}
            />
          }
        />
        <Route
          path="/expenses"
          element={<ExpensesPage userId={userId} authConfigured={auth.isConfigured} />}
        />
        <Route
          path="/billing"
          element={
            <BillingPage
              userId={userId}
              authConfigured={auth.isConfigured}
              profile={auth.profile}
            />
          }
        />
        <Route
          path="/recap"
          element={
            <RecapPage
              userId={userId}
              authConfigured={auth.isConfigured}
              modules={modules}
            />
          }
        />
        <Route path="/legal" element={<LegalPage />} />
        <Route
          path="/settings"
          element={
            <SettingsPage
              themePreference={preference}
              onChangeTheme={setPreference}
              modules={modules}
              onToggleModule={toggleModule}
              authConfigured={auth.isConfigured}
              userEmail={auth.user?.email ?? auth.user?.phone ?? null}
              profile={auth.profile}
              onSignOut={auth.signOut}
              onDeleteAccount={auth.deleteAccount}
            />
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default App;
