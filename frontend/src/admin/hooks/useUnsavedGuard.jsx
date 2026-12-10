import { useEffect, useState } from 'react';
import ActionDialog from '../components/ActionDialog.jsx';

/**
 * Warns before unsaved changes are lost: the browser's own prompt on reload or
 * close, and a dialog when a link inside the app is followed. Render the
 * returned element.
 */
export default function useUnsavedGuard(dirty) {
  const [target, setTarget] = useState(null);
  useEffect(() => {
    if (!dirty) return undefined;
    const onUnload = event => event.preventDefault();
    const onClick = event => {
      const link = event.target.closest?.('a[href^="#/"]');
      if (!link || link.target === '_blank' || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      event.stopPropagation();
      setTarget(link.getAttribute('href'));
    };
    window.addEventListener('beforeunload', onUnload);
    document.addEventListener('click', onClick, true);
    return () => { window.removeEventListener('beforeunload', onUnload); document.removeEventListener('click', onClick, true); };
  }, [dirty]);
  return (
    <ActionDialog open={Boolean(target)} onClose={() => setTarget(null)} danger title="Leave without saving?" confirmLabel="Leave and lose changes" cancelLabel="Keep editing"
      onConfirm={() => { window.location.hash = target; }}>
      <p>Your changes on this page have not been saved.</p>
    </ActionDialog>
  );
}
