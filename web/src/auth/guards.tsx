import { Navigate, Outlet } from 'react-router-dom';
import { ForbiddenState } from '../components/StateBlock';
import { ROUTES } from '../routes';
import { useAuth, type Role } from './AuthContext';

/*
 * Route guards. They only decide what the browser shows; the decision that counts is made
 * by the server on every request (FR-12, ADR-0003).
 */

/** Screens for logged-in users. A visitor is sent to SCR-01 and nothing is requested (FLOW-07 step 1). */
export function RequireAuth() {
  const { user } = useAuth();
  if (user === null) return <Navigate to={ROUTES.login} replace />;
  return <Outlet />;
}

/**
 * Screens for certain roles. Another role sees SCR-11 "forbidden" in place of the screen,
 * so the screen is never rendered and calls no operation (FLOW-07 step 2).
 */
export function RequireRole({ roles }: { roles: readonly Role[] }) {
  const { user } = useAuth();
  if (user === null) return <Navigate to={ROUTES.login} replace />;
  if (!roles.includes(user.role)) return <ForbiddenState />;
  return <Outlet />;
}

/** SCR-01 and SCR-02: a logged-in user who opens them is sent to SCR-03. */
export function PublicOnly() {
  const { user } = useAuth();
  if (user !== null) return <Navigate to={ROUTES.home} replace />;
  return <Outlet />;
}
