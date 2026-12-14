import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRef } from 'react';
import { isApiError } from '../../api/problem';
import { useAuth } from '../../auth/AuthContext';
import { Button } from '../../components/Button';
import { Modal } from '../../components/Modal';
import { Notice } from '../../components/Notice';
import { useToast } from '../../components/Toast';
import { SCENARIO_LIBRARY_KEY, type AdminScenario } from './scenarioList';

export const SCENARIO_DELETED_MESSAGE = 'Scenario deleted.';
export const SCENARIO_DELETE_FAILED_MESSAGE =
  'The scenario could not be deleted. Check your connection and try again.';

interface DeleteScenarioDialogProps {
  /** The scenario of the row whose *Delete* was chosen. */
  scenario: Pick<AdminScenario, 'id' | 'subject'>;
  /** *Cancel* or `Esc`: close the dialog; nothing was sent. */
  onClose: () => void;
  /** 204: the scenario is gone; the toast is shown and the library is being read again. */
  onDeleted: () => void;
  /** 404: somebody else deleted the scenario first; the library is being read again. */
  onMissing: () => void;
}

/**
 * Confirmation before a scenario is deleted (SCR-08 dialog, FLOW-05 steps 7 and 8, FR-60,
 * AC-15.3). Render it only while a delete is being confirmed; it opens when it is mounted.
 *
 * Nothing is sent until *Delete scenario* is chosen. *Cancel* and `Esc` close the dialog
 * and delete nothing. 204: toast "Scenario deleted." and the table reloads. 404: the
 * caller shows "This scenario no longer exists." and the table reloads. Any other failure
 * stays in the dialog as an error, so the admin can try again or cancel.
 *
 * Accessibility (NFR-11): an `alertdialog` named by its title and described by its text,
 * which names the scenario by its subject. Focus starts on *Cancel*, the safe choice, is
 * kept inside the dialog by `Modal`, and returns to the control that opened it on close.
 * While the request runs both buttons stay focusable but are announced as unavailable, so
 * a second click or `Esc` cannot send a second request or hide the outcome.
 */
export function DeleteScenarioDialog({
  scenario,
  onClose,
  onDeleted,
  onMissing,
}: DeleteScenarioDialogProps) {
  const { api } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const cancelRef = useRef<HTMLButtonElement>(null);
  // `isPending` only changes with the next render; the ref also stops a second click before it.
  const sending = useRef(false);

  const reloadLibrary = () =>
    void queryClient.invalidateQueries({ queryKey: SCENARIO_LIBRARY_KEY });

  const { mutate, isPending, isError } = useMutation({
    mutationFn: () => api.request('adminDeleteScenario', { path: { scenarioId: scenario.id } }),
    onSuccess: () => {
      showToast(SCENARIO_DELETED_MESSAGE);
      reloadLibrary();
      onDeleted();
    },
    onSettled: () => {
      sending.current = false;
    },
    onError: (error) => {
      if (isApiError(error) && error.status === 404) {
        reloadLibrary();
        onMissing();
      }
    },
  });

  function close() {
    if (!sending.current) onClose();
  }

  function confirm() {
    if (sending.current) return;
    sending.current = true;
    mutate();
  }

  return (
    <Modal
      open
      role="alertdialog"
      title="Delete this scenario?"
      onClose={close}
      initialFocusRef={cancelRef}
      actions={
        <>
          <Button ref={cancelRef} aria-disabled={isPending} onClick={close}>
            Cancel
          </Button>
          <Button variant="danger" aria-disabled={isPending} onClick={confirm}>
            {isPending ? 'Deleting…' : 'Delete scenario'}
          </Button>
        </>
      }
    >
      <p>
        <strong>“{scenario.subject}”</strong> will be removed from the library. This cannot be
        undone.
      </p>
      {isError && !isPending ? (
        <Notice variant="error">{SCENARIO_DELETE_FAILED_MESSAGE}</Notice>
      ) : null}
    </Modal>
  );
}
