import { Check, Circle, X } from 'lucide-react';
import { Button, ErrorState, Skeleton } from '../ui/index.js';
import { cx } from '../../utils/cx.js';

// Always Sri Lanka time, wherever the customer is.
const timeZone = 'Asia/Colombo';
const dateTime = new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium', timeStyle: 'short', timeZone });
const dateOnly = new Intl.DateTimeFormat('en-LK', { dateStyle: 'medium', timeZone });
export const formatDateTime = iso => (iso ? dateTime.format(new Date(iso)) : null);
export const formatDate = iso => (iso ? dateOnly.format(new Date(iso)) : null);

/** Status label with a shape cue (not colour alone): done, in progress or cancelled. */
export function StatusBadge({ status, label }) {
  const tone = status === 'cancelled' ? 'cancelled' : ['delivered', 'collected', 'completed'].includes(status) ? 'done' : 'active';
  return <span className={cx('ac-status', `ac-status--${tone}`)}>{label}</span>;
}

/**
 * Vertical progress timeline (orders and repairs) as an ordered list. Each
 * step states its progress in text for screen readers; the current step is
 * marked with aria-current="step".
 */
export function ProgressTimeline({ steps, label }) {
  const stateText = { done: 'Completed', current: 'Current step', upcoming: 'Not yet', cancelled: 'Cancelled' };
  return (
    <ol className="ac-timeline" aria-label={label}>
      {steps.map(step => (
        <li key={step.id} className={cx('ac-timeline__step', `is-${step.state}`)} aria-current={step.state === 'current' ? 'step' : undefined}>
          <span className="ac-timeline__marker" aria-hidden="true">
            {step.state === 'done' ? <Check size={14} /> : step.state === 'cancelled' ? <X size={14} /> : <Circle size={10} />}
          </span>
          <div className="ac-timeline__body">
            <p className="ac-timeline__label">{step.label}<span className="zd-visually-hidden">: {stateText[step.state]}</span></p>
            {step.at && <p className="ac-timeline__time"><time dateTime={step.at}>{formatDateTime(step.at)}</time></p>}
            {step.note && <p className="ac-timeline__note">{step.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Live checklist for new passwords (mirrors rules.newPassword). */
export function PasswordChecklist({ password, id }) {
  const checks = [
    { ok: password.length >= 10, text: 'At least 10 characters' },
    { ok: /[A-Za-z]/.test(password) && /\d/.test(password), text: 'Letters and numbers' },
  ];
  return (
    <ul className="ac-checklist" id={id} aria-label="Password requirements">
      {checks.map(check => (
        <li key={check.text} className={check.ok ? 'is-met' : undefined}>
          {check.ok ? <Check size={14} aria-hidden="true" /> : <Circle size={10} aria-hidden="true" />}
          {check.text}<span className="zd-visually-hidden">{check.ok ? ': met' : ': not met yet'}</span>
        </li>
      ))}
    </ul>
  );
}

/** Loading and error wrapper for account data. */
export function AsyncSection({ state, label, children, skeleton = 3 }) {
  if (state.status === 'loading' && !state.data) {
    return (
      <div className="ac-skeleton" aria-busy="true">
        <p className="zd-visually-hidden" role="status">Loading {label}…</p>
        {Array.from({ length: skeleton }, (_, index) => <Skeleton key={index} height="5.5rem" />)}
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <ErrorState title={`We couldn’t load your ${label}`} actions={<Button onClick={state.reload}>Try again</Button>}>
        {state.error?.message || 'Check your connection and try again.'}
      </ErrorState>
    );
  }
  return children(state.data);
}
