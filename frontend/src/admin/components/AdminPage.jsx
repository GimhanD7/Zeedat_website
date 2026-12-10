import { useEffect } from 'react';
import { ArrowLeft } from 'lucide-react';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';

/** Page frame for admin routes: document title, focused heading, optional back link ({ href, label }), description and actions. */
export default function AdminPage({ title, description, back, actions, children }) {
  useEffect(() => {
    document.title = `${title} | ZEEDAT Admin`;
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.getElementById('page-title')?.focus({ preventScroll: true });
    return () => { document.title = SITE_TITLE; };
  }, [title]);
  return (
    <div className="ad-page">
      <header className="ad-page__header">
        <div>
          {back && <a className="ad-back" href={back.href}><ArrowLeft size={15} aria-hidden="true" />{back.label}</a>}
          <h1 id="page-title" className="ad-page__title" tabIndex={-1}>{title}</h1>
          {description && <p className="ad-page__description">{description}</p>}
        </div>
        {actions && <div className="ad-page__actions">{actions}</div>}
      </header>
      {children}
    </div>
  );
}
