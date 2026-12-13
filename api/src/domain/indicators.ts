import type { Schemas } from '@phishguard/contract';

/** A red-flag code. The canonical list is the `IndicatorCode` enum of `api/openapi.yaml` (D-13). */
export type IndicatorCode = Schemas['IndicatorCode'];

export interface Indicator {
  /** Code used in the API and stored with scenarios and answers. */
  readonly code: IndicatorCode;
  /** Short learner-facing name. */
  readonly name: string;
  /** Plain description shown with the name, at most 25 words. */
  readonly description: string;
}

/**
 * The one list of indicators that the API and the user interface both use (FR-25, FR-26).
 * The order is the order of the enum in the contract. `indicators.test.ts` compares the codes with
 * `api/openapi.yaml`, so a code added on only one side fails the build.
 * The same texts are documented in `docs/product/indicator-vocabulary.md`.
 */
export const INDICATORS: readonly Indicator[] = [
  {
    code: 'sender_domain_mismatch',
    name: 'Sender address does not match',
    description:
      'The sender address comes from a different domain than the organisation the message claims to be from.',
  },
  {
    code: 'urgent_language',
    name: 'Urgent or threatening language',
    description:
      'The message pushes you to act immediately or threatens a penalty, so that you do not stop to think.',
  },
  {
    code: 'suspicious_link',
    name: 'Suspicious link',
    description:
      'A link leads to a different or look-alike address than the one its text or the sender suggests.',
  },
  {
    code: 'credential_request',
    name: 'Asks for your password or personal data',
    description:
      'The message asks you to enter or send a password, a verification code, card details or other private information.',
  },
  {
    code: 'unexpected_attachment',
    name: 'Unexpected attachment',
    description:
      'The message carries a file you did not ask for, often with a risky file type or a vague name.',
  },
  {
    code: 'generic_greeting',
    name: 'Generic greeting',
    description:
      'The message greets you with a general phrase instead of your name, although the real sender would know it.',
  },
  {
    code: 'spelling_grammar',
    name: 'Spelling and grammar mistakes',
    description:
      'The text contains spelling mistakes, odd wording or broken formatting that a professional sender would not publish.',
  },
  {
    code: 'too_good_to_be_true',
    name: 'Too good to be true',
    description:
      'The message promises a prize, a refund or another reward that you did not expect and did nothing to earn.',
  },
  {
    code: 'mismatched_reply_to',
    name: 'Reply goes to a different address',
    description:
      'Your reply would be delivered to another address than the one the message appears to come from.',
  },
];

/** All indicator codes, in contract order. */
export const INDICATOR_CODES: readonly IndicatorCode[] = INDICATORS.map(
  (indicator) => indicator.code,
);

const INDICATORS_BY_CODE: ReadonlyMap<string, Indicator> = new Map(
  INDICATORS.map((indicator) => [indicator.code, indicator]),
);

/** True when `value` is a code of the vocabulary. */
export function isIndicatorCode(value: unknown): value is IndicatorCode {
  return typeof value === 'string' && INDICATORS_BY_CODE.has(value);
}

/** Returns the indicator for a code, or `undefined` for an unknown code. */
export function findIndicator(code: string): Indicator | undefined {
  return INDICATORS_BY_CODE.get(code);
}
