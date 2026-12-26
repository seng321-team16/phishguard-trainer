import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { isApiError } from '../../api/problem';
import { useAuth } from '../../auth/AuthContext';
import { Button, ButtonLink } from '../../components/Button';
import { Icon } from '../../components/Icon';
import { Input, Select, Textarea } from '../../components/Input';
import { Notice } from '../../components/Notice';
import { PageTitle, useDocumentTitle } from '../../components/PageTitle';
import { Spinner } from '../../components/Spinner';
import { ErrorState } from '../../components/StateBlock';
import { useToast } from '../../components/Toast';
import { ROUTES } from '../../routes';
import { INDICATORS, type IndicatorCode } from '../training/indicators';
import { ScenarioMessage } from '../training/ScenarioMessage';
import styles from './ScenarioFormPage.module.css';
import {
  ADDRESS_MAX,
  BODY_MAX,
  DIFFICULTIES,
  EMPTY_SCENARIO,
  errorsFromProblem,
  errorSummary,
  EXPLANATION_MAX,
  lengthOf,
  LINK_LABEL_MAX,
  LINK_TARGET_MAX,
  linkElementId,
  linkErrorKey,
  LINKS_MAX,
  SENDER_NAME_MAX,
  SUBJECT_MAX,
  toPreviewScenario,
  toScenarioInput,
  validateScenario,
  valuesFromScenario,
  type Difficulty,
  type ScenarioFormErrors,
  type ScenarioFormValues,
} from './scenarioForm';
import {
  difficultyLabel,
  SCENARIO_LIBRARY_KEY,
  type ScenarioListLocationState,
} from './scenarioList';

export const SCENARIO_SAVED_MESSAGE = 'Scenario saved.';

/** Path, title and content of SCR-09; the same frame while the scenario is still loading. */
function Frame({ title, step, children }: { title: string; step: string; children: ReactNode }) {
  useDocumentTitle(title);
  return (
    <div data-screen="SCR-09" className={styles.screen}>
      <div>
        <p className={styles.path}>
          <Link to={ROUTES.adminScenarios}>Scenarios</Link> / {step}
        </p>
        <PageTitle>{title}</PageTitle>
      </div>
      {children}
    </div>
  );
}

/**
 * Back to SCR-08 with the notice "This scenario no longer exists." (FLOW-05 steps 5 and 6,
 * UC-05 4b). The library is read again, so the row that is gone leaves the table.
 */
function useLeaveForMissingScenario(): () => void {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.removeQueries({ queryKey: SCENARIO_LIBRARY_KEY });
    const state: ScenarioListLocationState = { scenarioMissing: true };
    void navigate(ROUTES.adminScenarios, { replace: true, state });
  }, [navigate, queryClient]);
}

function Counter({ value, max }: { value: string; max: number }) {
  return (
    <p className={styles.counter}>
      {lengthOf(value)} / {max}
    </p>
  );
}

function FieldMessage({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className={styles.error}>
      <Icon name="error" className={styles.errorIcon} />
      <span>{children}</span>
    </p>
  );
}

interface ScenarioFormProps {
  initial: ScenarioFormValues;
  /** Set for an edit: the scenario `adminUpdateScenario` replaces. */
  scenarioId?: string;
}

/**
 * The form itself. A message reaches its field in one way only: `errors` is a record by
 * field name, filled either by the browser check (`validateScenario`) or from `errors[]`
 * of a 400 answer (`errorsFromProblem`), and every control reads its own entry.
 */
function ScenarioForm({ initial, scenarioId }: ScenarioFormProps) {
  const { api } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const leaveForMissingScenario = useLeaveForMissingScenario();

  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<ScenarioFormErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  /** Counts the saves that ended with field messages; each one moves focus to the summary. */
  const [failedSaves, setFailedSaves] = useState(0);
  const summaryRef = useRef<HTMLDivElement>(null);
  const nextLinkKey = useRef(initial.links.length);

  useEffect(() => {
    if (failedSaves > 0) summaryRef.current?.focus();
  }, [failedSaves]);

  function set<K extends keyof ScenarioFormValues>(field: K, value: ScenarioFormValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
  }

  function setLink(index: number, part: 'label' | 'target', value: string) {
    setValues((current) => ({
      ...current,
      links: current.links.map((link, position) =>
        position === index ? { ...link, [part]: value } : link,
      ),
    }));
  }

  function addLink() {
    if (values.links.length >= LINKS_MAX) return;
    const key = nextLinkKey.current;
    nextLinkKey.current += 1;
    set('links', [...values.links, { key, label: '', target: '' }]);
  }

  function removeLink(index: number) {
    set(
      'links',
      values.links.filter((_link, position) => position !== index),
    );
    // The messages are kept by link number; after a removal they would sit on the wrong row.
    setErrors((current) =>
      Object.fromEntries(
        Object.entries(current).filter(([key]) => !key.startsWith('displayedLinks')),
      ),
    );
  }

  function toggleIndicator(code: IndicatorCode, checked: boolean) {
    set(
      'indicators',
      checked ? [...values.indicators, code] : values.indicators.filter((item) => item !== code),
    );
  }

  function showErrors(found: ScenarioFormErrors) {
    setErrors(found);
    setFailedSaves((count) => count + 1);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setFormError(null);

    const found = validateScenario(values);
    if (Object.keys(found).length > 0) {
      showErrors(found);
      return;
    }
    setErrors({});
    setSubmitting(true);

    const body = toScenarioInput(values);
    try {
      if (scenarioId === undefined) {
        await api.request('adminCreateScenario', { body });
      } else {
        await api.request('adminUpdateScenario', { path: { scenarioId }, body });
      }
    } catch (error) {
      setSubmitting(false);
      handleFailure(error);
      return;
    }

    // SCR-08 reads the library again, so the table shows the new state (AC-15.2).
    queryClient.removeQueries({ queryKey: SCENARIO_LIBRARY_KEY });
    showToast(SCENARIO_SAVED_MESSAGE);
    void navigate(ROUTES.adminScenarios);
  }

  function handleFailure(error: unknown) {
    if (!isApiError(error)) {
      setFormError('Something went wrong. Try again.');
      return;
    }

    if (error.status === 400) {
      // D-12: every entry of errors[] names its field; the message goes under that field.
      const { errors: found, unplaced } = errorsFromProblem(error.fieldErrors, values.links.length);
      if (Object.keys(found).length > 0) showErrors(found);
      // Nothing was stored. An entry without a field on this screen is not swallowed.
      if (unplaced > 0 || Object.keys(found).length === 0) {
        setFormError('The scenario was not saved. Check the form and try again.');
      }
    } else if (error.status === 404) {
      leaveForMissingScenario();
    } else if (error.status === 401 || error.status === 403) {
      // The session ended or the role was refused: the app shell shows SCR-01 or SCR-11.
    } else if (error.isNetworkError) {
      setFormError('We could not reach the server. Check your connection and try again.');
    } else {
      setFormError('Something went wrong. Try again.');
    }
  }

  const summary = errorSummary(errors, values.links.length);
  const verdictErrorId = errors.isPhishing ? 'isPhishing-error' : undefined;
  const indicatorsErrorId = errors.indicators ? 'indicators-error' : undefined;
  const linksErrorId = errors.displayedLinks ? 'displayedLinks-error' : undefined;

  return (
    <>
      {summary.length > 0 ? (
        <div ref={summaryRef} className={styles.summary} role="alert" tabIndex={-1}>
          <Icon name="warning" className={styles.summaryIcon} />
          <div>
            <p className={styles.summaryTitle}>
              {summary.length === 1
                ? '1 field needs your attention'
                : `${summary.length} fields need your attention`}
            </p>
            <ul>
              {summary.map((entry) => (
                <li key={entry.key}>
                  <a
                    href={`#${entry.elementId}`}
                    onClick={(event) => {
                      // Focus the control itself; the address of the page stays as it is.
                      event.preventDefault();
                      document.getElementById(entry.elementId)?.focus();
                    }}
                  >
                    {entry.label}: {entry.message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
      {formError !== null ? <Notice variant="error">{formError}</Notice> : null}

      <form className={styles.form} noValidate onSubmit={(event) => void handleSubmit(event)}>
        <fieldset className={styles.part}>
          <legend className={styles.partTitle}>Message</legend>
          <div className={styles.stack}>
            <div className={styles.counted}>
              <Input
                id="subject"
                name="subject"
                label="Subject"
                maxLength={SUBJECT_MAX}
                required
                value={values.subject}
                error={errors.subject}
                onChange={(event) => set('subject', event.target.value)}
              />
              <Counter value={values.subject} max={SUBJECT_MAX} />
            </div>
            <div className={styles.columns}>
              <Input
                id="senderName"
                name="senderName"
                label="Sender name"
                maxLength={SENDER_NAME_MAX}
                required
                value={values.senderName}
                error={errors.senderName}
                onChange={(event) => set('senderName', event.target.value)}
              />
              <Input
                id="senderAddress"
                name="senderAddress"
                label="Sender address"
                hint="Use only example.com, example.org or .test domains."
                maxLength={ADDRESS_MAX}
                autoCapitalize="none"
                spellCheck={false}
                required
                value={values.senderAddress}
                error={errors.senderAddress}
                onChange={(event) => set('senderAddress', event.target.value)}
              />
            </div>
            <Input
              id="replyTo"
              name="replyTo"
              label="Reply-to address"
              optional
              maxLength={ADDRESS_MAX}
              autoCapitalize="none"
              spellCheck={false}
              value={values.replyTo}
              error={errors.replyTo}
              onChange={(event) => set('replyTo', event.target.value)}
            />
            <div className={styles.counted}>
              <Textarea
                id="body"
                name="body"
                label="Body"
                hint="Plain text. Markup is shown to learners as text."
                rows={7}
                maxLength={BODY_MAX}
                required
                value={values.body}
                error={errors.body}
                onChange={(event) => set('body', event.target.value)}
              />
              <Counter value={values.body} max={BODY_MAX} />
            </div>
          </div>
        </fieldset>

        <fieldset className={styles.part} aria-describedby={linksErrorId}>
          <legend className={styles.partTitle}>
            Links{' '}
            <span className={styles.optional}>
              ({values.links.length} of {LINKS_MAX} used)
            </span>
          </legend>
          <div className={styles.stack}>
            <p className={styles.hint}>
              Learners see the link text and the real target as plain text. Links can never be
              opened.
            </p>
            {values.links.map((link, index) => (
              <div key={link.key} className={styles.link}>
                <div className={styles.columns}>
                  <Input
                    id={linkElementId(index, 'label')}
                    label={`Link ${index + 1} – text`}
                    maxLength={LINK_LABEL_MAX}
                    value={link.label}
                    error={errors[linkErrorKey(index, 'label')]}
                    onChange={(event) => setLink(index, 'label', event.target.value)}
                  />
                  <Input
                    id={linkElementId(index, 'target')}
                    label={`Link ${index + 1} – real target`}
                    className={styles.mono}
                    maxLength={LINK_TARGET_MAX}
                    autoCapitalize="none"
                    spellCheck={false}
                    value={link.target}
                    error={errors[linkErrorKey(index, 'target')]}
                    onChange={(event) => setLink(index, 'target', event.target.value)}
                  />
                </div>
                <div>
                  <Button size="small" variant="dangerOutline" onClick={() => removeLink(index)}>
                    Remove link {index + 1}
                  </Button>
                </div>
              </div>
            ))}
            {errors.displayedLinks ? (
              <FieldMessage id="displayedLinks-error">{errors.displayedLinks}</FieldMessage>
            ) : null}
            <div>
              <Button
                id="addLink"
                size="small"
                disabled={values.links.length >= LINKS_MAX}
                onClick={addLink}
              >
                <Icon name="plus" />
                Add link
              </Button>
            </div>
          </div>
        </fieldset>

        <section className={styles.preview} aria-labelledby="preview-title">
          <div className={styles.previewInner}>
            <div>
              <h2 id="preview-title" className={styles.previewTitle}>
                Preview
              </h2>
              <p className={styles.hint}>
                The message as a learner sees it. The answer key is never part of it.
              </p>
            </div>
            <ScenarioMessage preview scenario={toPreviewScenario(values)} />
          </div>
        </section>

        <fieldset className={styles.part}>
          <legend className={styles.partTitle}>Answer key</legend>
          <div className={styles.stack}>
            <fieldset aria-describedby={verdictErrorId}>
              <legend className={styles.legend}>Correct verdict</legend>
              <div className={styles.choices}>
                {[true, false].map((phishing) => (
                  <label key={String(phishing)} className={styles.choice}>
                    <input
                      type="radio"
                      id={`isPhishing-${String(phishing)}`}
                      name="isPhishing"
                      value={String(phishing)}
                      aria-describedby={verdictErrorId}
                      aria-invalid={errors.isPhishing ? true : undefined}
                      checked={values.isPhishing === phishing}
                      onChange={() => set('isPhishing', phishing)}
                    />
                    <span className={styles.choiceTitle}>
                      {phishing ? 'Phishing' : 'Legitimate'}
                    </span>
                  </label>
                ))}
              </div>
              {errors.isPhishing ? (
                <FieldMessage id="isPhishing-error">{errors.isPhishing}</FieldMessage>
              ) : null}
            </fieldset>

            <fieldset aria-describedby={indicatorsErrorId}>
              <legend className={styles.legend}>
                Indicators{' '}
                <span className={styles.optional}>
                  (tick every red flag a careful reader can see)
                </span>
              </legend>
              {values.isPhishing === false ? (
                <p className={styles.hint}>A legitimate message normally has no red flags.</p>
              ) : null}
              {/* The list is the contract enum, so an unknown code cannot be entered. */}
              <ul className={styles.indicators}>
                {INDICATORS.map((indicator) => (
                  <li key={indicator.code}>
                    <label className={styles.check}>
                      <input
                        type="checkbox"
                        id={`indicator-${indicator.code}`}
                        name="indicators"
                        value={indicator.code}
                        checked={values.indicators.includes(indicator.code)}
                        onChange={(event) => toggleIndicator(indicator.code, event.target.checked)}
                      />
                      <span>
                        {indicator.name}
                        <span className={styles.checkDescription}>{indicator.description}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {errors.indicators ? (
                <FieldMessage id="indicators-error">{errors.indicators}</FieldMessage>
              ) : null}
            </fieldset>

            <div className={styles.difficulty}>
              <Select
                id="difficulty"
                name="difficulty"
                label="Difficulty"
                value={values.difficulty}
                error={errors.difficulty}
                onChange={(event) => set('difficulty', event.target.value as Difficulty)}
              >
                {DIFFICULTIES.map((difficulty) => (
                  <option key={difficulty} value={difficulty}>
                    {difficultyLabel(difficulty)}
                  </option>
                ))}
              </Select>
            </div>

            <div className={styles.counted}>
              <Textarea
                id="explanation"
                name="explanation"
                label="Explanation"
                hint="Say in plain words why the message is phishing or legitimate."
                rows={3}
                maxLength={EXPLANATION_MAX}
                required
                value={values.explanation}
                error={errors.explanation}
                onChange={(event) => set('explanation', event.target.value)}
              />
              <Counter value={values.explanation} max={EXPLANATION_MAX} />
            </div>
          </div>
        </fieldset>

        <div className={styles.actions}>
          {/* Cancel is navigation: back to SCR-08, nothing is sent. */}
          <ButtonLink to={ROUTES.adminScenarios}>Cancel</ButtonLink>
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Saving…' : 'Save scenario'}
          </Button>
        </div>
      </form>
    </>
  );
}

/** Reads the scenario with its answer key (`adminGetScenario`) and opens the form filled in. */
function EditScenario({ scenarioId }: { scenarioId: string }) {
  const { api } = useAuth();
  const leaveForMissingScenario = useLeaveForMissingScenario();

  const { data, error, isError, isFetching, refetch } = useQuery({
    queryKey: ['admin', 'scenario', scenarioId],
    queryFn: ({ signal }) => api.request('adminGetScenario', { path: { scenarioId }, signal }),
    retry: false,
    // The form copies the answer once. Nothing is kept after the screen closes, so the
    // next edit starts from the stored scenario and never from an old copy.
    gcTime: 0,
    staleTime: Infinity,
  });

  const missing = isApiError(error) && error.status === 404;
  useEffect(() => {
    if (missing) leaveForMissingScenario();
  }, [missing, leaveForMissingScenario]);

  let content: ReactNode;
  if (isError && !isFetching && !missing) {
    content = <ErrorState onRetry={() => void refetch()} />;
  } else if (data === undefined) {
    content = <Spinner />;
  } else {
    content = <ScenarioForm initial={valuesFromScenario(data)} scenarioId={scenarioId} />;
  }

  return (
    <Frame title="Edit scenario" step="Edit">
      {content}
    </Frame>
  );
}

/**
 * SCR-09 Admin scenario form (FLOW-05 steps 3 to 6, FR-52, FR-54, FR-56, FR-59, US-15):
 * creates a scenario at `/admin/scenarios/new` and edits one at
 * `/admin/scenarios/{scenarioId}/edit`.
 *
 * The three parts *Message*, *Links* and *Answer key* hold every field of `ScenarioInput`;
 * the indicators are a checklist of the contract vocabulary. The preview shows the message
 * with the component of the inbox view (SCR-04), so the admin sees what a learner will see.
 *
 * Saving: required fields and lengths are checked in the browser first. A 400 answer puts
 * each message of `errors[]` under its field; either way the summary at the top links to
 * every invalid field and receives focus, the values stay and nothing is stored. 201 / 200
 * leads to SCR-08 with the toast "Scenario saved."; 404 leads to SCR-08 with the notice
 * "This scenario no longer exists."
 *
 * The routes sit behind `RequireRole(['admin'])`; the server checks the role on every call.
 */
export function ScenarioFormPage() {
  const { scenarioId } = useParams();
  if (scenarioId !== undefined) return <EditScenario key={scenarioId} scenarioId={scenarioId} />;
  return (
    <Frame title="New scenario" step="New">
      <ScenarioForm initial={EMPTY_SCENARIO} />
    </Frame>
  );
}
