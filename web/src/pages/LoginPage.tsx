import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { Notice } from '../components/Notice';
import { AuthLayout } from '../layout/AuthLayout';
import { ROUTES } from '../routes';

/**
 * SCR-01 Login. The shell provides the frame and the "session expired" notice of
 * FLOW-07; the form itself is built in T-06 with `useAuth().login`.
 */
export function LoginPage() {
  const { sessionExpired } = useAuth();

  return (
    <AuthLayout title="Log in">
      {sessionExpired ? (
        <Notice variant="info">Your session has expired. Please log in again.</Notice>
      ) : null}
      <p data-screen="SCR-01">The login form is not available yet.</p>
      <p>
        New here? <Link to={ROUTES.register}>Create account</Link>
      </p>
    </AuthLayout>
  );
}
