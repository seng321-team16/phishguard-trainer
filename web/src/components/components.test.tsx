import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button, ButtonLink } from './Button';
import { Card } from './Card';
import { Input, Select, Textarea } from './Input';
import { Modal } from './Modal';
import { Notice } from './Notice';
import { Spinner } from './Spinner';
import { ErrorState } from './StateBlock';
import { TOAST_DURATION_MS, ToastProvider, useToast } from './Toast';

describe('Button', () => {
  it('is a plain button that does not submit a form', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);

    const button = screen.getByRole('button', { name: 'Save' });
    fireEvent.click(button);

    expect(button).toHaveAttribute('type', 'button');
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('does nothing while disabled', () => {
    const onClick = vi.fn();
    render(
      <Button variant="primary" disabled onClick={onClick}>
        Log in
      </Button>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));

    expect(onClick).not.toHaveBeenCalled();
  });

  it('renders navigation as a link', () => {
    render(
      <MemoryRouter>
        <ButtonLink variant="primary" to="/history">
          View history
        </ButtonLink>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: 'View history' })).toHaveAttribute('href', '/history');
  });
});

describe('Input', () => {
  it('ties the visible label and the hint to the control', () => {
    render(<Input label="Username" hint="3–32 characters" />);

    const input = screen.getByLabelText('Username');

    expect(input).toHaveAttribute('type', 'text');
    expect(input).not.toHaveAttribute('aria-invalid');
    expect(input).toHaveAccessibleDescription('3–32 characters');
  });

  it('marks an invalid value and reads the error before the hint', () => {
    render(
      <Input
        label="Password"
        type="password"
        hint="12–128 characters."
        error="Use at least 12 characters. You entered 9."
      />,
    );

    const input = screen.getByLabelText('Password');

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Use at least 12 characters. You entered 9. 12–128 characters.',
    );
  });

  it('labels a select and a textarea in the same way', () => {
    render(
      <>
        <Select label="Number of scenarios" defaultValue="10">
          <option value="5">5</option>
          <option value="10">10</option>
        </Select>
        <Textarea label="Explanation" optional error="Enter an explanation." />
      </>,
    );

    expect(screen.getByLabelText('Number of scenarios')).toHaveValue('10');
    const textarea = screen.getByLabelText('Explanation (optional)');
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea).toHaveAccessibleDescription('Enter an explanation.');
  });
});

describe('Card', () => {
  it('is a section named by its title', () => {
    render(
      <Card title="Your last session">
        <p>8 of 10 correct</p>
      </Card>,
    );

    const section = screen.getByRole('region', { name: 'Your last session' });
    expect(section).toHaveTextContent('8 of 10 correct');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Your last session' }),
    ).toBeInTheDocument();
  });

  it('is a plain container without a title', () => {
    render(<Card>Content</Card>);

    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.getByText('Content')).toBeInTheDocument();
  });
});

describe('Notice', () => {
  it('announces an error at once and a success politely', () => {
    render(
      <>
        <Notice variant="error">Username or password is wrong.</Notice>
        <Notice variant="success" title="Account created.">
          Log in to start.
        </Notice>
      </>,
    );

    expect(screen.getByRole('alert')).toHaveTextContent('Username or password is wrong.');
    expect(screen.getByRole('status')).toHaveTextContent('Account created. Log in to start.');
  });
});

describe('ErrorState', () => {
  it('offers a retry and shows no technical text', () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);

    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(onRetry).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Something went wrong' + 'We could not load this. Check your connection and try again.',
    );
  });
});

describe('Spinner', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows "Loading…" only after 300 ms, so a fast answer causes no flash', () => {
    vi.useFakeTimers();
    render(<Spinner />);
    const status = screen.getByRole('status');

    act(() => {
      vi.advanceTimersByTime(299);
    });
    expect(status).toBeEmptyDOMElement();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(status).toHaveTextContent('Loading…');
  });
});

describe('Toast', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function SaveButton() {
    const { showToast } = useToast();
    return <Button onClick={() => showToast('Scenario saved.')}>Save</Button>;
  }

  it('shows a confirmation and removes it after 5 seconds', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <SaveButton />
      </ToastProvider>,
    );
    const status = screen.getByRole('status');
    expect(status).toBeEmptyDOMElement();

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(status).toHaveTextContent('Scenario saved.');

    act(() => {
      vi.advanceTimersByTime(TOAST_DURATION_MS - 1);
    });
    expect(status).toHaveTextContent('Scenario saved.');

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(status).toBeEmptyDOMElement();
  });
});

describe('Modal', () => {
  function DeleteFlow({ onDelete }: { onDelete: () => void }) {
    const [open, setOpen] = useState(false);
    const cancelRef = useRef<HTMLButtonElement>(null);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Delete: Your mailbox is almost full</Button>
        <Modal
          open={open}
          role="alertdialog"
          title="Delete this scenario?"
          onClose={() => setOpen(false)}
          initialFocusRef={cancelRef}
          actions={
            <>
              <Button ref={cancelRef} onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button variant="danger" onClick={onDelete}>
                Delete scenario
              </Button>
            </>
          }
        >
          <p>This cannot be undone.</p>
        </Modal>
      </>
    );
  }

  function openDialog() {
    const opener = screen.getByRole('button', { name: 'Delete: Your mailbox is almost full' });
    opener.focus();
    fireEvent.click(opener);
    return opener;
  }

  it('is closed until it is opened', () => {
    render(<DeleteFlow onDelete={vi.fn()} />);

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('is named by its title, described by its text and starts on the safe choice', () => {
    render(<DeleteFlow onDelete={vi.fn()} />);

    openDialog();

    const dialog = screen.getByRole('alertdialog', { name: 'Delete this scenario?' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleDescription('This cannot be undone.');
    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  it('keeps the Tab key inside the dialog', () => {
    render(<DeleteFlow onDelete={vi.fn()} />);
    openDialog();
    const dialog = screen.getByRole('alertdialog');
    const cancel = screen.getByRole('button', { name: 'Cancel' });
    const confirm = screen.getByRole('button', { name: 'Delete scenario' });

    confirm.focus();
    fireEvent.keyDown(dialog, { key: 'Tab' });
    expect(cancel).toHaveFocus();

    fireEvent.keyDown(dialog, { key: 'Tab', shiftKey: true });
    expect(confirm).toHaveFocus();
  });

  it('closes on Esc without the action and returns focus to the opener', () => {
    const onDelete = vi.fn();
    render(<DeleteFlow onDelete={onDelete} />);
    const opener = openDialog();

    fireEvent.keyDown(screen.getByRole('alertdialog'), { key: 'Escape' });

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(onDelete).not.toHaveBeenCalled();
    expect(opener).toHaveFocus();
  });

  it('closes on Cancel and returns focus to the opener', () => {
    render(<DeleteFlow onDelete={vi.fn()} />);
    const opener = openDialog();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });
});
