import { useId, useState } from 'react';
import { CircleAlert } from 'lucide-react';
import { Button, Modal } from '../../components/ui/index.js';

/**
 * Confirmation for a sensitive action, with optional fields (a reason, an
 * amount). `onConfirm` does the work: the dialog stays open and busy until it
 * finishes, closes on success, and shows an ApiError's message and field
 * errors otherwise. `children` may be a function receiving { errors }.
 * The buttons name the action; `danger` marks one that is hard to undo.
 */
export default function ActionDialog({ open, ...props }) {
  return open ? <OpenDialog {...props} /> : null;
}

function OpenDialog({ onClose, title, confirmLabel, cancelLabel = 'Go back', danger = false, size = 'sm', onConfirm, children }) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState({ message: null, errors: {} });
  const formId = useId();
  async function submit(event) {
    event.preventDefault();
    event.stopPropagation();
    if (busy) return;
    const form = event.currentTarget;
    setBusy(true);
    setFailure({ message: null, errors: {} });
    try {
      await onConfirm();
      onClose();
    } catch (error) {
      setFailure({ message: error.message, errors: error.fields || {} });
      setBusy(false);
      requestAnimationFrame(() => (form.querySelector('[aria-invalid="true"]:not(fieldset)') || form.querySelector('[data-failure]'))?.focus());
    }
  }
  return (
    <Modal open onClose={busy ? () => {} : onClose} size={size} title={title}
      footer={<><Button variant="outline" onClick={onClose} disabled={busy}>{cancelLabel}</Button><Button type="submit" form={formId} className={danger ? 'ad-danger' : undefined} loading={busy}>{confirmLabel}</Button></>}>
      <form id={formId} className="ad-form" onSubmit={submit} noValidate>
        {failure.message && <p className="ad-failure" role="alert" tabIndex={-1} data-failure><CircleAlert size={16} aria-hidden="true" />{failure.message}</p>}
        {typeof children === 'function' ? children({ errors: failure.errors }) : children}
      </form>
    </Modal>
  );
}
