import { forwardRef, useId, useState } from 'react';
import { ChevronDown, CircleAlert, Eye, EyeOff, Search, X } from 'lucide-react';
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

/**
 * Radio cards for a small set of exclusive choices (delivery method, payment
 * method). Native radios in a fieldset/legend, so arrow keys move between
 * options and screen readers announce the group, the label and the description.
 * options: [{ value, label, description?, meta?, disabled? }].
 */
export function ChoiceGroup({ legend, hideLegend, name, value, options = [], onChange, error, hint, className }) {
  const generated = useId();
  const groupId = `choice-${generated}`;
  const hintId = hint ? `${groupId}-hint` : undefined;
  const errorId = error ? `${groupId}-error` : undefined;
  return (
    <fieldset className={cx('zd-choice', className)} aria-describedby={[hintId, errorId].filter(Boolean).join(' ') || undefined}
      aria-invalid={error ? true : undefined}>
      <legend className={cx('zd-label', hideLegend && 'zd-visually-hidden')}>{legend}</legend>
      {hint && <p className="zd-hint" id={hintId}>{hint}</p>}
      <div className="zd-choice__options">
        {options.map(option => {
          const id = `${groupId}-${option.value}`;
          return (
            <label key={option.value} className={cx('zd-choice__option', value === option.value && 'is-selected', option.disabled && 'is-disabled')} htmlFor={id}>
              <input id={id} type="radio" name={name} value={option.value} checked={value === option.value} disabled={option.disabled}
                onChange={() => onChange?.(option.value)} aria-describedby={option.description ? `${id}-description` : undefined} />
              <span className="zd-choice__body">
                <span className="zd-choice__label">{option.label}</span>
                {option.description && <span className="zd-choice__description" id={`${id}-description`}>{option.description}</span>}
              </span>
              {option.meta && <span className="zd-choice__meta">{option.meta}</span>}
            </label>
          );
        })}
      </div>
      {error && <p className="zd-error" id={errorId}><CircleAlert size={14} aria-hidden="true" />{error}</p>}
    </fieldset>
  );
}

/**
 * Password input with a show/hide toggle. The toggle never submits the form
 * and announces its state; autocomplete must be 'current-password' or
 * 'new-password' so password managers work.
 */
export const PasswordField = forwardRef(function PasswordField({ id, label = 'Password', hint, error, className, autoComplete = 'current-password', 'aria-describedby': extraDescribedBy, ...props }, ref) {
  const ids = useFieldIds(id, hint, error);
  const describedBy = [ids.describedBy, extraDescribedBy].filter(Boolean).join(' ') || undefined;
  const [visible, setVisible] = useState(false);
  return (
    <Field {...ids} label={label} hint={hint} error={error} className={className}>
      <div className="zd-password">
        <input ref={ref} id={ids.controlId} className="zd-input" type={visible ? 'text' : 'password'} autoComplete={autoComplete}
          autoCapitalize="off" spellCheck={false} aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...props} />
        <button type="button" className="zd-password__toggle" aria-pressed={visible} aria-controls={ids.controlId} onClick={() => setVisible(show => !show)}>
          {visible ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
          <span>{visible ? 'Hide' : 'Show'}</span><span className="zd-visually-hidden"> password</span>
        </button>
      </div>
    </Field>
  );
});

/**
 * Lists a form's errors after a failed submit, each linking to its field.
 * Receives focus (pass a ref) so keyboard and screen-reader users hear it first.
 * errors: { fieldId: message }; labels: { fieldId: label } keeps the order.
 */
export const ErrorSummary = forwardRef(function ErrorSummary({ title = 'Check the highlighted fields', errors = {}, labels = {}, className }, ref) {
  const entries = Object.keys(labels).filter(field => errors[field]).map(field => [field, errors[field]]);
  const extra = Object.entries(errors).filter(([field]) => !(field in labels));
  const all = [...entries, ...extra];
  if (!all.length) return null;
  return (
    <div ref={ref} className={cx('zd-error-summary', className)} role="alert" tabIndex={-1}>
      <p className="zd-error-summary__title"><CircleAlert size={18} aria-hidden="true" />{title}</p>
      <ul>
        {all.map(([field, message]) => (
          <li key={field}>
            <a href={`#${field}`} onClick={event => { event.preventDefault(); const target = document.getElementById(field); target?.focus(); target?.scrollIntoView({ block: 'center' }); }}>{message}</a>
          </li>
        ))}
      </ul>
    </div>
  );
});
