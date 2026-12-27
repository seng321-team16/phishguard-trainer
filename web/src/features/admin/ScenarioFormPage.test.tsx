import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { adminScenarioEditPath, ROUTES } from '../../routes';
import {
  ADMIN,
  jsonResponse,
  LEARNER,
  mockApi,
  problemResponse,
  renderWithProviders,
  requestHeader,
  TEST_TOKEN,
} from '../../test/helpers';
import { INDICATORS } from '../training/indicators';
import {
  EMPTY_SCENARIO,
  errorsFromProblem,
  errorSummary,
  toPreviewScenario,
  toScenarioInput,
  validateScenario,
  valuesFromScenario,
  type ScenarioFormValues,
} from './scenarioForm';
import type { AdminScenario } from './scenarioList';

const LIBRARY = 'GET /admin/scenarios';
const CREATE = 'POST /admin/scenarios';

const STORED: AdminScenario = {
  id: '3f6c7a52-1b8e-4d0b-9a3e-2f9d7c1a5b10',
  subject: 'Unusual sign-in detected – confirm your account today',
  senderName: 'Northwind Bank Customer Service',
  senderAddress: 'support@northwind-bank.account-check.test',
  replyTo: 'northwind.verify@mailbox.test',
  body: 'We detected a sign-in from a device we do not recognise.\n\nConfirm your identity within 24 hours.',
  displayedLinks: [
    {
      label: 'Confirm my identity at northwindbank.example.com',
      target: 'http://northwind-bank.account-check.test/login?session=confirm',
    },
  ],
  isPhishing: true,
  indicators: ['sender_domain_mismatch', 'urgent_language', 'suspicious_link'],
  difficulty: 'medium',
  explanation: 'The sender domain is not the domain of the bank and the link goes elsewhere.',
  createdAt: '2026-11-15T09:00:00.000Z',
  createdBy: ADMIN.id,
  updatedAt: '2026-11-15T09:00:00.000Z',
  updatedBy: ADMIN.id,
};

const GET_STORED = `GET /admin/scenarios/${STORED.id}`;
const UPDATE_STORED = `PUT /admin/scenarios/${STORED.id}`;

type Routes = Parameters<typeof mockApi>[1];

const emptyLibrary = () => jsonResponse({ items: [], total: 0 });

function openNew(routes: Routes = {}, user = ADMIN) {
  const fetchMock = mockApi(user, { [LIBRARY]: emptyLibrary, ...routes });
  const view = renderWithProviders(<App />, { route: ROUTES.adminScenarioNew, signedIn: true });
  return { fetchMock, ...view };
}

function openEdit(routes: Routes = {}) {
  const fetchMock = mockApi(ADMIN, {
    [LIBRARY]: emptyLibrary,
    [GET_STORED]: () => jsonResponse(STORED),
    ...routes,
  });
  const view = renderWithProviders(<App />, {
    route: adminScenarioEditPath(STORED.id),
    signedIn: true,
  });
  return { fetchMock, ...view };
}

/** Calls of the fake API with this method below `/admin/scenarios`, as [path, JSON body]. */
function scenarioCalls(fetchMock: ReturnType<typeof mockApi>, method: string) {
  return fetchMock.mock.calls
    .filter(([input, init]) => {
      const { pathname } = new URL(String(input), 'http://localhost');
      return (init?.method ?? 'GET') === method && pathname.includes('/admin/scenarios');
    })
    .map(([input, init]) => ({
      path: new URL(String(input), 'http://localhost').pathname.replace(/^\/api\/v1/, ''),
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined,
    }));
}

function type(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}

function save() {
  fireEvent.click(screen.getByRole('button', { name: 'Save scenario' }));
}

/** Fills the required fields of the empty form with a legitimate message. */
function fillRequired() {
  type('Subject', 'Library books due next week');
  type('Sender name', 'Lakeside City Library');
  type('Sender address', 'notices@lakesidelibrary.example.org');
  type('Body', 'Two of your books are due on Friday.');
  fireEvent.click(screen.getByRole('radio', { name: 'Legitimate' }));
  type('Explanation', 'The sender and the content match the library.');
}

async function formIsOpen(title: 'New scenario' | 'Edit scenario') {
  await screen.findByRole('heading', { level: 1, name: title });
  return screen.findByRole('button', { name: 'Save scenario' });
}

describe('ScenarioFormPage (SCR-09)', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe('new scenario', () => {
    it('opens the empty form with every field of ScenarioInput and calls nothing', async () => {
      const { fetchMock, container } = openNew();
      await formIsOpen('New scenario');

      expect(container.querySelector('[data-screen="SCR-09"]')).not.toBeNull();
      await waitFor(() => expect(document.title).toBe('New scenario – PhishGuard Trainer'));
      for (const part of ['Message', /^Links/, 'Answer key']) {
        expect(screen.getByRole('group', { name: part })).toBeInTheDocument();
      }

      expect(screen.getByLabelText('Subject')).toHaveValue('');
      expect(screen.getByLabelText('Sender name')).toHaveValue('');
      expect(screen.getByLabelText('Sender address')).toHaveValue('');
      expect(screen.getByLabelText('Sender address')).toHaveAccessibleDescription(
        'Use only example.com, example.org or .test domains.',
      );
      expect(screen.getByLabelText(/^Reply-to address/)).toHaveValue('');
      expect(screen.getByLabelText('Body')).toHaveValue('');
      expect(screen.getByLabelText('Explanation')).toHaveValue('');
      expect(screen.getByLabelText('Difficulty')).toHaveValue('easy');
      expect(
        within(screen.getByLabelText('Difficulty'))
          .getAllByRole('option')
          .map((option) => option.textContent),
      ).toEqual(['Easy', 'Medium', 'Hard']);

      // Verdict not chosen, no indicator ticked, no link.
      expect(screen.getByRole('radio', { name: 'Phishing' })).not.toBeChecked();
      expect(screen.getByRole('radio', { name: 'Legitimate' })).not.toBeChecked();
      const indicators = screen.getAllByRole('checkbox');
      expect(indicators.map((box) => box.getAttribute('value'))).toEqual(
        INDICATORS.map((indicator) => indicator.code),
      );
      for (const box of indicators) expect(box).not.toBeChecked();
      expect(screen.getByText('(0 of 5 used)')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();

      expect(scenarioCalls(fetchMock, 'GET')).toHaveLength(0);
    });

    it('names every indicator with its description from the vocabulary', async () => {
      openNew();
      await formIsOpen('New scenario');

      for (const indicator of INDICATORS) {
        expect(
          screen.getByRole('checkbox', { name: `${indicator.name}${indicator.description}` }),
        ).toHaveAttribute('value', indicator.code);
      }
    });

    it('asks for the required fields and sends nothing', async () => {
      const { fetchMock } = openNew();
      await formIsOpen('New scenario');

      save();

      // The summary receives focus and links to every invalid field, in screen order.
      const summary = screen.getByRole('alert');
      expect(summary).toHaveFocus();
      expect(summary).toHaveTextContent('6 fields need your attention');
      expect(
        within(summary)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual([
        'Subject: Enter a subject.',
        'Sender name: Enter the sender name.',
        'Sender address: Enter the sender address.',
        'Body: Enter the message text.',
        'Correct verdict: Choose the correct verdict.',
        'Explanation: Enter an explanation. Learners read it after they answer.',
      ]);

      // Each message sits under its field and is tied to it.
      const subject = screen.getByLabelText('Subject');
      expect(subject).toHaveAttribute('aria-invalid', 'true');
      expect(subject).toHaveAccessibleDescription('Enter a subject.');
      expect(screen.getByLabelText('Sender name')).toHaveAccessibleDescription(
        'Enter the sender name.',
      );
      expect(screen.getByLabelText('Body')).toHaveAccessibleDescription(
        'Enter the message text. Plain text. Markup is shown to learners as text.',
      );
      expect(screen.getByLabelText('Explanation')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('radio', { name: 'Phishing' })).toHaveAccessibleDescription(
        'Choose the correct verdict.',
      );
      // Optional fields are not invalid.
      expect(screen.getByLabelText(/^Reply-to address/)).not.toHaveAttribute('aria-invalid');

      expect(scenarioCalls(fetchMock, 'POST')).toHaveLength(0);
      expect(screen.getByRole('heading', { level: 1, name: 'New scenario' })).toBeInTheDocument();
    });

    it('moves focus to the field of a summary link', async () => {
      openNew();
      await formIsOpen('New scenario');
      save();

      const summary = screen.getByRole('alert');
      fireEvent.click(within(summary).getByRole('link', { name: /^Explanation:/ }));
      expect(screen.getByLabelText('Explanation')).toHaveFocus();

      fireEvent.click(within(summary).getByRole('link', { name: /^Correct verdict:/ }));
      expect(screen.getByRole('radio', { name: 'Phishing' })).toHaveFocus();
    });

    it('treats a field of spaces as empty and a half-filled link as invalid', async () => {
      const { fetchMock } = openNew();
      await formIsOpen('New scenario');
      fillRequired();
      type('Subject', '   ');
      fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
      type('Link 1 – text', 'Renew my books');

      save();

      expect(
        within(screen.getByRole('alert'))
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual([
        'Subject: Enter a subject.',
        'Link 1 – real target: Enter the real target, or remove this link.',
      ]);
      expect(screen.getByLabelText('Link 1 – real target')).toHaveAttribute('aria-invalid', 'true');
      expect(scenarioCalls(fetchMock, 'POST')).toHaveLength(0);
    });

    it('creates the scenario and returns to the table with "Scenario saved."', async () => {
      const { fetchMock, container } = openNew({
        [CREATE]: () => jsonResponse({ ...STORED }, 201),
      });
      await formIsOpen('New scenario');

      type('Subject', '  Unusual sign-in detected  ');
      type('Sender name', 'Northwind Bank');
      type('Sender address', 'support@northwind-bank.account-check.test');
      type(/^Reply-to address/, 'northwind.verify@mailbox.test');
      type('Body', 'Confirm your identity within 24 hours.');
      fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
      type('Link 1 – text', 'Confirm my identity');
      type('Link 1 – real target', 'http://northwind-bank.account-check.test/login');
      fireEvent.click(screen.getByRole('radio', { name: 'Phishing' }));
      // Ticked out of order: the request lists them in contract order.
      fireEvent.click(screen.getByRole('checkbox', { name: /^Suspicious link/ }));
      fireEvent.click(screen.getByRole('checkbox', { name: /^Urgent or threatening language/ }));
      fireEvent.change(screen.getByLabelText('Difficulty'), { target: { value: 'hard' } });
      type('Explanation', 'The link goes to a look-alike domain.');

      save();

      expect(await screen.findByText('Scenario saved.')).toBeInTheDocument();
      expect(await screen.findByRole('heading', { level: 1, name: 'Scenarios' })).toBeVisible();
      expect(container.querySelector('[data-screen="SCR-08"]')).not.toBeNull();
      expect(container.querySelector('[data-screen="SCR-09"]')).toBeNull();

      const posts = scenarioCalls(fetchMock, 'POST');
      expect(posts).toHaveLength(1);
      expect(posts[0]).toEqual({
        path: '/admin/scenarios',
        body: {
          subject: 'Unusual sign-in detected',
          senderName: 'Northwind Bank',
          senderAddress: 'support@northwind-bank.account-check.test',
          replyTo: 'northwind.verify@mailbox.test',
          body: 'Confirm your identity within 24 hours.',
          displayedLinks: [
            {
              label: 'Confirm my identity',
              target: 'http://northwind-bank.account-check.test/login',
            },
          ],
          isPhishing: true,
          indicators: ['urgent_language', 'suspicious_link'],
          difficulty: 'hard',
          explanation: 'The link goes to a look-alike domain.',
        },
      });
      // The create call carries the token in the header.
      const callIndex = fetchMock.mock.calls.findIndex(
        ([input, init]) => init?.method === 'POST' && String(input).endsWith('/admin/scenarios'),
      );
      expect(callIndex).toBeGreaterThan(0);
      expect(requestHeader(fetchMock, callIndex, 'Authorization')).toBe(`Bearer ${TEST_TOKEN}`);

      // The table is read again after the save.
      expect(scenarioCalls(fetchMock, 'GET').map((call) => call.path)).toEqual([
        '/admin/scenarios',
      ]);
    });

    it('leaves an empty reply-to out of the request', async () => {
      const { fetchMock } = openNew({ [CREATE]: () => jsonResponse({ ...STORED }, 201) });
      await formIsOpen('New scenario');
      fillRequired();
      type(/^Reply-to address/, '   ');

      save();

      await screen.findByText('Scenario saved.');
      const body = scenarioCalls(fetchMock, 'POST')[0]?.body;
      expect(body).not.toHaveProperty('replyTo');
      expect(body).toMatchObject({ isPhishing: false, indicators: [], displayedLinks: [] });
    });

    it('puts each message of errors[] under its field and keeps the values', async () => {
      const { fetchMock } = openNew({
        [CREATE]: () =>
          problemResponse(400, 'Bad Request', {
            detail: 'The request is not valid',
            errors: [
              { field: 'explanation', message: 'must NOT have more than 2000 characters' },
              { field: 'senderAddress', message: 'must NOT have fewer than 3 characters' },
              // A second message for the same field: the first one is shown.
              { field: 'senderAddress', message: 'must be a string' },
              {
                field: 'displayedLinks.0.target',
                message: 'must NOT have more than 500 characters',
              },
              { field: 'indicators.1', message: 'must be equal to one of the allowed values' },
              { field: 'difficulty', message: 'must be equal to one of the allowed values' },
            ],
          }),
      });
      await formIsOpen('New scenario');
      fillRequired();
      fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
      type('Link 1 – text', 'Renew my books');
      type('Link 1 – real target', 'https://lakesidelibrary.example.org/renew');

      save();

      const summary = await screen.findByRole('alert');
      expect(summary).toHaveFocus();
      expect(summary).toHaveTextContent('5 fields need your attention');
      expect(
        within(summary)
          .getAllByRole('link')
          .map((link) => link.textContent),
      ).toEqual([
        'Sender address: must NOT have fewer than 3 characters',
        'Link 1 – real target: must NOT have more than 500 characters',
        'Indicators: must be equal to one of the allowed values',
        'Difficulty: must be equal to one of the allowed values',
        'Explanation: must NOT have more than 2000 characters',
      ]);

      const explanation = screen.getByLabelText('Explanation');
      expect(explanation).toHaveAttribute('aria-invalid', 'true');
      expect(explanation).toHaveAccessibleDescription(
        'must NOT have more than 2000 characters Say in plain words why the message is phishing or legitimate.',
      );
      expect(screen.getByLabelText('Sender address')).toHaveAccessibleDescription(
        'must NOT have fewer than 3 characters Use only example.com, example.org or .test domains.',
      );
      expect(screen.getByLabelText('Link 1 – real target')).toHaveAccessibleDescription(
        'must NOT have more than 500 characters',
      );
      expect(screen.getByLabelText('Difficulty')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('group', { name: /^Indicators/ })).toHaveAccessibleDescription(
        'must be equal to one of the allowed values',
      );
      // Fields the answer does not name stay valid.
      expect(screen.getByLabelText('Subject')).not.toHaveAttribute('aria-invalid');
      // The status and the title of the problem are never printed (FR-19).
      expect(screen.queryByText(/Bad Request|The request is not valid/)).not.toBeInTheDocument();

      // Nothing was stored and nothing was lost: still the form, with what was typed.
      expect(screen.getByRole('heading', { level: 1, name: 'New scenario' })).toBeInTheDocument();
      expect(screen.getByLabelText('Subject')).toHaveValue('Library books due next week');
      expect(screen.getByLabelText('Link 1 – text')).toHaveValue('Renew my books');
      expect(screen.getByRole('radio', { name: 'Legitimate' })).toBeChecked();
      expect(screen.queryByText('Scenario saved.')).not.toBeInTheDocument();

      // A corrected form can be saved again; the old messages are gone.
      expect(screen.getByRole('button', { name: 'Save scenario' })).toBeEnabled();
      expect(scenarioCalls(fetchMock, 'POST')).toHaveLength(1);
    });

    it('shows an entry named `body` on the Body field', async () => {
      openNew({
        [CREATE]: () =>
          problemResponse(400, 'Bad Request', {
            errors: [{ field: 'body', message: 'must be object' }],
          }),
      });
      await formIsOpen('New scenario');
      fillRequired();

      save();

      // The API also uses `body` for a problem with the request as a whole; on this form
      // the name is the message text, so the entry is shown there and not dropped.
      expect(await screen.findByRole('link', { name: 'Body: must be object' })).toBeInTheDocument();
    });

    it('shows a general message for a 400 answer without errors[]', async () => {
      openNew({ [CREATE]: () => problemResponse(400, 'Bad Request') });
      await formIsOpen('New scenario');
      fillRequired();

      save();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'The scenario was not saved. Check the form and try again.',
      );
      expect(screen.getByLabelText('Subject')).toHaveValue('Library books due next week');
    });

    it('shows the general message too when an entry names an unknown field', async () => {
      openNew({
        [CREATE]: () =>
          problemResponse(400, 'Bad Request', {
            errors: [
              { field: 'subject', message: 'must NOT have more than 200 characters' },
              { field: 'createdBy', message: 'must NOT have additional properties' },
            ],
          }),
      });
      await formIsOpen('New scenario');
      fillRequired();

      save();

      await screen.findByRole('link', {
        name: 'Subject: must NOT have more than 200 characters',
      });
      expect(
        screen.getByText('The scenario was not saved. Check the form and try again.'),
      ).toBeInTheDocument();
    });

    it('keeps the form after a server failure and does not print the problem', async () => {
      openNew({ [CREATE]: () => problemResponse(500, 'Internal Server Error') });
      await formIsOpen('New scenario');
      fillRequired();

      save();

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Something went wrong. Try again.',
      );
      expect(screen.queryByText(/Internal Server Error/)).not.toBeInTheDocument();
      expect(screen.getByLabelText('Explanation')).toHaveValue(
        'The sender and the content match the library.',
      );
      expect(screen.getByRole('button', { name: 'Save scenario' })).toBeEnabled();
    });

    it('returns to the table from Cancel without sending anything', async () => {
      const { fetchMock, container } = openNew();
      await formIsOpen('New scenario');
      fillRequired();

      fireEvent.click(screen.getByRole('link', { name: 'Cancel' }));

      expect(await screen.findByRole('heading', { level: 1, name: 'Scenarios' })).toBeVisible();
      expect(container.querySelector('[data-screen="SCR-09"]')).toBeNull();
      expect(scenarioCalls(fetchMock, 'POST')).toHaveLength(0);
      expect(screen.queryByText('Scenario saved.')).not.toBeInTheDocument();
    });

    it('does not show the form to a learner and calls no admin operation', async () => {
      const { fetchMock, container } = openNew({}, LEARNER);

      expect(
        await screen.findByRole('heading', {
          level: 1,
          name: 'You are not allowed to open this page',
        }),
      ).toBeInTheDocument();
      expect(container.querySelector('[data-screen="SCR-09"]')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Save scenario' })).not.toBeInTheDocument();
      expect(scenarioCalls(fetchMock, 'GET')).toHaveLength(0);
    });
  });

  describe('links', () => {
    it('adds up to five links, then disables Add link, and renumbers after a removal', async () => {
      openNew();
      await formIsOpen('New scenario');
      const add = screen.getByRole('button', { name: 'Add link' });

      for (let number = 1; number <= 5; number += 1) {
        fireEvent.click(add);
        type(`Link ${number} – text`, `Text ${number}`);
      }

      expect(screen.getByText('(5 of 5 used)')).toBeInTheDocument();
      expect(add).toBeDisabled();
      expect(screen.getAllByRole('button', { name: /^Remove link \d$/ })).toHaveLength(5);

      fireEvent.click(screen.getByRole('button', { name: 'Remove link 2' }));

      expect(screen.getByText('(4 of 5 used)')).toBeInTheDocument();
      expect(add).toBeEnabled();
      expect(screen.getByLabelText('Link 1 – text')).toHaveValue('Text 1');
      expect(screen.getByLabelText('Link 2 – text')).toHaveValue('Text 3');
      expect(screen.getByLabelText('Link 4 – text')).toHaveValue('Text 5');
      expect(screen.queryByLabelText('Link 5 – text')).not.toBeInTheDocument();
    });
  });

  describe('preview', () => {
    it('shows the message as a learner sees it while the admin types', async () => {
      openNew();
      await formIsOpen('New scenario');
      const preview = screen.getByRole('region', { name: 'Preview' });
      expect(within(preview).getByRole('heading', { level: 3 })).toHaveTextContent(
        '(No subject yet)',
      );

      type('Subject', 'Library books due next week');
      type('Sender name', 'Lakeside City Library');
      type('Sender address', 'notices@lakesidelibrary.example.org');
      type(/^Reply-to address/, 'desk@lakesidelibrary.example.org');
      type('Body', 'Two of your books are due on Friday.');
      fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
      type('Link 1 – text', 'Renew my books');
      type('Link 1 – real target', 'https://lakesidelibrary.example.org/renew');

      expect(
        within(preview).getByRole('heading', { level: 3, name: 'Library books due next week' }),
      ).toBeInTheDocument();
      expect(within(preview).getByText('Lakeside City Library')).toBeInTheDocument();
      expect(
        within(preview).getByText('<notices@lakesidelibrary.example.org>'),
      ).toBeInTheDocument();
      expect(within(preview).getByText('desk@lakesidelibrary.example.org')).toBeInTheDocument();
      expect(within(preview).getByText('Two of your books are due on Friday.')).toBeInTheDocument();
      expect(within(preview).getByText('Renew my books')).toBeInTheDocument();
      expect(
        within(preview).getByText('https://lakesidelibrary.example.org/renew'),
      ).toBeInTheDocument();
      // A link is text: the preview holds no anchor (FR-45).
      expect(within(preview).queryByRole('link')).not.toBeInTheDocument();
      // The screen keeps one h1.
      expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    });

    it('never shows the answer key and shows markup as text', async () => {
      openNew();
      await formIsOpen('New scenario');
      const preview = screen.getByRole('region', { name: 'Preview' });

      type('Body', '<img src=x onerror=alert(1)> Open the invoice');
      fireEvent.click(screen.getByRole('radio', { name: 'Phishing' }));
      fireEvent.click(screen.getByRole('checkbox', { name: /^Suspicious link/ }));
      type('Explanation', 'The attachment was not expected.');

      expect(
        within(preview).getByText('<img src=x onerror=alert(1)> Open the invoice'),
      ).toBeInTheDocument();
      expect(preview.querySelector('img')).toBeNull();
      expect(within(preview).queryByText(/Phishing|Suspicious link/)).not.toBeInTheDocument();
      expect(
        within(preview).queryByText('The attachment was not expected.'),
      ).not.toBeInTheDocument();
    });

    it('reminds the author that a legitimate message has no red flags', async () => {
      openNew();
      await formIsOpen('New scenario');
      const hint = 'A legitimate message normally has no red flags.';
      expect(screen.queryByText(hint)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole('radio', { name: 'Legitimate' }));
      expect(screen.getByText(hint)).toBeInTheDocument();
      // The list stays available.
      expect(screen.getAllByRole('checkbox')).toHaveLength(INDICATORS.length);

      fireEvent.click(screen.getByRole('radio', { name: 'Phishing' }));
      expect(screen.queryByText(hint)).not.toBeInTheDocument();
    });
  });

  describe('edit scenario', () => {
    it('opens the form filled with the stored scenario', async () => {
      const { fetchMock } = openEdit();
      await formIsOpen('Edit scenario');

      await waitFor(() => expect(document.title).toBe('Edit scenario – PhishGuard Trainer'));
      expect(screen.getByLabelText('Subject')).toHaveValue(STORED.subject);
      expect(screen.getByLabelText('Sender name')).toHaveValue(STORED.senderName);
      expect(screen.getByLabelText('Sender address')).toHaveValue(STORED.senderAddress);
      expect(screen.getByLabelText(/^Reply-to address/)).toHaveValue(STORED.replyTo);
      expect(screen.getByLabelText('Body')).toHaveValue(STORED.body);
      expect(screen.getByLabelText('Link 1 – text')).toHaveValue(STORED.displayedLinks?.[0]?.label);
      expect(screen.getByLabelText('Link 1 – real target')).toHaveValue(
        STORED.displayedLinks?.[0]?.target,
      );
      expect(screen.getByText('(1 of 5 used)')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: 'Phishing' })).toBeChecked();
      expect(
        screen
          .getAllByRole('checkbox')
          .filter((box) => (box as HTMLInputElement).checked)
          .map((box) => box.getAttribute('value')),
      ).toEqual(STORED.indicators);
      expect(screen.getByLabelText('Difficulty')).toHaveValue('medium');
      expect(screen.getByLabelText('Explanation')).toHaveValue(STORED.explanation);
      expect(screen.getByText(`${[...STORED.subject].length} / 200`)).toBeInTheDocument();

      expect(scenarioCalls(fetchMock, 'GET').map((call) => call.path)).toEqual([
        `/admin/scenarios/${STORED.id}`,
      ]);
    });

    it('replaces the scenario and returns to the table with "Scenario saved."', async () => {
      const { fetchMock, container } = openEdit({
        [UPDATE_STORED]: () => jsonResponse({ ...STORED }),
      });
      await formIsOpen('Edit scenario');

      type('Subject', 'Confirm your account today');
      type(/^Reply-to address/, '');
      fireEvent.click(screen.getByRole('button', { name: 'Remove link 1' }));
      fireEvent.click(screen.getByRole('checkbox', { name: /^Suspicious link/ }));
      save();

      expect(await screen.findByText('Scenario saved.')).toBeInTheDocument();
      expect(await screen.findByRole('heading', { level: 1, name: 'Scenarios' })).toBeVisible();
      expect(container.querySelector('[data-screen="SCR-08"]')).not.toBeNull();

      const puts = scenarioCalls(fetchMock, 'PUT');
      expect(puts).toHaveLength(1);
      // The whole scenario is sent; what was removed is sent as removed.
      expect(puts[0]).toEqual({
        path: `/admin/scenarios/${STORED.id}`,
        body: {
          subject: 'Confirm your account today',
          senderName: STORED.senderName,
          senderAddress: STORED.senderAddress,
          body: STORED.body,
          displayedLinks: [],
          isPhishing: true,
          indicators: ['sender_domain_mismatch', 'urgent_language'],
          difficulty: 'medium',
          explanation: STORED.explanation,
        },
      });
      expect(scenarioCalls(fetchMock, 'POST')).toHaveLength(0);
    });

    it('maps errors[] of the update to the fields as well', async () => {
      openEdit({
        [UPDATE_STORED]: () =>
          problemResponse(400, 'Bad Request', {
            errors: [{ field: 'displayedLinks.0.label', message: 'must be string' }],
          }),
      });
      await formIsOpen('Edit scenario');

      save();

      const summary = await screen.findByRole('alert');
      expect(within(summary).getByRole('link')).toHaveTextContent('Link 1 – text: must be string');
      expect(screen.getByLabelText('Link 1 – text')).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('heading', { level: 1, name: 'Edit scenario' })).toBeInTheDocument();
    });

    it('opens the table with a notice when the scenario no longer exists', async () => {
      const { container } = openEdit({ [GET_STORED]: () => problemResponse(404, 'Not Found') });

      expect(await screen.findByText('This scenario no longer exists.')).toBeInTheDocument();
      expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeInTheDocument();
      expect(container.querySelector('[data-screen="SCR-09"]')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Save scenario' })).not.toBeInTheDocument();
    });

    it('opens the table with the notice when the scenario was deleted before the save', async () => {
      const { container } = openEdit({
        [UPDATE_STORED]: () => problemResponse(404, 'Not Found'),
      });
      await formIsOpen('Edit scenario');

      save();

      expect(await screen.findByText('This scenario no longer exists.')).toBeInTheDocument();
      expect(container.querySelector('[data-screen="SCR-08"]')).not.toBeNull();
      expect(screen.queryByText('Scenario saved.')).not.toBeInTheDocument();
    });

    it('offers Retry when the scenario cannot be read', async () => {
      let attempts = 0;
      openEdit({
        [GET_STORED]: () => {
          attempts += 1;
          return attempts === 1
            ? problemResponse(500, 'Internal Server Error')
            : jsonResponse(STORED);
        },
      });

      const alert = await screen.findByRole('alert');
      expect(alert).toHaveTextContent('Something went wrong');
      expect(screen.getByRole('heading', { level: 1, name: 'Edit scenario' })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Save scenario' })).not.toBeInTheDocument();

      fireEvent.click(within(alert).getByRole('button', { name: 'Retry' }));

      await formIsOpen('Edit scenario');
      expect(screen.getByLabelText('Subject')).toHaveValue(STORED.subject);
    });
  });
});

describe('scenarioForm', () => {
  const valid: ScenarioFormValues = valuesFromScenario(STORED);

  it('finds nothing wrong with a stored scenario', () => {
    expect(validateScenario(valid)).toEqual({});
  });

  it('requires subject, sender, body, verdict and explanation, and nothing else', () => {
    expect(Object.keys(validateScenario(EMPTY_SCENARIO))).toEqual([
      'subject',
      'senderName',
      'senderAddress',
      'body',
      'isPhishing',
      'explanation',
    ]);
  });

  it('checks the lengths of the contract and says how many characters were entered', () => {
    const errors = validateScenario({
      ...valid,
      subject: 'a'.repeat(201),
      senderName: 'a'.repeat(101),
      senderAddress: 'ab',
      replyTo: 'a'.repeat(255),
      body: 'a'.repeat(5001),
      links: [{ key: 0, label: 'a'.repeat(201), target: 'a'.repeat(501) }],
      explanation: 'a'.repeat(2001),
    });

    expect(errors).toEqual({
      subject: 'Use at most 200 characters. You entered 201.',
      senderName: 'Use at most 100 characters. You entered 101.',
      senderAddress: 'Use at least 3 characters. You entered 2.',
      replyTo: 'Use at most 254 characters. You entered 255.',
      body: 'Use at most 5000 characters. You entered 5001.',
      'displayedLinks.0.label': 'Use at most 200 characters. You entered 201.',
      'displayedLinks.0.target': 'Use at most 500 characters. You entered 501.',
      explanation: 'Use at most 2000 characters. You entered 2001.',
    });
  });

  it('accepts values that are exactly as long as the contract allows', () => {
    expect(
      validateScenario({
        ...valid,
        subject: 'a'.repeat(200),
        senderAddress: 'a@b',
        body: 'a'.repeat(5000),
        explanation: 'a'.repeat(2000),
      }),
    ).toEqual({});
  });

  it('refuses more than five links', () => {
    const links = Array.from({ length: 6 }, (_unused, key) => ({ key, label: 'a', target: 'b' }));
    expect(validateScenario({ ...valid, links }).displayedLinks).toBe(
      'Use at most 5 links. Remove 1.',
    );
  });

  it('builds the request body in contract order and without an empty reply-to', () => {
    expect(
      toScenarioInput({
        ...valid,
        replyTo: ' ',
        indicators: ['mismatched_reply_to', 'sender_domain_mismatch'],
      }),
    ).toEqual({
      subject: STORED.subject,
      senderName: STORED.senderName,
      senderAddress: STORED.senderAddress,
      body: STORED.body,
      displayedLinks: STORED.displayedLinks,
      isPhishing: true,
      indicators: ['sender_domain_mismatch', 'mismatched_reply_to'],
      difficulty: 'medium',
      explanation: STORED.explanation,
    });
  });

  it('fills the form from a scenario without the optional fields', () => {
    const { replyTo: _replyTo, displayedLinks: _links, indicators: _indicators, ...bare } = STORED;
    expect(valuesFromScenario(bare)).toMatchObject({ replyTo: '', links: [], indicators: [] });
  });

  it('leaves empty link rows out of the preview and never carries the answer key', () => {
    const preview = toPreviewScenario({
      ...valid,
      links: [...valid.links, { key: 9, label: ' ', target: '' }],
    });
    expect(preview.displayedLinks).toEqual(STORED.displayedLinks);
    expect(Object.keys(preview)).not.toEqual(
      expect.arrayContaining(['isPhishing', 'indicators', 'explanation', 'difficulty']),
    );
  });

  it('maps errors[] to form fields: first message wins, deeper paths go to their control', () => {
    expect(
      errorsFromProblem(
        [
          { field: 'subject', message: 'first' },
          { field: 'subject', message: 'second' },
          { field: 'displayedLinks.1.target', message: 'link target' },
          { field: 'indicators.3', message: 'unknown code' },
          { field: 'displayedLinks', message: 'too many' },
        ],
        2,
      ),
    ).toEqual({
      errors: {
        subject: 'first',
        'displayedLinks.1.target': 'link target',
        indicators: 'unknown code',
        displayedLinks: 'too many',
      },
      unplaced: 0,
    });
  });

  it('counts entries that name no field of the form, and links the form does not have', () => {
    expect(
      errorsFromProblem(
        [
          { field: 'createdBy', message: 'additional property' },
          { field: 'request', message: 'unsupported media type' },
          { field: 'displayedLinks.4.label', message: 'beyond the rows on the screen' },
        ],
        1,
      ),
    ).toEqual({
      // A link that is not on the screen is reported on the links part.
      errors: { displayedLinks: 'beyond the rows on the screen' },
      unplaced: 2,
    });
  });

  it('lists the summary in the order of the screen with the control to focus', () => {
    const summary = errorSummary(
      {
        explanation: 'e',
        'displayedLinks.1.target': 't',
        isPhishing: 'v',
        subject: 's',
        indicators: 'i',
      },
      2,
    );
    expect(summary.map(({ label, elementId }) => [label, elementId])).toEqual([
      ['Subject', 'subject'],
      ['Link 2 – real target', 'link2target'],
      ['Correct verdict', 'isPhishing-true'],
      ['Indicators', 'indicator-sender_domain_mismatch'],
      ['Explanation', 'explanation'],
    ]);
  });
});
