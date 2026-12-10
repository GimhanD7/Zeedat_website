import { useEffect, useState } from 'react';
import { Minus, Plus } from 'lucide-react';

const clamp = (value, max) => Math.min(Math.max(1, Math.floor(value) || 1), max);

/**
 * Stepper with a typed field. The value is always a whole number from 1 to `max`.
 * `name` (e.g. the product name) is added to the accessible labels when
 * several steppers share a page; `className` adds a variant such as 'pd-quantity--compact'.
 */
export default function QuantitySelector({ id, value, max, onChange, disabled = false, name, className }) {
  const suffix = name ? <span className="zd-visually-hidden"> for {name}</span> : null;
  const [draft, setDraft] = useState(String(value));
  useEffect(() => { setDraft(String(value)); }, [value]);
  const commit = () => { const next = clamp(Number(draft), max); onChange(next); setDraft(String(next)); };

  return (
    <div className={className ? `pd-quantity ${className}` : 'pd-quantity'}>
      <label className="pd-quantity__label" htmlFor={id}>Quantity{suffix}</label>
      <div className="pd-quantity__control">
        <button type="button" className="pd-quantity__step" aria-label={name ? `Decrease quantity for ${name}` : 'Decrease quantity'} aria-controls={id}
          disabled={disabled || value <= 1} onClick={() => onChange(clamp(value - 1, max))}><Minus size={16} aria-hidden="true" /></button>
        <input id={id} className="pd-quantity__input" type="number" inputMode="numeric" min={1} max={max} step={1}
          value={draft} disabled={disabled} aria-describedby={`${id}-hint`}
          onChange={event => setDraft(event.target.value)} onBlur={commit}
          onKeyDown={event => { if (event.key === 'Enter') commit(); }} />
        <button type="button" className="pd-quantity__step" aria-label={name ? `Increase quantity for ${name}` : 'Increase quantity'} aria-controls={id}
          disabled={disabled || value >= max} onClick={() => onChange(clamp(value + 1, max))}><Plus size={16} aria-hidden="true" /></button>
      </div>
      <p className="zd-visually-hidden" id={`${id}-hint`}>Up to {max} per order line.</p>
    </div>
  );
}
