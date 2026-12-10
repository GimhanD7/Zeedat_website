import { useCallback, useId, useRef, useState } from 'react';
import { Bell, ChevronDown, KeyRound, LogOut, Menu, Store } from 'lucide-react';
import { useNavigate } from 'react-router';
import { PROPOSED_ROLES, findAdminSection } from '../../config/admin.js';
import useClickOutside from '../../hooks/useClickOutside.js';
import { toast } from '../../components/ui/index.js';
import { changeStaffPassword, previewRole, signOutStaff } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { cx } from '../../utils/cx.js';
import { homeHref } from '../../utils/routes.js';
import AdminSearch from './AdminSearch.jsx';
import PasswordDialog from './PasswordDialog.jsx';

/** Menu button (below 1024px), global search, notifications and profile. */
export default function AdminHeader({ menuOpen, onOpenMenu }) {
  return (
    <header className="ad-header">
      <button type="button" className="ad-header__button ad-header__menu" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={onOpenMenu}>
        <Menu size={22} aria-hidden="true" /><span className="zd-visually-hidden">Open admin menu</span>
      </button>
      <AdminSearch />
      <div className="ad-header__actions">
        <Notifications />
        <Profile />
      </div>
    </header>
  );
}

/** Button that opens a panel below it. Escape, an outside press or leaving with Tab closes it. */
function HeaderPanel({ label, trigger, className, children }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const buttonRef = useRef(null);
  const panelId = `panel-${useId()}`;
  const close = useCallback(() => setOpen(false), []);
  useClickOutside(rootRef, close, open);
  return (
    <div ref={rootRef} className={cx('ad-popover', className)}
      onKeyDown={event => { if (event.key === 'Escape' && open) { event.preventDefault(); close(); buttonRef.current?.focus(); } }}
      onBlur={event => { if (open && event.relatedTarget && !rootRef.current?.contains(event.relatedTarget)) close(); }}>
      <button ref={buttonRef} type="button" className="ad-header__button" aria-expanded={open} aria-controls={panelId} onClick={() => setOpen(value => !value)}>
        {trigger}<span className="zd-visually-hidden">{label}</span>
      </button>
      <div id={panelId} className="ad-popover__panel" hidden={!open}>
        {open && children({ close, focusTrigger: () => buttonRef.current?.focus() })}
      </div>
    </div>
  );
}

function Notifications() {
  const items = useAdminStore(state => state.notifications);
  const markRead = useAdminStore(state => state.markRead);
  const openRecord = useAdminStore(state => state.openRecord);
  const navigate = useNavigate();
  const unread = items.filter(item => !item.read);

  function select(item, { close, focusTrigger }) {
    markRead([item.id]);
    focusTrigger(); // the details panel returns focus here when it closes
    close();
    if (item.record) openRecord(item.record);
    else if (item.section) navigate(`/admin/${findAdminSection(item.section).path}`);
  }

  return (
    <HeaderPanel className="ad-notifications" label={unread.length ? `Notifications, ${unread.length} unread` : 'Notifications'}
      trigger={<><Bell size={20} aria-hidden="true" />{unread.length > 0 && <span className="ad-header__count" aria-hidden="true">{unread.length}</span>}</>}>
      {panel => (
        <>
          <div className="ad-popover__header">
            <h2 className="ad-popover__title">Notifications</h2>
            {unread.length > 0 && <button type="button" className="ad-link" onClick={() => { panel.focusTrigger(); markRead(unread.map(item => item.id)); }}>Mark all as read</button>}
          </div>
          {items.length === 0 ? <p className="ad-empty">Nothing needs your attention.</p> : (
            <ul className="ad-notifications__list">
              {items.map(item => (
                <li key={item.id}>
                  <button type="button" className={cx('ad-notifications__item', !item.read && 'is-unread')} onClick={() => select(item, panel)}>
                    <span className="ad-notifications__text">{!item.read && <span className="zd-visually-hidden">Unread: </span>}{item.title}</span>
                    <span className="ad-notifications__detail">{item.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </HeaderPanel>
  );
}

function Profile() {
  const { user, role } = useAdminStore(state => state.session);
  const signOut = useAdminStore(state => state.signOut);
  const [changingPassword, setChangingPassword] = useState(false);
  const initials = user.name.split(/\s+/).map(part => part[0]).slice(0, 2).join('');
  return (
    <>
    <HeaderPanel className="ad-profile" label={`Profile menu for ${user.name}, ${role.label}`}
      trigger={<>
        <span className="ad-profile__avatar" aria-hidden="true">{initials}</span>
        <span className="ad-profile__who" aria-hidden="true"><strong>{user.name}</strong><span>{role.label}</span></span>
        <ChevronDown size={14} aria-hidden="true" />
      </>}>
      {({ close, focusTrigger }) => (
        <>
          <div className="ad-profile__summary"><strong>{user.name}</strong><span>{user.email}</span></div>
          {previewRole && <RolePreview current={role.id} />}
          <a className="ad-profile__link" href={homeHref()}>Go to the store<Store size={16} aria-hidden="true" /></a>
          {changeStaffPassword && <button type="button" className="ad-profile__link" onClick={() => { focusTrigger(); close(); setChangingPassword(true); }}>Change password<KeyRound size={16} aria-hidden="true" /></button>}
          {signOutStaff && <button type="button" className="ad-profile__link" onClick={() => signOut().catch(error => toast.error('You are still signed in', { message: error.message }))}>Sign out<LogOut size={16} aria-hidden="true" /></button>}
        </>
      )}
    </HeaderPanel>
    {changingPassword && <PasswordDialog onClose={() => setChangingPassword(false)} />}
    </>
  );
}

/** Mock only: shows the interface as each proposed role would see it. */
function RolePreview({ current }) {
  const preview = useAdminStore(state => state.previewRole);
  return (
    <fieldset className="ad-profile__roles">
      <legend>Preview as</legend>
      {PROPOSED_ROLES.map(role => (
        <label key={role.id}><input type="radio" name="admin-role" value={role.id} checked={role.id === current} onChange={() => preview(role.id)} />{role.label}</label>
      ))}
      <p>Proposed roles. This changes what you see, not what is protected.</p>
    </fieldset>
  );
}
