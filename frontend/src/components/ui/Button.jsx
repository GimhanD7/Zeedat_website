import { forwardRef } from 'react';
import { LoaderCircle } from 'lucide-react';
import { cx } from '../../utils/cx.js';

const variants = ['primary', 'secondary', 'outline', 'ghost'];
const sizes = ['sm', 'md', 'lg'];

/**
 * Primary (yellow) is the main action per view. Renders an <a> when `href` is
 * given. `loading` keeps the button's width and announces busy state.
 */
export const Button = forwardRef(function Button({
  variant = 'primary', size = 'md', block = false, loading = false, disabled = false,
  iconStart, iconEnd, href, type = 'button', className, children, onClick, ...props
}, ref) {
  const classes = cx(
    'zd-button',
    variants.includes(variant) && variant !== 'primary' && `zd-button--${variant}`,
    sizes.includes(size) && size !== 'md' && `zd-button--${size}`,
    block && 'zd-button--block',
    className,
  );
  const content = <>
    {loading && <LoaderCircle className="zd-button__spinner zd-spin" size={18} aria-hidden="true" />}
    <span className="zd-button__label zd-cluster" style={{ '--zd-gap': 'var(--space-2)', flexWrap: 'nowrap' }}>
      {iconStart}{children}{iconEnd}
    </span>
  </>;

  if (href) {
    const inactive = disabled || loading;
    return <a ref={ref} className={classes} href={inactive ? undefined : href} aria-disabled={inactive || undefined}
      aria-busy={loading || undefined} role={inactive ? 'link' : undefined} {...props}>{content}</a>;
  }
  return <button ref={ref} type={type} className={classes} disabled={disabled} aria-busy={loading || undefined}
    onClick={loading ? undefined : onClick} {...props}>{content}</button>;
});

/** Icon-only button. `label` is required and becomes the accessible name. */
export const IconButton = forwardRef(function IconButton({ label, icon, outline = false, type = 'button', className, ...props }, ref) {
  if (!label) throw new Error('IconButton requires a label for screen readers.');
  return <button ref={ref} type={type} className={cx('zd-icon-button', outline && 'zd-icon-button--outline', className)}
    aria-label={label} title={label} {...props}>{icon}</button>;
});
