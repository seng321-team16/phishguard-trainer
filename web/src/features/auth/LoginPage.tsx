import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Notice } from '../../components/Notice';
import { AuthLayout } from '../../layout/AuthLayout';
import { ROUTES } from '../../routes';
import styles from './LoginPage.module.css';
import { useLogin, type LoginFailureKind } from './useLogin';

type FieldName = 'username' | 'password';
type FieldErrors = Partial<Record<FieldName, string>>;

/**
 * Texts of the error notice. The 401 text is the same for an unknown user and a wrong
 * password, so the screen does not reveal which accounts exist (FR-07). The text of the
 * problem body is never shown (FR-19).
 */
const FAILURE_MESSAGES: Record<Exclude<LoginFailureKind, 'rateLimited'>, string> = {
  invalid: 'Enter your username and password.',
  credentials: 'Username or password is wrong.',
  network: 'We could not reach the server. Check your connection and try again.',
  unexpected: 'Something went wrong. Try again.',
};

/** Username handed over by SCR-02 after a registration (FLOW-01 step 4); empty otherwise. */
function registeredUsername(state: unknown): string {
  if (typeof state !== 'object' || state === null || !('registeredUsername' in state)) return '';
  return typeof state.registeredUsername === 'string' ? state.registeredUsername : '';
}

/**
 * SCR-01 Login: `login`, then `getCurrentUser` (FLOW-02 steps 1–4). On success the session
 * holds the token in memory and the route guard opens SCR-03; logging out is the *Log out*
 * button of the page header, which discards the token (D-01).
 */
export function LoginPage() {
  const { sessionExpired } = useAuth();
  const location = useLocation();
  const { submitting, failure, waitSeconds, submit } = useLogin();

  const [username, setUsername] = useState(() => registeredUsername(location.state));
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const noticeRef = useRef<HTMLDivElement>(null);

  // Every failed attempt moves focus to its notice, also when the text is the same as before.
  useEffect(() => {
    if (failure !== null) noticeRef.current?.focus();
  }, [failure]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || waitSeconds > 0) return;

    // Spaces around a username are typing slips; the password is sent as typed.
    const credentials = { username: username.trim(), password };

    const errors: FieldErrors = {};
    if (credentials.username === '') errors.username = 'Enter your username.';
    if (credentials.password === '') errors.password = 'Enter your password.';
    setFieldErrors(errors);
    if (errors.username !== undefined) {
      usernameRef.current?.focus();
      return;
    }
    if (errors.password !== undefined) {
      passwordRef.current?.focus();
      return;
    }

    const result = await submit(credentials);
    // The password never stays in the form after wrong credentials (FLOW-02 step 2).
    if (result?.kind === 'credentials') setPassword('');
  }

  const waiting = waitSeconds > 0;
  const retryAfter = failure?.kind === 'rateLimited' ? (failure.retryAfterSeconds ?? 0) : 0;
  const failureMessage =
    failure !== null && failure.kind !== 'rateLimited' ? FAILURE_MESSAGES[failure.kind] : null;

  let submitLabel = 'Log in';
  if (submitting) submitLabel = 'Logging in…';
  else if (waiting) submitLabel = `Try again in ${waitSeconds} s`;

  return (
    <AuthLayout title="Log in">
      {sessionExpired && failure === null ? (
        <Notice variant="info">Your session has expired. Please log in again.</Notice>
      ) : null}
      {waiting || failureMessage !== null ? (
        <div ref={noticeRef} tabIndex={-1} className={styles.notice}>
          {waiting ? (
            <Notice variant="warning">
              Too many failed attempts. Try again in {retryAfter}{' '}
              {retryAfter === 1 ? 'second' : 'seconds'}.
            </Notice>
          ) : (
            <Notice variant="error">{failureMessage}</Notice>
          )}
        </div>
      ) : null}

      <form
        className={styles.form}
        data-screen="SCR-01"
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
      >
        <Input
          ref={usernameRef}
          id="username"
          name="username"
          label="Username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          error={fieldErrors.username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <Input
          ref={passwordRef}
          id="password"
          name="password"
          type="password"
          label="Password"
          autoComplete="current-password"
          required
          value={password}
          error={fieldErrors.password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Button type="submit" variant="primary" block disabled={submitting || waiting}>
          {submitLabel}
        </Button>
      </form>

      <p className={styles.foot}>
        New here? <Link to={ROUTES.register}>Create account</Link>
      </p>
    </AuthLayout>
  );
}
