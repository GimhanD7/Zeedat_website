import { cx } from '../../utils/cx.js';

/**
 * Two parallel slanted strokes echoing the Z in the ZEEDAT logo. Decorative
 * (aria-hidden); size and position it with CSS. variant: 'outline' | 'solid'.
 */
export function DiagonalAccent({ variant = 'outline', animated = false, className, style }) {
  return (
    <svg className={cx('zd-diagonal', `zd-diagonal--${variant}`, animated && 'zd-diagonal--animated', className)} style={style}
      viewBox="0 0 160 240" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      <polygon className="zd-diagonal__stroke zd-diagonal__stroke--a" points="88,0 118,0 30,240 0,240" />
      <polygon className="zd-diagonal__stroke zd-diagonal__stroke--b" points="130,0 160,0 72,240 42,240" />
    </svg>
  );
}
