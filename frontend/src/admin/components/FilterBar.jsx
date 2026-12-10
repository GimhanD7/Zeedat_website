import { useState } from 'react';
import { CalendarRange } from 'lucide-react';
import { Button, TextField } from '../../components/ui/index.js';
import { cx } from '../../utils/cx.js';
import { todayInSriLanka } from '../../utils/dates.js';
import { formatSpan, RANGE_PRESETS, validateRange } from '../../utils/dateRange.js';

/**
 * One row of filters above everything it applies to. `children` are the
 * controls, `actions` sit at the end, `summary` says what is being shown.
 */
export default function FilterBar({ label = 'Filters', summary, actions, children }) {
  return (
    <section className="ad-filters" aria-label={label}>
      <div className="ad-filters__row">
        {children}
        {actions && <div className="ad-filters__actions">{actions}</div>}
      </div>
      {summary && <p className="ad-filters__summary" role="status">{summary}</p>}
    </section>
  );
}

/** Preset buttons plus a custom from/to form. `value` is a range from utils/dateRange.js. */
export function DateRangeFilter({ value, onPreset, onCustom }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ from: value.from, to: value.to });
  const [errors, setErrors] = useState({});
  const today = todayInSriLanka();

  function open() {
    setDraft({ from: value.from, to: value.to });
    setErrors({});
    setEditing(show => !show);
  }
  function submit(event) {
    event.preventDefault();
    const found = validateRange(draft.from, draft.to, today);
    setErrors(found);
    const first = Object.keys(found)[0];
    if (first) { document.getElementById(`range-${first}`)?.focus(); return; }
    onCustom(draft);
    setEditing(false);
    document.getElementById('range-custom')?.focus();
  }
  const field = name => ({
    id: `range-${name}`, type: 'date', max: today, value: draft[name], error: errors[name],
    onChange: event => setDraft(current => ({ ...current, [name]: event.target.value })),
  });

  return (
    <div className="ad-range">
      <div className="ad-segments" role="group" aria-label="Date range">
        {RANGE_PRESETS.map(preset => (
          <button key={preset.id} type="button" className="ad-segments__item" aria-pressed={value.preset === preset.id} onClick={() => { setEditing(false); onPreset(preset.id); }}>{preset.label}</button>
        ))}
        <button id="range-custom" type="button" className={cx('ad-segments__item', value.preset === 'custom' && 'is-custom')} aria-pressed={value.preset === 'custom'} aria-expanded={editing} aria-controls="range-form" onClick={open}>
          <CalendarRange size={15} aria-hidden="true" />{value.preset === 'custom' ? formatSpan(value.from, value.to) : 'Custom'}
        </button>
      </div>
      <form id="range-form" className="ad-range__form" hidden={!editing} onSubmit={submit} noValidate
        onKeyDown={event => { if (event.key === 'Escape') { setEditing(false); document.getElementById('range-custom')?.focus(); } }}>
        <TextField label="From" {...field('from')} />
        <TextField label="To" {...field('to')} />
        <Button type="submit" size="sm" variant="secondary">Apply dates</Button>
      </form>
    </div>
  );
}
