import { Link } from 'react-router-dom';
import { AuthLayout } from '../layout/AuthLayout';
import { ROUTES } from '../routes';

/** SCR-02 Register. The shell provides the frame; the form is built in T-03. */
export function RegisterPage() {
  return (
    <AuthLayout title="Create account">
      <p data-screen="SCR-02">The registration form is not available yet.</p>
      <p>
        Already have an account? <Link to={ROUTES.login}>Log in</Link>
      </p>
    </AuthLayout>
  );
}
