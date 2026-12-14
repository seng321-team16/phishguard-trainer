import type { ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth/AuthContext';
import { PublicOnly, RequireAuth, RequireRole } from './auth/guards';
import { ForbiddenState, NotFoundState } from './components/StateBlock';
import { ToastProvider } from './components/Toast';
import { ScenarioListPage } from './features/admin/ScenarioListPage';
import { LoginPage } from './features/auth/LoginPage';
import { RegisterPage } from './features/auth/RegisterPage';
import { HomePage } from './features/training/HomePage';
import { SummaryPage } from './features/training/SummaryPage';
import { TrainingPage } from './features/training/TrainingPage';
import { HistoryPage } from './features/history/HistoryPage';
import { AppLayout } from './layout/AppLayout';
import { AdminScenarioFormPage, AdminStatsPage } from './pages/placeholders';
import { ROUTES } from './routes';

/**
 * Providers of the app shell: the session (token, user, API client) and the toast.
 * The router and the query client live in `main.tsx` so that tests can supply their own.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>{children}</ToastProvider>
    </AuthProvider>
  );
}

/** Route table: one route per screen of docs/sprint-2/05-User-Flows.md, section 2. */
export function App() {
  return (
    <Routes>
      {/* Visitor: SCR-01, SCR-02 */}
      <Route element={<PublicOnly />}>
        <Route path={ROUTES.login} element={<LoginPage />} />
        <Route path={ROUTES.register} element={<RegisterPage />} />
      </Route>

      <Route element={<AppLayout />}>
        {/* Learner and admin: SCR-03 … SCR-07 */}
        <Route element={<RequireAuth />}>
          <Route path={ROUTES.home} element={<HomePage />} />
          <Route path={ROUTES.training} element={<TrainingPage />} />
          <Route path={ROUTES.summary} element={<SummaryPage />} />
          <Route path={ROUTES.history} element={<HistoryPage />} />

          {/* Admin only: SCR-08 … SCR-10 */}
          <Route element={<RequireRole roles={['admin']} />}>
            <Route path={ROUTES.adminScenarios} element={<ScenarioListPage />} />
            <Route path={ROUTES.adminScenarioNew} element={<AdminScenarioFormPage mode="new" />} />
            <Route
              path={ROUTES.adminScenarioEdit}
              element={<AdminScenarioFormPage mode="edit" />}
            />
            <Route path={ROUTES.adminStats} element={<AdminStatsPage />} />
          </Route>
        </Route>

        {/* SCR-11: forbidden (after a 403) and not found (any unknown address) */}
        <Route path={ROUTES.forbidden} element={<ForbiddenState />} />
        <Route path="*" element={<NotFoundState />} />
      </Route>
    </Routes>
  );
}
