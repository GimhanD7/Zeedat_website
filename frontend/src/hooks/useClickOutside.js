import { useEffect } from 'react';

/** Calls handler when a pointer press starts outside every given ref. */
export default function useClickOutside(refs, handler, active = true) {
  useEffect(() => {
    if (!active) return undefined;
    const list = Array.isArray(refs) ? refs : [refs];
    function onPointerDown(event) {
      if (list.some(ref => ref.current?.contains(event.target))) return;
      handler(event);
    }
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [refs, handler, active]);
}
