import type { Schemas } from '@phishguard/contract';
import type { FieldError } from '../../api/problem';
import { INDICATORS, type IndicatorCode } from '../training/indicators';
import type { ScenarioPublic } from '../training/trainingSession';
import type { AdminScenario } from './scenarioList';

export type ScenarioInput = Schemas['ScenarioInput'];
export type Difficulty = ScenarioInput['difficulty'];

/*
 * Limits of `ScenarioInput` in api/openapi.yaml. The browser check only saves a round
 * trip and gives a friendlier message; the server validates every request again.
 */
export const SUBJECT_MAX = 200;
export const SENDER_NAME_MAX = 100;
export const ADDRESS_MIN = 3;
export const ADDRESS_MAX = 254;
export const BODY_MAX = 5000;
export const LINK_LABEL_MAX = 200;
export const LINK_TARGET_MAX = 500;
export const LINKS_MAX = 5;
export const EXPLANATION_MAX = 2000;

export const DIFFICULTIES: readonly Difficulty[] = ['easy', 'medium', 'hard'];

/** One pair of the *Links* part. `key` only tells the rows apart on the screen. */
export interface LinkValues {
  key: number;
  label: string;
  target: string;
}

/** What the form holds while the admin types. */
export interface ScenarioFormValues {
  subject: string;
  senderName: string;
  senderAddress: string;
  replyTo: string;
  body: string;
  links: LinkValues[];
  /** `null`: no verdict chosen yet (new scenario). */
  isPhishing: boolean | null;
  indicators: IndicatorCode[];
  difficulty: Difficulty;
  explanation: string;
}

/**
 * Messages by field. The key is the field name the API uses in `errors[]` (D-12):
 * a property of `ScenarioInput`, or `displayedLinks.<index>.label` / `.target` for one
 * link. The browser check and the 400 answer fill the same record, so both are shown
 * in the same place.
 */
export type ScenarioFormErrors = Record<string, string>;

/** The empty form: no verdict chosen, no indicator ticked. */
export const EMPTY_SCENARIO: ScenarioFormValues = {
  subject: '',
  senderName: '',
  senderAddress: '',
  replyTo: '',
  body: '',
  links: [],
  isPhishing: null,
  indicators: [],
  difficulty: 'easy',
  explanation: '',
};

/** The form filled with a stored scenario (`adminGetScenario`). */
export function valuesFromScenario(scenario: AdminScenario): ScenarioFormValues {
  return {
    subject: scenario.subject,
    senderName: scenario.senderName,
    senderAddress: scenario.senderAddress,
    replyTo: scenario.replyTo ?? '',
    body: scenario.body,
    links: (scenario.displayedLinks ?? []).map((link, index) => ({
      key: index,
      label: link.label,
      target: link.target,
    })),
    isPhishing: scenario.isPhishing,
    indicators: scenario.indicators ?? [],
    difficulty: scenario.difficulty,
    explanation: scenario.explanation,
  };
}

/**
 * The request body of `adminCreateScenario` and `adminUpdateScenario`. Spaces around a
 * value are typing slips and are dropped. An empty reply-to is left out, links and
 * indicators are always sent, so an update can also remove them. Call it after
 * `validateScenario` found nothing: a verdict that is still open would be sent as legitimate.
 */
export function toScenarioInput(values: ScenarioFormValues): ScenarioInput {
  const replyTo = values.replyTo.trim();
  return {
    subject: values.subject.trim(),
    senderName: values.senderName.trim(),
    senderAddress: values.senderAddress.trim(),
    ...(replyTo === '' ? {} : { replyTo }),
    body: values.body.trim(),
    displayedLinks: values.links.map((link) => ({
      label: link.label.trim(),
      target: link.target.trim(),
    })),
    isPhishing: values.isPhishing === true,
    // Contract order, whatever the order of the clicks was.
    indicators: INDICATORS.map((indicator) => indicator.code).filter((code) =>
      values.indicators.includes(code),
    ),
    difficulty: values.difficulty,
    explanation: values.explanation.trim(),
  };
}

/**
 * The message as a learner would get it, for the live preview. It has no answer key,
 * like `ScenarioPublic`. Link rows that are still empty are left out; an empty subject
 * or sender is shown as a placeholder in words so the preview never has an empty heading.
 */
export function toPreviewScenario(values: ScenarioFormValues): ScenarioPublic {
  const replyTo = values.replyTo.trim();
  return {
    id: 'preview',
    subject: values.subject.trim() || '(No subject yet)',
    senderName: values.senderName.trim() || '(No sender name yet)',
    senderAddress: values.senderAddress.trim() || 'no sender address yet',
    ...(replyTo === '' ? {} : { replyTo }),
    body: values.body,
    displayedLinks: values.links
      .filter((link) => link.label.trim() !== '' || link.target.trim() !== '')
      .map((link) => ({ label: link.label.trim(), target: link.target.trim() })),
  };
}

/** Characters as the contract counts them (code points, not UTF-16 units). */
export function lengthOf(value: string): number {
  return [...value].length;
}

export function linkErrorKey(index: number, part: 'label' | 'target'): string {
  return `displayedLinks.${index}.${part}`;
}

function tooLong(length: number, max: number): string {
  return `Use at most ${max} characters. You entered ${length}.`;
}

/** Sets `errors[key]` when a text is missing (after trimming) or longer than the contract allows. */
function checkText(
  errors: ScenarioFormErrors,
  key: string,
  value: string,
  max: number,
  missing: string | null,
): void {
  const length = lengthOf(value.trim());
  if (length === 0) {
    if (missing !== null) errors[key] = missing;
  } else if (length > max) {
    errors[key] = tooLong(length, max);
  }
}

/** Browser-side check that mirrors `ScenarioInput`. Every message says how to fix the value. */
export function validateScenario(values: ScenarioFormValues): ScenarioFormErrors {
  const errors: ScenarioFormErrors = {};

  checkText(errors, 'subject', values.subject, SUBJECT_MAX, 'Enter a subject.');
  checkText(errors, 'senderName', values.senderName, SENDER_NAME_MAX, 'Enter the sender name.');
  checkText(
    errors,
    'senderAddress',
    values.senderAddress,
    ADDRESS_MAX,
    'Enter the sender address.',
  );
  const addressLength = lengthOf(values.senderAddress.trim());
  if (addressLength > 0 && addressLength < ADDRESS_MIN) {
    errors.senderAddress = `Use at least ${ADDRESS_MIN} characters. You entered ${addressLength}.`;
  }
  checkText(errors, 'replyTo', values.replyTo, ADDRESS_MAX, null);
  checkText(errors, 'body', values.body, BODY_MAX, 'Enter the message text.');

  if (values.links.length > LINKS_MAX) {
    errors.displayedLinks = `Use at most ${LINKS_MAX} links. Remove ${values.links.length - LINKS_MAX}.`;
  }
  values.links.forEach((link, index) => {
    // A row is sent as it is, so a half-filled or empty row must be completed or removed.
    checkText(
      errors,
      linkErrorKey(index, 'label'),
      link.label,
      LINK_LABEL_MAX,
      'Enter the link text, or remove this link.',
    );
    checkText(
      errors,
      linkErrorKey(index, 'target'),
      link.target,
      LINK_TARGET_MAX,
      'Enter the real target, or remove this link.',
    );
  });

  if (values.isPhishing === null) errors.isPhishing = 'Choose the correct verdict.';
  checkText(
    errors,
    'explanation',
    values.explanation,
    EXPLANATION_MAX,
    'Enter an explanation. Learners read it after they answer.',
  );

  return errors;
}

const LINK_FIELD = /^displayedLinks\.(\d+)\.(label|target)$/;

/** Fields of the form that are not one link, in the order of the screen. */
const TOP_LEVEL_FIELDS = {
  subject: { label: 'Subject', elementId: 'subject' },
  senderName: { label: 'Sender name', elementId: 'senderName' },
  senderAddress: { label: 'Sender address', elementId: 'senderAddress' },
  replyTo: { label: 'Reply-to address', elementId: 'replyTo' },
  body: { label: 'Body', elementId: 'body' },
  displayedLinks: { label: 'Links', elementId: 'addLink' },
  isPhishing: { label: 'Correct verdict', elementId: 'isPhishing-true' },
  indicators: { label: 'Indicators', elementId: `indicator-${INDICATORS[0]?.code ?? ''}` },
  difficulty: { label: 'Difficulty', elementId: 'difficulty' },
  explanation: { label: 'Explanation', elementId: 'explanation' },
} as const;

type TopLevelField = keyof typeof TOP_LEVEL_FIELDS;

function isTopLevelField(key: string): key is TopLevelField {
  return Object.prototype.hasOwnProperty.call(TOP_LEVEL_FIELDS, key);
}

/** `id` of the control of link `index`: "link1label", "link1target" as on the prototype. */
export function linkElementId(index: number, part: 'label' | 'target'): string {
  return `link${index + 1}${part}`;
}

function linkOf(key: string): { index: number; part: 'label' | 'target' } | null {
  const match = LINK_FIELD.exec(key);
  if (match === null) return null;
  return { index: Number(match[1]), part: match[2] === 'label' ? 'label' : 'target' };
}

/** One line of the error summary: the name of the field, its message and the control to focus. */
export interface ErrorSummaryEntry {
  key: string;
  label: string;
  message: string;
  elementId: string;
}

/** The entries of the error summary in the order of the fields on the screen. */
export function errorSummary(errors: ScenarioFormErrors, linkCount: number): ErrorSummaryEntry[] {
  const keys: string[] = ['subject', 'senderName', 'senderAddress', 'replyTo', 'body'];
  keys.push('displayedLinks');
  for (let index = 0; index < linkCount; index += 1) {
    keys.push(linkErrorKey(index, 'label'), linkErrorKey(index, 'target'));
  }
  keys.push('isPhishing', 'indicators', 'difficulty', 'explanation');

  return keys.flatMap((key) => {
    const message = errors[key];
    if (message === undefined) return [];
    const link = linkOf(key);
    if (link !== null) {
      const label = `Link ${link.index + 1} – ${link.part === 'label' ? 'text' : 'real target'}`;
      return [{ key, label, message, elementId: linkElementId(link.index, link.part) }];
    }
    return isTopLevelField(key) ? [{ key, message, ...TOP_LEVEL_FIELDS[key] }] : [];
  });
}

/**
 * Where a message of `errors[]` belongs on the screen, or `null` when the form has no
 * such field. The API names a field by its path below the body (`fieldNameOf` in
 * api/src/middleware/validation.ts): `explanation`, `displayedLinks.0.label`. A path
 * deeper than a control of the form (`indicators.2`, `displayedLinks.7`) goes to the
 * control it is part of.
 */
function formFieldOf(field: string, linkCount: number): string | null {
  const link = linkOf(field);
  if (link !== null && link.index < linkCount) return field;
  const [root] = field.split('.');
  return root !== undefined && isTopLevelField(root) ? root : null;
}

/**
 * Maps the `errors[]` of a 400 problem to the fields of the form. The first message of a
 * field wins. `unplaced` counts the entries that name no field of the form; the caller
 * then shows a general message, so that an error is never swallowed.
 */
export function errorsFromProblem(
  fieldErrors: readonly FieldError[],
  linkCount: number,
): { errors: ScenarioFormErrors; unplaced: number } {
  const errors: ScenarioFormErrors = {};
  let unplaced = 0;
  for (const { field, message } of fieldErrors) {
    const key = formFieldOf(field, linkCount);
    if (key === null) unplaced += 1;
    else if (errors[key] === undefined) errors[key] = message;
  }
  return { errors, unplaced };
}
