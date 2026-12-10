import { useCallback, useId, useRef, useState } from 'react';
import { ChevronDown, UserRound } from 'lucide-react';
import { accountLinks } from '../../config/navigation.js';
import { accountHref, homeHref, hrefFor } from '../../utils/routes.js';
import useClickOutside from '../../hooks/useClickOutside.js';
import useHashChange from '../../hooks/useHashChange.js';
import { useAuthStore } from '../../store/authStore.js';
import { toast } from '../../store/toastStore.js';

/**
 * Account disclosure for the desktop header: sign in / create account when
 * signed out; greeting, account links and Sign out when signed in. Escape closes and returns focus; arrow
 * keys move between the items.
 */
export default function AccountMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = `account-${useId()}`;
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(rootRef, close, open);
  useHashChange(close);

  const user = useAuthStore(state => state.user);
  const items = () => [...(rootRef.current?.querySelectorAll('.zd-account__panel a, .zd-account__panel button') || [])];

  async function signOut() {
    setOpen(false);
    try {
      await useAuthStore.getState().signOut();
      toast.info('Signed out', { message: 'See you next time.' });
      window.location.hash = homeHref();
    } catch {
      toast.error('You’re still signed in', { message: 'We couldn’t reach ZEEDAT to sign you out. Try again.' });
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
      buttonRef.current?.focus();
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    if (!open) setOpen(true);
    requestAnimationFrame(() => {
      const list = items();
      const position = list.indexOf(document.activeElement);
      const next = event.key === 'ArrowDown' ? (position + 1) % list.length : (position <= 0 ? list.length - 1 : position - 1);
      list[next]?.focus();
    });
  }

  return (
    <div ref={rootRef} className="zd-account" onKeyDown={onKeyDown}
      onBlur={event => { if (open && !rootRef.current?.contains(event.relatedTarget)) setOpen(false); }}>
      <button ref={buttonRef} type="button" className="zd-header__action zd-account__trigger" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
        <UserRound size={22} aria-hidden="true" />
        <span className="zd-visually-hidden">{user ? `Account: ${user.firstName}` : 'Account'}</span>
        <ChevronDown size={14} aria-hidden="true" className="zd-account__chevron" />
      </button>
      <div id={panelId} className="zd-account__panel zd-tone-light" hidden={!open}>
        {user ? (
          <>
            <p className="zd-account__title">Hello, {user.firstName}</p>
            <p className="zd-caption">{user.email}</p>
            <div className="zd-account__actions">
              <a className="zd-button zd-button--sm zd-button--block" href={accountHref()}>My account</a>
            </div>
          </>
        ) : (
          <>
            <p className="zd-account__title">Welcome to ZEEDAT</p>
            <p className="zd-caption">Sign in to track orders and repair requests.</p>
            <div className="zd-account__actions">
              <a className="zd-button zd-button--sm zd-button--block" href={accountHref('sign-in')}>Sign in</a>
              <a className="zd-button zd-button--sm zd-button--outline zd-button--block" href={accountHref('register')}>Create account</a>
            </div>
          </>
        )}
        <ul className="zd-account__links">
          {accountLinks.map(link => <li key={link.label}><a href={hrefFor(link)}>{link.label}</a></li>)}
          {user && <li><button type="button" className="zd-account__signout" onClick={signOut}>Sign out</button></li>}
        </ul>
      </div>
    </div>
  );
}
