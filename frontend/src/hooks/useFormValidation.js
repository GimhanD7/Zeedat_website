import { useRef, useState } from 'react';
import { hasErrors } from '../utils/validation.js';

/**
 * Client-side form validation with meaningful messages.
 * - Errors appear after the first submit, then update as the user types.
 * - Server field errors (ApiError.fields) are shown until that field changes.
 * - On a failed submit the ErrorSummary (summaryRef) receives focus.
 * `check()` returns { field: message } for the current values.
 */
export default function useFormValidation(check) {
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState({});
  const summaryRef = useRef(null);
  const errors = { ...(submitted ? check() : {}), ...serverErrors };

  const focusSummary = () => requestAnimationFrame(() => summaryRef.current?.focus());

  return {
    errors,
    summaryRef,
    /** Validates; returns true when the form can be sent. */
    validateAll() {
      setSubmitted(true);
      setServerErrors({});
      if (hasErrors(check())) { focusSummary(); return false; }
      return true;
    },
    /** Shows errors returned by the server (ApiError.fields). */
    showServerErrors(fields = {}) {
      setServerErrors(fields);
      if (hasErrors(fields)) focusSummary();
    },
    /** Call from onChange so a server error disappears once the field is edited. */
    clearServerError(field) {
      setServerErrors(current => {
        if (!(field in current)) return current;
        const next = { ...current };
        delete next[field];
        return next;
      });
    },
    reset() { setSubmitted(false); setServerErrors({}); },
  };
}
