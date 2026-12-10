import { formatShortDateTime } from '../../utils/dates.js';
import { cx } from '../../utils/cx.js';

/** History, newest first. entries: [{ status, at, by, note }]; labelOf names a status. */
export default function Timeline({ entries, labelOf }) {
  return (
    <ol className="ad-timeline">
      {[...entries].reverse().map((entry, index) => (
        <li key={`${entry.status}-${entry.at}-${index}`} className={cx(index === 0 && 'is-latest', entry.status === 'cancelled' && 'is-cancelled')}>
          <p><strong>{labelOf(entry.status)}</strong></p>
          {entry.note && <p>{entry.note}</p>}
          <p className="ad-muted">{entry.by} · <time dateTime={entry.at}>{formatShortDateTime(entry.at)}</time></p>
        </li>
      ))}
    </ol>
  );
}
