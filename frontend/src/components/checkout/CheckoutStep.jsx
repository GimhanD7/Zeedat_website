import { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';
import { cx } from '../../utils/cx.js';

/**
 * One checkout step. Only the current step shows its form; finished steps
 * show a short summary with Edit; later steps show their title only.
 * The heading takes focus when the step opens (focusOnOpen), so keyboard
 * and screen-reader users continue where the new content starts.
 */
export default function CheckoutStep({ id, number, title, state, summary, onEdit, focusOnOpen = true, children }) {
  const headingRef = useRef(null);
  const wasCurrent = useRef(state === 'current');
  useEffect(() => {
    if (state === 'current' && !wasCurrent.current && focusOnOpen) {
      headingRef.current?.focus({ preventScroll: true });
      headingRef.current?.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
    }
    wasCurrent.current = state === 'current';
  }, [state, focusOnOpen]);

  return (
    <section className={cx('ck-step', `is-${state}`)} aria-labelledby={`${id}-title`}>
      <header className="ck-step__head">
        <span className="ck-step__number" aria-hidden="true">{state === 'done' ? <Check size={16} /> : number}</span>
        <h2 className="ck-step__title" id={`${id}-title`} ref={headingRef} tabIndex={-1}>
          {title}
          <span className="zd-visually-hidden">{state === 'done' ? ', completed' : state === 'upcoming' ? ', not started' : ''}</span>
        </h2>
        {state === 'done' && onEdit && (
          <button type="button" className="ck-link-button ck-step__edit" onClick={onEdit}>Edit<span className="zd-visually-hidden"> {title.toLowerCase()}</span></button>
        )}
      </header>
      {state === 'done' && summary && <div className="ck-step__summary">{summary}</div>}
      {state === 'current' && <div className="ck-step__body">{children}</div>}
    </section>
  );
}
