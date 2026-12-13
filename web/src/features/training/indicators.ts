import type { Schemas } from '@phishguard/contract';

/** A red-flag code. The canonical list is the `IndicatorCode` enum of `api/openapi.yaml` (D-13). */
export type IndicatorCode = Schemas['IndicatorCode'];

export interface Indicator {
  readonly code: IndicatorCode;
  /** Short learner-facing name. */
  readonly name: string;
  /** Plain description shown with the name. */
  readonly description: string;
}

/**
 * The indicator vocabulary as the learner reads it (FR-26, AC-07.3), in contract order.
 *
 * The texts are those of `api/src/domain/indicators.ts` and
 * `docs/product/indicator-vocabulary.md`. The web image is built without the API sources,
 * so the list is repeated here; `indicators.test.ts` compares the two lists and fails when
 * a code, a name or a description differs.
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
