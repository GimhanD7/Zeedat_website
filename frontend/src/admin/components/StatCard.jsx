import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cx } from '../../utils/cx.js';
import { percentChange } from '../../utils/chartScale.js';

/** Direction and size of a change. Stated neutrally: more is not always better (repairs, for example). */
function Delta({ value, previous, compareLabel }) {
  const change = percentChange(value, previous);
  if (change === null) return <p className="ad-stat__delta">No earlier figure to compare with</p>;
  const rounded = Math.round(change * 10) / 10;
  const Icon = rounded > 0 ? ArrowUpRight : rounded < 0 ? ArrowDownRight : Minus;
  return (
    <p className="ad-stat__delta">
      <span className="ad-stat__change"><Icon size={14} aria-hidden="true" /><span className="zd-visually-hidden">{rounded > 0 ? 'Up ' : rounded < 0 ? 'Down ' : 'No change, '}</span>{Math.abs(rounded)}%</span> {compareLabel}
    </p>
  );
}

/**
 * One headline number. `value` is already formatted; pass `current` and
 * `previous` (raw numbers) with `compareLabel` to show the change.
 * `accent` marks the main figure of a row; use it once.
 */
export default function StatCard({ label, value, note, current, previous, compareLabel, accent = false, icon }) {
  return (
    <div className={cx('ad-card ad-stat', accent && 'ad-stat--accent')}>
      <p className="ad-stat__label">{label}{icon && <span className="ad-stat__icon" aria-hidden="true">{icon}</span>}</p>
      <p className="ad-stat__value">{value ?? 'No data'}</p>
      {compareLabel && <Delta value={current} previous={previous} compareLabel={compareLabel} />}
      {note && <p className="ad-stat__note">{note}</p>}
    </div>
  );
}
