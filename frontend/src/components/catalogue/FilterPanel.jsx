import { useEffect, useId, useState } from 'react';
import { Button, Checkbox, TextField } from '../ui/index.js';
import { formatPrice } from '../../utils/formatPrice.js';

const SHOW_LIMIT = 6;

/** One collapsible group of checkbox options with result counts. */
function FilterGroup({ title, note, options, onToggle, defaultOpen = true }) {
  const [expanded, setExpanded] = useState(false);
  const selected = options.filter(option => option.selected).length;
  const visible = expanded ? options : options.slice(0, SHOW_LIMIT);
  const hidden = options.length - visible.length;
  return (
    <details className="ct-filter" open={defaultOpen || selected > 0 || undefined}>
      <summary>
        <span>{title}</span>
        {selected > 0 && <span className="ct-filter__count">{selected}<span className="zd-visually-hidden"> selected</span></span>}
      </summary>
      <fieldset className="ct-filter__body">
        <legend className="zd-visually-hidden">{title}</legend>
        {note && <p className="ct-filter__note">{note}</p>}
        <ul className="ct-filter__options">
          {visible.map(option => (
            <li key={option.value}>
              <Checkbox checked={option.selected} disabled={!option.selected && option.count === 0} onChange={() => onToggle(option.value)}
                label={<span className="ct-option"><span>{option.label}</span><span className="ct-option__count">{option.count}<span className="zd-visually-hidden"> products</span></span></span>} />
            </li>
          ))}
        </ul>
        {(hidden > 0 || expanded) && options.length > SHOW_LIMIT && (
          <button type="button" className="zd-link zd-small ct-filter__more" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>
            {expanded ? 'Show fewer' : `Show all ${options.length}`}
          </button>
        )}
      </fieldset>
    </details>
  );
}

const digits = value => value.replace(/[\s,]/g, '');

/** Minimum / maximum price form. Applies on submit so typing does not refetch on every key. */
function PriceFilter({ minPrice, maxPrice, range, currency, onApply }) {
  const [min, setMin] = useState(minPrice ?? '');
  const [max, setMax] = useState(maxPrice ?? '');
  const [error, setError] = useState(null);
  const messageId = useId();
  useEffect(() => { setMin(minPrice ?? ''); setMax(maxPrice ?? ''); setError(null); }, [minPrice, maxPrice]);

  const active = minPrice !== null || maxPrice !== null;

  function submit(event) {
    event.preventDefault();
    const rawMin = digits(String(min));
    const rawMax = digits(String(max));
    if ((rawMin && !/^\d+$/.test(rawMin)) || (rawMax && !/^\d+$/.test(rawMax))) {
      setError('Enter whole numbers only, for example 50000.');
      return;
    }
    const low = rawMin ? Number(rawMin) : null;
    const high = rawMax ? Number(rawMax) : null;
    if (low !== null && high !== null && low > high) {
      setError('The minimum price must not be higher than the maximum.');
      return;
    }
    setError(null);
    onApply(low, high);
  }

  const hint = range ? `Sample prices here run from ${formatPrice(range.min, currency)} to ${formatPrice(range.max, currency)}.` : undefined;
  return (
    <details className="ct-filter" open>
      <summary>
        <span>Price</span>
        {active && <span className="ct-filter__count">1<span className="zd-visually-hidden"> selected</span></span>}
      </summary>
      <form className="ct-filter__body ct-price" onSubmit={submit} noValidate aria-label="Price range">
        <div className="ct-price__fields">
          <TextField label={`Min (${currency})`} inputMode="numeric" autoComplete="off" value={min} placeholder={range ? String(range.min) : '0'}
            onChange={event => setMin(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={messageId} />
          <TextField label={`Max (${currency})`} inputMode="numeric" autoComplete="off" value={max} placeholder={range ? String(range.max) : ''}
            onChange={event => setMax(event.target.value)} aria-invalid={error ? true : undefined} aria-describedby={messageId} />
        </div>
        {error ? <p className="zd-error" id={messageId} role="alert">{error}</p> : <p className="zd-hint" id={messageId}>{hint}</p>}
        <div className="ct-price__actions">
          <Button type="submit" size="sm" variant="secondary">Apply price</Button>
          {active && <button type="button" className="zd-link zd-small" onClick={() => onApply(null, null)}>Clear price</button>}
        </div>
      </form>
    </details>
  );
}

/**
 * Filter controls for the catalogue sidebar and the mobile drawer.
 * `facets` come from the catalogue response; selections come from the URL state.
 */
export default function FilterPanel({ facets, state, currency, onToggle, onPrice, brandNote }) {
  if (!facets) return null;
  return (
    <div className="ct-filters">
      {facets.brands.length > 0 && <FilterGroup title="Brand" note={brandNote} options={facets.brands} onToggle={value => onToggle('brands', value)} />}
      <PriceFilter minPrice={state.minPrice} maxPrice={state.maxPrice} range={facets.price} currency={currency} onApply={onPrice} />
      {facets.availability.length > 0 && <FilterGroup title="Availability" options={facets.availability} onToggle={value => onToggle('availability', value)} />}
      {facets.specs.map((facet, index) => (
        <FilterGroup key={facet.key} title={facet.label} options={facet.options} defaultOpen={index < 3} onToggle={value => onToggle(facet.key, value)} />
      ))}
    </div>
  );
}
