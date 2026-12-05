import { forwardRef, useId } from 'react';
import { ChevronDown, CircleAlert, Search, X } from 'lucide-react';
import { cx } from '../../utils/cx.js';
import { IconButton } from './Button.jsx';

/** Shared label / hint / error wiring so every control is announced consistently. */
function useFieldIds(id, hint, error) {
  const generated = useId();
  const controlId = id || `field-${generated}`;
  const hintId = hint ? `${controlId}-hint` : undefined;
  const errorId = error ? `${controlId}-error` : undefined;
  return { controlId, hintId, errorId, describedBy: [hintId, errorId].filter(Boolean).join(' ') || undefined };
}

function Field({ controlId, label, hideLabel, optional, hint, hintId, error, errorId, className, children }) {
  return (
    <div className={cx('zd-field', className)}>
      <label className={cx('zd-label', hideLabel && 'zd-visually-hidden')} htmlFor={controlId}>
        {label}{optional && <span className="zd-label__optional"> (optional)</span>}
      </label>
      {children}
      {hint && <p className="zd-hint" id={hintId}>{hint}</p>}
      {error && <p className="zd-error" id={errorId}><CircleAlert size={14} aria-hidden="true" />{error}</p>}
    </div>
  );
}

export const TextField = forwardRef(function TextField({ id, label, hideLabel, optional, hint, error, className, type = 'text', ...props }, ref) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Field {...ids} label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} className={className}>
      <input ref={ref} id={ids.controlId} type={type} className="zd-input" aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy} {...props} />
    </Field>
  );
});

export const TextArea = forwardRef(function TextArea({ id, label, hideLabel, optional, hint, error, className, ...props }, ref) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Field {...ids} label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} className={className}>
      <textarea ref={ref} id={ids.controlId} className="zd-textarea" aria-invalid={error ? true : undefined}
        aria-describedby={ids.describedBy} {...props} />
    </Field>
  );
});

/** Native <select> for full keyboard, screen-reader and mobile picker support. */
export const Select = forwardRef(function Select({ id, label, hideLabel, optional, hint, error, options = [], placeholder, className, ...props }, ref) {
  const ids = useFieldIds(id, hint, error);
  return (
    <Field {...ids} label={label} hideLabel={hideLabel} optional={optional} hint={hint} error={error} className={className}>
      <div className="zd-select-wrap">
        <select ref={ref} id={ids.controlId} className="zd-select" aria-invalid={error ? true : undefined}
          aria-describedby={ids.describedBy} {...props}>
          {placeholder && <option value="" disabled={!optional}>{placeholder}</option>}
          {options.map(option => {
            const { value, label: text, disabled } = typeof option === 'string' ? { value: option, label: option } : option;
            return <option key={value} value={value} disabled={disabled}>{text}</option>;
          })}
        </select>
        <ChevronDown className="zd-select-wrap__icon" size={18} aria-hidden="true" />
      </div>
    </Field>
  );
});

/**
 * Search input inside a role="search" landmark. Controlled: pass value and
 * onChange(value). The clear button returns focus to the input.
 */
export const SearchField = forwardRef(function SearchField({
  id, label = 'Search', hideLabel = true, value = '', onChange, onSubmit, size = 'md',
  placeholder = 'Search products', className, ...props
}, ref) {
  const ids = useFieldIds(id);
  function submit(event) {
    event.preventDefault();
    onSubmit?.(value.trim());
  }
  return (
    <form role="search" className={className} onSubmit={submit}>
      <Field {...ids} label={label} hideLabel={hideLabel}>
        <div className={cx('zd-search', size === 'lg' && 'zd-search--lg')}>
          <Search className="zd-search__icon" size={18} aria-hidden="true" />
          <input ref={ref} id={ids.controlId} type="search" className="zd-input" value={value} placeholder={placeholder}
            autoComplete="off" enterKeyHint="search" onChange={event => onChange?.(event.target.value)}
            onKeyDown={event => { if (event.key === 'Escape' && value) { event.preventDefault(); onChange?.(''); } }} {...props} />
          {value && <IconButton className="zd-search__clear" label="Clear search" icon={<X size={18} />}
            onClick={event => { onChange?.(''); event.currentTarget.closest('.zd-search')?.querySelector('input')?.focus(); }} />}
        </div>
      </Field>
    </form>
  );
});

export const Checkbox = forwardRef(function Checkbox({ id, label, className, ...props }, ref) {
  const generated = useId();
  const controlId = id || `check-${generated}`;
  return (
    <label className={cx('zd-check', className)} htmlFor={controlId}>
      <input ref={ref} id={controlId} type="checkbox" {...props} />
      <span>{label}</span>
    </label>
  );
});
