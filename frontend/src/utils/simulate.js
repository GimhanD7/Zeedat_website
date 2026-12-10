/** Sample data only: runs `work` after a short delay, like a request. Rejects with AbortError when the signal aborts. */
export function simulate(work, delay, signal) {
  return new Promise((resolve, reject) => {
    const abortError = () => new DOMException('Aborted', 'AbortError');
    if (signal?.aborted) { reject(abortError()); return; }
    const timer = setTimeout(() => { try { resolve(work()); } catch (error) { reject(error); } }, delay);
    signal?.addEventListener('abort', () => { clearTimeout(timer); reject(abortError()); }, { once: true });
  });
}
