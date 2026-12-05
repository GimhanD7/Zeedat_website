import { create } from 'zustand';

export const TOAST_LIMIT = 3;
const DEFAULT_DURATION = { success: 5000, info: 5000, error: 0 }; // 0 = stays until dismissed

let nextId = 0;

/**
 * Global toast queue. Timing lives in the <Toaster> component so a toast can
 * pause while hovered or focused; the store only owns the list.
 */
export const useToastStore = create(set => ({
  toasts: [],
  show(input) {
    const variant = ['success', 'error', 'info'].includes(input.variant) ? input.variant : 'info';
    if (!input.title) throw new TypeError('A toast needs a title.');
    const toast = {
      id: `toast-${++nextId}`,
      variant,
      title: input.title,
      message: input.message ?? null,
      action: input.action ?? null,
      duration: input.duration ?? DEFAULT_DURATION[variant],
    };
    set(state => ({ toasts: [...state.toasts, toast].slice(-TOAST_LIMIT) }));
    return toast.id;
  },
  dismiss(id) {
    set(state => ({ toasts: state.toasts.filter(toast => toast.id !== id) }));
  },
  clear() {
    set({ toasts: [] });
  },
}));

/** Convenience API usable outside React: toast.success('Added to cart'). */
export const toast = {
  show: input => useToastStore.getState().show(input),
  success: (title, options = {}) => useToastStore.getState().show({ ...options, title, variant: 'success' }),
  error: (title, options = {}) => useToastStore.getState().show({ ...options, title, variant: 'error' }),
  info: (title, options = {}) => useToastStore.getState().show({ ...options, title, variant: 'info' }),
  dismiss: id => useToastStore.getState().dismiss(id),
};
