import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { INDICATORS } from './indicators';
import { VerdictControls } from './VerdictControls';

function setup(props: Partial<Parameters<typeof VerdictControls>[0]> = {}) {
  const onSubmit = vi.fn();
  render(<VerdictControls onSubmit={onSubmit} {...props} />);
  return { onSubmit, card: screen.getByRole('region', { name: 'Your verdict' }) };
}

describe('VerdictControls (SCR-04 verdict card, AC-10.6)', () => {
  it('offers the two verdicts as one radio group, Phishing first and none chosen', () => {
    setup();

    const group = screen.getByRole('group', { name: 'Is this message phishing or legitimate?' });
    const radios = within(group).getAllByRole('radio');
    expect(radios.map((radio) => (radio as HTMLInputElement).value)).toEqual([
      'phishing',
      'legitimate',
    ]);
    expect(within(group).getByRole('radio', { name: /^Phishing/ })).not.toBeChecked();
    expect(within(group).getByRole('radio', { name: /^Legitimate/ })).not.toBeChecked();
    // One group for the arrow keys: both radio buttons share a name.
    expect(new Set(radios.map((radio) => radio.getAttribute('name'))).size).toBe(1);
  });

  it('lists the nine red flags with the names and descriptions of the vocabulary', () => {
    setup();

    const group = screen.getByRole('group', { name: 'Which red flags do you see? (optional)' });
    const boxes = within(group).getAllByRole('checkbox');
    expect(boxes).toHaveLength(9);
    INDICATORS.forEach((indicator, index) => {
      expect(boxes[index]).toHaveAccessibleName(indicator.name);
      // Tied to its description, also while the disclosure is closed.
      expect(boxes[index]).toHaveAccessibleDescription(indicator.description);
      expect(boxes[index]).not.toBeChecked();
    });
    expect(screen.getByText('What do the red flags mean?').closest('details')).not.toHaveAttribute(
      'open',
    );
  });

  it('keeps Submit verdict disabled with a hint until a verdict is chosen', () => {
    const { onSubmit, card } = setup();

    const button = screen.getByRole('button', { name: 'Submit verdict' });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription('Choose Phishing or Legitimate first.');
    fireEvent.submit(card.querySelector('form') as HTMLFormElement);
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('radio', { name: /^Legitimate/ }));

    expect(button).toBeEnabled();
    expect(screen.queryByText('Choose Phishing or Legitimate first.')).not.toBeInTheDocument();
  });

  it('submits the verdict alone when no red flag is ticked', () => {
    const { onSubmit } = setup();

    fireEvent.click(screen.getByRole('radio', { name: /^Legitimate/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Submit verdict' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onSubmit).toHaveBeenCalledWith({ verdict: 'legitimate', flaggedIndicators: [] });
  });

  it('submits the ticked red flags in contract order, without the ones unticked again', () => {
    const { onSubmit, card } = setup();

    fireEvent.click(screen.getByRole('radio', { name: /^Phishing/ }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Suspicious link' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Generic greeting' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Sender address does not match' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'Generic greeting' }));
    // Enter in the form submits it: the button is a native submit button.
    fireEvent.submit(card.querySelector('form') as HTMLFormElement);

    expect(onSubmit).toHaveBeenCalledWith({
      verdict: 'phishing',
      flaggedIndicators: ['sender_domain_mismatch', 'suspicious_link'],
    });
  });

  it('uses only native, labelled controls (keyboard operable)', () => {
    const { card } = setup();

    const controls = [...card.querySelectorAll('input, button, summary')];
    expect(controls).toHaveLength(2 + 9 + 1 + 1);
    expect(card.querySelectorAll('[tabindex], [role="button"], [onclick]')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Submit verdict' })).toHaveAttribute(
      'type',
      'submit',
    );
  });

  it('locks every control while the answer is on its way', () => {
    const { onSubmit, card } = setup({ submitting: true });

    for (const control of screen.getAllByRole('radio')) expect(control).toBeDisabled();
    for (const control of screen.getAllByRole('checkbox')) expect(control).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Submitting…' })).toBeDisabled();
    fireEvent.submit(card.querySelector('form') as HTMLFormElement);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('shows a notice of the screen inside the card', () => {
    const { card } = setup({ notice: <p role="status">First answer is kept.</p> });

    expect(within(card).getByRole('status')).toHaveTextContent('First answer is kept.');
  });
});
