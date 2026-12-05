const COLUMNS = 12;

function clampColumns(value, name) {
  if (value === undefined || value === null) return undefined;
  if (!Number.isInteger(value) || value < 1 || value > COLUMNS) {
    throw new RangeError(`${name} must be an integer from 1 to ${COLUMNS}; received ${value}`);
  }
  return value;
}

/**
 * Converts responsive column spans into the CSS variables read by `.zd-col`.
 * `span` is the mobile value and also the fallback for larger breakpoints.
 */
export function gridColumnStyle({ span, md, lg, startMd, startLg } = {}) {
  const style = {};
  const entries = [
    ['--zd-span', clampColumns(span, 'span')],
    ['--zd-span-md', clampColumns(md, 'md')],
    ['--zd-span-lg', clampColumns(lg, 'lg')],
    ['--zd-start-md', clampColumns(startMd, 'startMd')],
    ['--zd-start-lg', clampColumns(startLg, 'startLg')],
  ];
  for (const [key, value] of entries) if (value !== undefined) style[key] = value;
  return style;
}

export const GRID_COLUMNS = COLUMNS;
