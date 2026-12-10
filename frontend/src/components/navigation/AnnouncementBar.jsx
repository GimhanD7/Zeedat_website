import { useState } from 'react';
import { X } from 'lucide-react';
import { useSiteStore } from '../../store/siteStore.js';
import { hrefFor } from '../../utils/routes.js';

const storageKey = 'zeedat-announcement-dismissed';

/** The dismissed message itself, so a new message always shows. */
function readDismissed() {
  try { return localStorage.getItem(storageKey); } catch { return null; }
}

/** Slim, dismissible message above the sticky header. The message comes from the CMS, or from a running campaign; dismissal is remembered per message. */
export default function AnnouncementBar() {
  const announcement = useSiteStore(state => state.navigation.announcement);
  const [dismissed, setDismissed] = useState(readDismissed);
  if (!announcement.enabled || !announcement.message || dismissed === announcement.message) return null;

  function dismiss() {
    try { localStorage.setItem(storageKey, announcement.message); } catch { /* storage unavailable: hide for this visit */ }
    setDismissed(announcement.message);
    document.getElementById('main')?.focus({ preventScroll: true });
  }

  return (
    <aside className="zd-announcement" aria-label="Announcement">
      <div className="zd-container zd-announcement__inner">
        <p className="zd-announcement__text">
          {announcement.message}
          {announcement.link && <> <a className="zd-announcement__link" href={hrefFor(announcement.link.link)}>{announcement.link.label}</a></>}
        </p>
        {announcement.note && <span className="zd-announcement__note">{announcement.note}</span>}
        <button type="button" className="zd-announcement__close" aria-label="Dismiss announcement" onClick={dismiss}><X size={16} aria-hidden="true" /></button>
      </div>
    </aside>
  );
}
