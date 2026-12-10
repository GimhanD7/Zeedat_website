import { useEffect, useRef } from 'react';

/**
 * Subtle entrance for a section: content below the fold fades and rises in
 * once as it scrolls into view. Content already on screen, browsers without
 * IntersectionObserver and reduced-motion users get no effect, so nothing is
 * ever hidden waiting for an animation.
 */
export default function useReveal() {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    if (node.getBoundingClientRect().top < window.innerHeight) return undefined;
    node.classList.add('hp-reveal');
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        node.classList.add('hp-reveal--in');
        observer.disconnect();
      }
    }, { rootMargin: '0px 0px -10% 0px' });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return ref;
}
