import { create } from 'zustand';
import * as adminService from '../services/adminService.js';
import { onSessionEnded } from '../services/apiClient.js';
import { loadJSON, saveJSON } from '../utils/persist.js';

/*
 * Admin interface state. Session, notifications and the open record stay in
 * memory; only the sidebar preference is saved ('zeedat.admin.ui.v1').
 * The session here decides what to show, never what is allowed.
 */
const KEY = 'zeedat.admin.ui.v1';

export const useAdminStore = create((set, get) => ({
  status: 'loading', // 'loading' | 'ready' | 'signed-out' | 'error'
  session: null,
  expired: false, // the session ended while the admin was open: sign in again without losing the page
  notifications: [],
  collapsed: loadJSON(KEY, {})?.collapsed === true,
  record: null, // { type, id } shown in the details panel

  async init() {
    set({ status: 'loading' });
    try {
      set({ session: await adminService.getAdminSession(), status: 'ready', expired: false });
      await get().loadNotifications();
    } catch (error) {
      set({ session: null, status: [401, 403].includes(error?.status) ? 'signed-out' : 'error' });
    }
  },
  /** Throws ApiError when the details are wrong. */
  async signIn(details) {
    const before = get().session?.user.id;
    const session = await adminService.signInStaff(details);
    const samePerson = get().expired && session.user.id === before;
    if (!samePerson) set({ session: null, status: 'loading', notifications: [], record: null }); // another person starts with a clean page
    set({ session, status: 'ready', expired: false });
    await get().loadNotifications();
  },
  /** Throws when the server can't be reached: the session would still be open. */
  async signOut() {
    await adminService.signOutStaff();
    get().leave();
  },
  /** Drops everything shown to the person who was signed in. */
  leave() { set({ session: null, status: 'signed-out', expired: false, notifications: [], record: null }); },
  async loadNotifications() {
    try { set({ notifications: await adminService.listNotifications() }); } catch { /* the bell stays empty; the next load retries */ }
  },
  async markRead(ids) {
    set({ notifications: get().notifications.map(item => (ids.includes(item.id) ? { ...item, read: true } : item)) });
    try { await adminService.markNotificationsRead(ids); } catch { await get().loadNotifications(); }
  },
  async previewRole(id) {
    if (!adminService.previewRole) return;
    set({ session: await adminService.previewRole(id), record: null });
    await get().loadNotifications();
  },
  toggleCollapsed() {
    const collapsed = !get().collapsed;
    saveJSON(KEY, { collapsed });
    set({ collapsed });
  },
  openRecord(record) { set({ record }); },
  closeRecord() { set({ record: null }); },
}));

onSessionEnded('staff', () => {
  if (useAdminStore.getState().status === 'ready') useAdminStore.setState({ expired: true });
});
