import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';
import { cx } from '../../utils/cx.js';
import { IconButton } from './Button.jsx';

/**
 * Drives a native <dialog> with showModal(): the browser supplies focus
 * containment, Escape handling, the inert background and the top layer.
 * Adds body scroll locking and focus restoration to the opener.
 */
function useNativeDialog(open, onClose) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return undefined;
    const opener = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    if (!dialog.open) dialog.showModal();
    document.body.style.overflow = 'hidden';
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);

  const handlers = {
    onCancel: event => { event.preventDefault(); onClose(); },
    // A click whose target is the <dialog> itself landed on the backdrop.
    onClick: event => { if (event.target === ref.current) onClose(); },
  };
  return { ref, handlers };
}

function OverlayFrame({ kind, open, onClose, title, description, footer, closeLabel, className, children, size }) {
  const { ref, handlers } = useNativeDialog(open, onClose);
  const titleId = useId();
  const descriptionId = useId();
  if (!open) return null;
  return (
    <dialog ref={ref} className={cx('zd-overlay', 'zd-tone-light', `zd-${kind}`, size && `zd-${kind}--${size}`, className)}
      aria-labelledby={titleId} aria-describedby={description ? descriptionId : undefined} {...handlers}>
      <header className="zd-overlay__header">
        <div>
          <h2 className="zd-overlay__title" id={titleId}>{title}</h2>
          {description && <p className="zd-overlay__description" id={descriptionId}>{description}</p>}
        </div>
        <IconButton className="zd-overlay__close" label={closeLabel} icon={<X size={20} />} onClick={onClose} />
      </header>
      <div className="zd-overlay__body">{children}</div>
      {footer && <footer className="zd-overlay__footer">{footer}</footer>}
    </dialog>
  );
}

/** Centred dialog (bottom sheet on phones). size: 'sm' | 'md' | 'lg'. */
export function Modal({ size, closeLabel = 'Close dialog', ...props }) {
  return <OverlayFrame kind="modal" size={size === 'md' ? undefined : size} closeLabel={closeLabel} {...props} />;
}

/** Edge panel for carts, filters and navigation. side: 'right' | 'left' | 'full' (whole viewport, e.g. mobile search). */
export function Drawer({ side = 'right', closeLabel = 'Close panel', ...props }) {
  return <OverlayFrame kind="drawer" size={side === 'left' || side === 'full' ? side : undefined} closeLabel={closeLabel} {...props} />;
}
