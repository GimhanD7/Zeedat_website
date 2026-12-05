import { homeHref } from '../../utils/routes.js';

/**
 * The original ZEEDAT logo, unmodified (square artwork on its own black field).
 * Size is set by CSS; never crop, recolour or redraw it.
 */
export default function Logo({ className = '' }) {
  return (
    <a className={`zd-logo ${className}`} href={homeHref()}>
      <img src="/logo/zeedat-original.png" alt="ZEEDAT home" width="2048" height="2048" decoding="async" />
    </a>
  );
}
