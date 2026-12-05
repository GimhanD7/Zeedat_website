import { useEffect, useRef, useState } from 'react';
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';
import { useToastStore } from '../../store/toastStore.js';
import { IconButton } from './Button.jsx';

const icons = { success: CircleCheck, error: TriangleAlert, info: Info };

function ToastItem({ toast, onDismiss }) {
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.duration);
  const startedAt = useRef(0);

  useEffect(() => {
    if (!toast.duration || paused) return undefined;
    startedAt.current = Date.now();
    const timer = setTimeout(() => onDismiss(toast.id), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current -= Date.now() - startedAt.current;
    };
  }, [paused, toast.duration, toast.id, onDismiss]);

  const Icon = icons[toast.variant];
  // Errors interrupt (role="alert"); others wait politely (role="status").
  return (
    <li className={`zd-toast zd-toast--${toast.variant}`} role={toast.variant === 'error' ? 'alert' : 'status'}
      aria-atomic="true" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false); }}>
      <Icon className="zd-toast__icon" size={20} aria-hidden="true" />
      <div>
        <p className="zd-toast__title">{toast.title}</p>
        {toast.message && <p className="zd-toast__message">{toast.message}</p>}
        {toast.action && <button type="button" className="zd-link zd-small zd-toast__action"
          onClick={() => { toast.action.onClick(); onDismiss(toast.id); }}>{toast.action.label}</button>}
      </div>
      <IconButton label="Dismiss notification" icon={<X size={18} />} onClick={() => onDismiss(toast.id)} />
    </li>
  );
}

/** Mount once near the app root. Trigger toasts with `toast.success(...)`. */
export function Toaster() {
  const toasts = useToastStore(state => state.toasts);
  const dismiss = useToastStore(state => state.dismiss);
  return (
    <section aria-label="Notifications">
      <ol className="zd-toaster">
        {toasts.map(item => <ToastItem key={item.id} toast={item} onDismiss={dismiss} />)}
      </ol>
    </section>
  );
}
