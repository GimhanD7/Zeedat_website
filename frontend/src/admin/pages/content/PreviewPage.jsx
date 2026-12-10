import { useEffect, useState } from 'react';
import MainLayout from '../../../layouts/MainLayout.jsx';
import { HomeSections } from '../../../pages/HomePage.jsx';
import { visibleSections } from '../../../services/homepageService.js';
import { useSiteStore } from '../../../store/siteStore.js';
import { PREVIEW_CONTENT, PREVIEW_READY } from '../../content/PreviewDialog.jsx';

/**
 * The storefront homepage with content that is not published. Runs in the
 * frame opened by PreviewDialog, so applying the drafts here leaves the
 * editor's own window untouched. Opened on its own it has nothing to show.
 */
export default function PreviewPage() {
  const [ready, setReady] = useState(false);
  const homepage = useSiteStore(state => state.homepage);
  useEffect(() => {
    const receive = event => {
      if (event.origin !== window.location.origin || event.source !== window.parent || event.data?.type !== PREVIEW_CONTENT) return;
      useSiteStore.getState().apply(event.data.documents, event.data.campaigns);
      setReady(true);
    };
    window.addEventListener('message', receive);
    if (window.parent !== window) window.parent.postMessage({ type: PREVIEW_READY }, window.location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);
  if (!ready) return <p className="ad-gateway" role="status">Preview loads from the content editor.</p>;
  const stop = event => { if (event.target.closest('a, button[type="submit"]')) { event.preventDefault(); event.stopPropagation(); } };
  return <div onClickCapture={stop}><MainLayout routeType="home"><HomeSections sections={visibleSections(homepage)} /></MainLayout></div>;
}
