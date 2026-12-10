import { useState } from 'react';
import useElementSize from '../hooks/useElementSize.js';
import { formatCompact, niceTicks } from '../../utils/chartScale.js';

const MARGIN = { top: 12, right: 14, bottom: 26, left: 46 };
const LABEL_SPACE = 58;

function columnPath(x, y, width, bottom) {
  const radius = Math.min(4, width / 2, bottom - y);
  return `M${x},${bottom}V${y + radius}Q${x},${y} ${x + radius},${y}H${x + width - radius}Q${x + width},${y} ${x + width},${y + radius}V${bottom}Z`;
}

/**
 * Change over time, drawn as a line (with the previous period behind it) or
 * as columns. Hover, or focus and use the arrow keys, to read each point.
 *
 * points: [{ tick, label, current, previousLabel, previous }]; null = not yet.
 * It fills its panel's height, and is never shorter than `minHeight`.
 * format: value -> text for the tooltip. integer: whole-number axis.
 */
export default function TrendChart({ label, points, kind = 'line', compare = true, format = String, integer = false, minHeight = 260 }) {
  const [ref, { width, height }] = useElementSize();
  const [active, setActive] = useState(null);
  const innerWidth = Math.max(0, width - MARGIN.left - MARGIN.right);
  const innerHeight = height - MARGIN.top - MARGIN.bottom;
  const bottom = MARGIN.top + innerHeight;
  const ticks = niceTicks(Math.max(...points.map(point => Math.max(point.current ?? 0, compare ? point.previous ?? 0 : 0))), 4, { integer });
  const top = ticks.at(-1);
  const band = innerWidth / points.length;
  const x = index => MARGIN.left + band * (index + 0.5);
  const y = value => bottom - (value / top) * innerHeight;
  const every = Math.max(1, Math.ceil(LABEL_SPACE / (band || 1)));
  const known = points.map((point, index) => ({ ...point, index })).filter(point => point.current !== null);
  const line = key => known.map((point, index) => `${index ? 'L' : 'M'}${x(point.index).toFixed(1)},${y(point[key]).toFixed(1)}`).join('');
  const last = known.at(-1);
  const index = active === null ? null : Math.min(active, points.length - 1);
  const point = index === null ? null : points[index];
  const describe = item => (item.current === null ? `${item.label}: not yet` : `${item.label}: ${format(item.current)}${compare ? `. Before, ${item.previousLabel}: ${format(item.previous)}` : ''}`);

  function onKeyDown(event) {
    const steps = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 };
    const next = event.key in steps ? (index ?? points.length - 1) + steps[event.key] : event.key === 'Home' ? 0 : event.key === 'End' ? points.length - 1 : null;
    if (event.key === 'Escape') setActive(null);
    if (next === null) return;
    event.preventDefault();
    setActive(Math.max(0, Math.min(points.length - 1, next)));
  }
  const onPointer = event => {
    const offset = event.clientX - event.currentTarget.getBoundingClientRect().left - MARGIN.left;
    setActive(Math.max(0, Math.min(points.length - 1, Math.floor(offset / band))));
  };

  const current = index ?? points.length - 1;
  return (
    <div ref={ref} className="ad-chart" style={{ minHeight }} role="slider" tabIndex={0} aria-label={`${label}. Use the arrow keys to read each point.`}
      aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={current + 1} aria-valuetext={describe(points[current])}
      onKeyDown={onKeyDown} onFocus={event => { if (event.currentTarget.matches(':focus-visible')) setActive(last?.index ?? 0); }} onBlur={() => setActive(null)}
      onPointerMove={onPointer} onPointerDown={onPointer} onPointerLeave={() => setActive(null)}>
      {width > 0 && (
        <svg width={width} height={height} aria-hidden="true" focusable="false">
          {ticks.map(tick => (
            <g key={tick}>
              <line className={tick === 0 ? 'ad-chart__axis' : 'ad-chart__grid'} x1={MARGIN.left} x2={width - MARGIN.right} y1={y(tick)} y2={y(tick)} />
              <text className="ad-chart__tick" x={MARGIN.left - 8} y={y(tick)} dy="0.32em" textAnchor="end">{formatCompact(tick)}</text>
            </g>
          ))}
          {points.map((item, position) => (position % every === 0 && <text key={item.label} className="ad-chart__tick" x={x(position)} y={height - 8} textAnchor="middle">{item.tick}</text>))}
          {kind === 'column' ? (
            <>
              {point && <rect className="ad-chart__band" x={MARGIN.left + band * index} y={MARGIN.top} width={band} height={innerHeight} />}
              {known.filter(item => item.current > 0).map(item => {
                const columnWidth = Math.max(1, Math.min(24, band - 2));
                return <path key={item.label} className="ad-chart__column" d={columnPath(x(item.index) - columnWidth / 2, y(item.current), columnWidth, bottom)} />;
              })}
            </>
          ) : (
            <>
              {known.length > 1 && <path className="ad-chart__area" d={`${line('current')}L${x(last.index)},${bottom}L${x(known[0].index)},${bottom}Z`} />}
              {compare && <path className="ad-chart__line ad-chart__line--previous" d={line('previous')} />}
              <path className="ad-chart__line" d={line('current')} />
              {point && <line className="ad-chart__crosshair" x1={x(index)} x2={x(index)} y1={MARGIN.top} y2={bottom} />}
              {compare && point?.current != null && <circle className="ad-chart__dot ad-chart__dot--previous" cx={x(index)} cy={y(point.previous)} r="4" />}
              {(point ? point.current !== null : last) && <circle className="ad-chart__dot" cx={x(point ? index : last.index)} cy={y(point ? point.current : last.current)} r="4.5" />}
            </>
          )}
        </svg>
      )}
      {point && (
        <div className="ad-tooltip" aria-hidden="true" data-side={x(index) > width / 2 ? 'left' : 'right'} style={{ left: x(index) }}>
          {point.current === null ? <p>Not yet</p> : (
            <>
              <p><span className="ad-legend__key ad-legend__key--current" /><strong>{format(point.current)}</strong><span>{point.label}</span></p>
              {compare && <p><span className="ad-legend__key ad-legend__key--previous" /><strong>{format(point.previous)}</strong><span>{point.previousLabel}</span></p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}
