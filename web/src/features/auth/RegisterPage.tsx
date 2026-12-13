import type { Schemas } from '@phishguard/contract';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { isApiError } from '../../api/problem';
import { useApi } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Notice } from '../../components/Notice';
import { useToast } from '../../components/Toast';
import { AuthLayout } from '../../layout/AuthLayout';
import { ROUTES } from '../../routes';
import styles from './RegisterPage.module.css';

type RegisterRequest = Schemas['RegisterRequest'];
type FieldName = keyof RegisterRequest;
type FieldErrors = Partial<Record<FieldName, string>>;

/** Order of the fields on the screen; focus goes to the first invalid one. */
const FIELDS: readonly FieldName[] = ['username', 'email', 'password'];

/*
 * Limits of `RegisterRequest` in api/openapi.yaml. The browser check only saves a round
 * trip and gives a friendlier message; the server validates every request again.
 */
const USERNAME_MIN = 3;
const USERNAME_MAX = 32;
const USERNAME_PATTERN = /^[A-Za-z0-9_.-]+$/;
const EMAIL_MAX = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN = 12;
const PASSWORD_MAX = 128;

/** Wait used when a 429 answer carries no usable `Retry-After` header. */
const DEFAULT_RETRY_SECONDS = 60;

export const ACCOUNT_CREATED_MESSAGE = 'Account created. Log in to start.';

/** State handed to SCR-01 after a registration, so that it can pre-fill the username (FLOW-01 step 4). */
export interface RegisteredLocationState {
  registeredUsername: string;
}

/** Characters as the contract counts them (code points, not UTF-16 units). */
function lengthOf(value: string): number {
  return [...value].length;
}

/** Browser-side format check that mirrors the contract. Every message says how to fix the value. */
export function validateRegistration({ username, email, password }: RegisterRequest): FieldErrors {
  const errors: FieldErrors = {};

  const usernameLength = lengthOf(username);
  if (usernameLength === 0) {
    errors.username = 'Enter a username.';
  } else if (usernameLength < USERNAME_MIN || usernameLength > USERNAME_MAX) {
    errors.username = `Use ${USERNAME_MIN} to ${USERNAME_MAX} characters. You entered ${usernameLength}.`;
  } else if (!USERNAME_PATTERN.test(username)) {
    errors.username = 'Use only letters, digits, dot, dash or underscore.';
  }

  if (email === '') {
    errors.email = 'Enter your email address.';
  } else if (lengthOf(email) > EMAIL_MAX) {
    errors.email = `Use at most ${EMAIL_MAX} characters.`;
  } else if (!EMAIL_PATTERN.test(email)) {
    errors.email = 'Enter an email address like name@example.com.';
  }

  const passwordLength = lengthOf(password);
  if (passwordLength === 0) {
    errors.password = 'Enter a password.';
  } else if (passwordLength < PASSWORD_MIN) {
    errors.password = `Use at least ${PASSWORD_MIN} characters. You entered ${passwordLength}.`;
  } else if (passwordLength > PASSWORD_MAX) {
    errors.password = `Use at most ${PASSWORD_MAX} characters. You entered ${passwordLength}.`;
  }

  return errors;
}

function isFieldName(value: string): value is FieldName {
  return (FIELDS as readonly string[]).includes(value);
}

/** SCR-02 Register: creates a learner account with `registerUser` (FLOW-01 steps 2–4). */
export function RegisterPage() {
  const api = useApi();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** Seconds of the last `Retry-After`, and how many of them are left. */
  const [retryAfter, setRetryAfter] = useState(0);
  const [waitSeconds, setWaitSeconds] = useState(0);

  const inputs = {
    username: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  };

  useEffect(() => {
    if (waitSeconds <= 0) return undefined;
    const timer = setTimeout(() => setWaitSeconds((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [waitSeconds]);

  function showFieldErrors(errors: FieldErrors) {
    setFieldErrors(errors);
    const firstInvalid = FIELDS.find((field) => errors[field] !== undefined);
    if (firstInvalid) inputs[firstInvalid].current?.focus();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || waitSeconds > 0) return;

    // Spaces around a username or an email address are typing slips; a password is sent as typed.
    const request: RegisterRequest = { username: username.trim(), email: email.trim(), password };
    setFormError(null);

    const errors = validateRegistration(request);
    if (Object.keys(errors).length > 0) {
      showFieldErrors(errors);
      return;
    }
    setFieldErrors({});
    setSubmitting(true);

    try {
      await api.request('registerUser', { body: request });
    } catch (error) {
      setSubmitting(false);
      handleFailure(error);
      return;
    }

    // The user is not logged in automatically: SCR-01 opens with the confirmation.
    showToast(ACCOUNT_CREATED_MESSAGE);
    const state: RegisteredLocationState = { registeredUsername: request.username };
    navigate(ROUTES.login, { state });
  }

  function handleFailure(error: unknown) {
    if (!isApiError(error)) {
      setFormError('Something went wrong. Try again.');
      return;
    }

    if (error.status === 400) {
      // D-12: every entry of errors[] names its field; the message goes under that field.
      const errors: FieldErrors = {};
      for (const { field, message } of error.fieldErrors) {
        if (isFieldName(field) && errors[field] === undefined) errors[field] = message;
      }
      if (Object.keys(errors).length > 0) {
        showFieldErrors(errors);
      } else {
        setFormError('Check the form and try again.');
      }
    } else if (error.status === 409) {
      // The form stays filled, except the password (UC-01 4b).
      setPassword('');
      setFormError('This username or email address is already in use.');
    } else if (error.status === 429) {
      const seconds = Math.max(1, error.retryAfterSeconds ?? DEFAULT_RETRY_SECONDS);
      setRetryAfter(seconds);
      setWaitSeconds(seconds);
    } else if (error.isNetworkError) {
      setFormError('We could not reach the server. Check your connection and try again.');
    } else {
      setFormError('Something went wrong. Try again.');
    }
  }

  const waiting = waitSeconds > 0;
  let submitLabel = 'Create account';
  if (submitting) submitLabel = 'Creating account…';
  else if (waiting) submitLabel = `Try again in ${waitSeconds} s`;

  return (
    <AuthLayout title="Create account">
      {waiting ? (
        <Notice variant="warning">
          Too many attempts. Try again in {retryAfter} {retryAfter === 1 ? 'second' : 'seconds'}.
        </Notice>
      ) : null}
      {formError !== null ? <Notice variant="error">{formError}</Notice> : null}

      <form
        className={styles.form}
        data-screen="SCR-02"
        noValidate
        onSubmit={(event) => void handleSubmit(event)}
      >
        <Input
          ref={inputs.username}
          id="username"
          name="username"
          label="Username"
          hint="3–32 characters: letters, digits, dot, dash or underscore."
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          value={username}
          error={fieldErrors.username}
          onChange={(event) => setUsername(event.target.value)}
        />
        <Input
          ref={inputs.email}
          id="email"
          name="email"
          type="email"
          label="Email address"
          autoComplete="email"
          required
          value={email}
          error={fieldErrors.email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <Input
          ref={inputs.password}
          id="password"
          name="password"
          type="password"
          label="Password"
          hint="12–128 characters. A long phrase works well."
          autoComplete="new-password"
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
        Already have an account? <Link to={ROUTES.login}>Log in</Link>
      </p>
    </AuthLayout>
  );
}
