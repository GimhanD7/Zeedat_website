import { useState } from 'react';
import { X } from 'lucide-react';
import { announcement } from '../../config/navigation.js';
import { hrefFor } from '../../utils/routes.js';

const storageKey = 'zeedat-announcement-dismissed';

function readDismissed() {
  try { return localStorage.getItem(storageKey) === announcement.id; } catch { return false; }
}

/** Slim, dismissible message above the sticky header. Dismissal is remembered per message id. */
export default function AnnouncementBar() {
  const [hidden, setHidden] = useState(readDismissed);
  if (hidden || !announcement?.message) return null;

  function dismiss() {
    try { localStorage.setItem(storageKey, announcement.id); } catch { /* storage unavailable: hide for this visit */ }
    setHidden(true);
    document.getElementById('main')?.focus({ preventScroll: true });
  }

  return (
    <aside className="zd-announcement" aria-label="Announcement">
      <div className="zd-container zd-announcement__inner">
        <p className="zd-announcement__text">
          {announcement.message}
          {announcement.link && <> <a className="zd-announcement__link" href={hrefFor(announcement.link)}>{announcement.link.label}</a></>}
        </p>
        {announcement.note && <span className="zd-announcement__note">{announcement.note}</span>}
        <button type="button" className="zd-announcement__close" aria-label="Dismiss announcement" onClick={dismiss}><X size={16} aria-hidden="true" /></button>
      </div>
    </aside>
  );
}
