import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { ROUTES } from '../../routes';
import {
  jsonResponse,
  LEARNER,
  mockApi,
  problemResponse,
  renderWithProviders,
} from '../../test/helpers';
import { validateRegistration } from './RegisterPage';

const VALID = {
  username: 'selin.kaya',
  email: 'selin.kaya@example.com',
  password: 'a long training phrase',
};

type RegisterHandler = (init: RequestInit | undefined) => Response;

function openRegister(register?: RegisterHandler) {
  const fetchMock = mockApi(LEARNER, register ? { 'POST /auth/register': register } : {});
  renderWithProviders(<App />, { route: ROUTES.register });
  return fetchMock;
}

function field(name: 'Username' | 'Email address' | 'Password'): HTMLInputElement {
  return screen.getByLabelText(name);
}

function fillForm(values: Partial<typeof VALID> = {}) {
  const { username, email, password } = { ...VALID, ...values };
  fireEvent.change(field('Username'), { target: { value: username } });
  fireEvent.change(field('Email address'), { target: { value: email } });
  fireEvent.change(field('Password'), { target: { value: password } });
}

function submit() {
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

describe('RegisterPage (SCR-02)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('form', () => {
    it('shows three labelled fields with hints and no "repeat password" field', () => {
      openRegister();

      expect(field('Username')).toHaveAttribute('autocomplete', 'username');
      expect(field('Username')).toHaveAccessibleDescription(
        '3–32 characters: letters, digits, dot, dash or underscore.',
      );
      expect(field('Email address')).toHaveAttribute('type', 'email');
      expect(field('Password')).toHaveAttribute('type', 'password');
      expect(field('Password')).toHaveAttribute('autocomplete', 'new-password');
      expect(field('Password')).toHaveAccessibleDescription(
        '12–128 characters. A long phrase works well.',
      );
      expect(document.querySelectorAll('input')).toHaveLength(3);
      expect(screen.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', ROUTES.login);
    });
  });

  describe('validation in the browser', () => {
    it('shows a message under every empty field, focuses the first and sends nothing', () => {
      const fetchMock = openRegister();

      submit();

      expect(screen.getByText('Enter a username.')).toBeInTheDocument();
      expect(screen.getByText('Enter your email address.')).toBeInTheDocument();
      expect(screen.getByText('Enter a password.')).toBeInTheDocument();
      expect(field('Username')).toHaveFocus();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('says how to fix a short password and ties the message to the field before the hint', () => {
      const fetchMock = openRegister();
      fillForm({ password: 'shortpass' });

      submit();

      const password = field('Password');
      expect(password).toHaveAttribute('aria-invalid', 'true');
      expect(password).toHaveAttribute('aria-describedby', 'password-error password-hint');
      expect(document.getElementById('password-error')).toHaveTextContent(
        'Use at least 12 characters. You entered 9.',
      );
      expect(password).toHaveFocus();
      expect(field('Username')).not.toHaveAttribute('aria-invalid');
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('rejects a username with other characters and an address that is not an email', () => {
      const fetchMock = openRegister();
      fillForm({ username: 'selin kaya', email: 'selin.kaya' });

      submit();

      expect(
        screen.getByText('Use only letters, digits, dot, dash or underscore.'),
      ).toBeInTheDocument();
      expect(screen.getByText('Enter an email address like name@example.com.')).toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it('removes the messages once the values are valid', async () => {
      openRegister(() => jsonResponse(LEARNER, 201));
      submit();
      expect(screen.getByText('Enter a username.')).toBeInTheDocument();

      fillForm();
      submit();

      await screen.findByRole('heading', { level: 1, name: 'Log in' });
      expect(screen.queryByText('Enter a username.')).not.toBeInTheDocument();
    });

    it.each([
      [{ username: 'ab' }, 'username', 'Use 3 to 32 characters. You entered 2.'],
      [{ username: 'a'.repeat(33) }, 'username', 'Use 3 to 32 characters. You entered 33.'],
      [{ email: `${'a'.repeat(250)}@example.com` }, 'email', 'Use at most 254 characters.'],
      [{ password: 'p'.repeat(129) }, 'password', 'Use at most 128 characters. You entered 129.'],
    ] as const)('mirrors the limits of the contract: %o', (change, name, message) => {
      expect(validateRegistration({ ...VALID, ...change })).toEqual({ [name]: message });
    });

    it.each([
      'selin@example.com',
      'selin.kaya+training@mail.example.org',
      's@e.test',
      'selin@intranet.example.co.test',
    ])('accepts the address %s', (email) => {
      expect(validateRegistration({ ...VALID, email })).toEqual({});
    });

    it.each([
      'selin',
      'selin@example',
      'selin@.com',
      'selin@example.',
      'selin@example.com.',
      '@example.com',
      'selin@@example.com',
      'selin kaya@example.com',
      'selin@exa mple.com',
    ])('rejects the address %s', (email) => {
      expect(validateRegistration({ ...VALID, email })).toEqual({
        email: 'Enter an email address like name@example.com.',
      });
    });

    it('checks a long address with many dots and no valid end quickly (linear pattern)', () => {
      // 250 characters, inside the length limit, and built to make a backtracking pattern slow.
      const email = `a@${'.'.repeat(247)}@`;
      const started = performance.now();

      expect(validateRegistration({ ...VALID, email })).toHaveProperty('email');
      expect(performance.now() - started).toBeLessThan(50);
    });

    it('accepts the limits themselves', () => {
      expect(validateRegistration({ ...VALID, username: 'a_b' })).toEqual({});
      expect(validateRegistration({ ...VALID, username: 'a'.repeat(32) })).toEqual({});
      expect(validateRegistration({ ...VALID, password: 'p'.repeat(12) })).toEqual({});
      expect(validateRegistration({ ...VALID, password: 'p'.repeat(128) })).toEqual({});
    });
  });

  describe('answers of registerUser', () => {
    it('201: sends the three fields, opens the login screen and confirms with a toast', async () => {
      const fetchMock = openRegister(() => jsonResponse(LEARNER, 201));
      fillForm({ username: '  selin.kaya ' });

      submit();

      expect(await screen.findByRole('heading', { level: 1, name: 'Log in' })).toBeInTheDocument();
      expect(screen.getByText('Account created. Log in to start.')).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(String(url)).toBe('/api/v1/auth/register');
      expect(JSON.parse(String(init?.body))).toEqual(VALID);
    });

    it('400: shows the message of each entry of errors[] under its field', async () => {
      openRegister(() =>
        problemResponse(400, 'Bad Request', {
          errors: [
            { field: 'email', message: 'must be an email address' },
            { field: 'password', message: 'must be at least 12 characters' },
          ],
        }),
      );
      fillForm();

      submit();

      expect(await screen.findByText('must be an email address')).toBeInTheDocument();
      expect(field('Email address')).toHaveAccessibleDescription('must be an email address');
      expect(field('Email address')).toHaveAttribute('aria-invalid', 'true');
      expect(field('Email address')).toHaveFocus();
      expect(field('Password')).toHaveAccessibleDescription(
        'must be at least 12 characters 12–128 characters. A long phrase works well.',
      );
      expect(field('Username')).not.toHaveAttribute('aria-invalid');
      expect(screen.getByRole('heading', { level: 1, name: 'Create account' })).toBeInTheDocument();
    });

    it('400 without a known field: shows one message above the form', async () => {
      openRegister(() => problemResponse(400, 'Bad Request', { detail: 'internal detail' }));
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent('Check the form and try again.');
      expect(screen.queryByText(/internal detail/)).not.toBeInTheDocument();
    });

    it('409: says the username or email is in use, keeps the form and clears the password', async () => {
      openRegister(() =>
        problemResponse(409, 'Conflict', { detail: 'Username or email is already in use' }),
      );
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'This username or email address is already in use.',
      );
      expect(field('Username')).toHaveValue(VALID.username);
      expect(field('Email address')).toHaveValue(VALID.email);
      expect(field('Password')).toHaveValue('');
      expect(screen.getByRole('heading', { level: 1, name: 'Create account' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled();
    });

    it('429: shows the seconds of Retry-After and disables the button until then', async () => {
      const fetchMock = openRegister(() =>
        problemResponse(429, 'Too Many Requests', {}, { 'Retry-After': '1' }),
      );
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Too many attempts. Try again in 1 second.',
      );
      const waitingButton = screen.getByRole('button', { name: 'Try again in 1 s' });
      expect(waitingButton).toBeDisabled();
      fireEvent.submit(waitingButton.closest('form') as HTMLFormElement);
      expect(fetchMock).toHaveBeenCalledTimes(1);

      await waitFor(
        () => expect(screen.getByRole('button', { name: 'Create account' })).toBeEnabled(),
        { timeout: 3000 },
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });

    it('no answer: asks to check the connection and keeps the form', async () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new TypeError('Failed to fetch');
        }),
      );
      renderWithProviders(<App />, { route: ROUTES.register });
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'We could not reach the server. Check your connection and try again.',
      );
      expect(field('Password')).toHaveValue(VALID.password);
    });

    it('500: shows a general message and never the problem text', async () => {
      openRegister(() => problemResponse(500, 'Internal Server Error', { detail: 'db down' }));
      fillForm();

      submit();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong. Try again.',
      );
      expect(screen.queryByText(/db down/)).not.toBeInTheDocument();
    });
  });
});
