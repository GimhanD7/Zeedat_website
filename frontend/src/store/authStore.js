import { create } from 'zustand';
import * as account from '../services/accountService.js';
import { onSessionEnded } from '../services/apiClient.js';

/*
 * Who is signed in. Holds the customer's profile IN MEMORY only: no
 * passwords, tokens or profile data in web storage. The source of truth is the
 * server session (an HttpOnly cookie); init() asks for it on page load, so a
 * refresh restores the state.
 *
 * status: 'unknown' (not asked yet) | 'loading' | 'signed-in' | 'signed-out'
 *       | 'unavailable' (the server could not be asked)
 */
const beforeSignOut = new Set();
/** Runs `task` while the session still works, right before signing out. */
export const onBeforeSignOut = task => { beforeSignOut.add(task); };

export const useAuthStore = create((set, get) => ({
  status: 'unknown',
  user: null,

  /** Loads the current session once (safe to call repeatedly). */
  async init() {
    if (!['unknown', 'unavailable'].includes(get().status)) return;
    set({ status: 'loading' });
    try {
      const { user } = await account.getSession();
      set({ user, status: user ? 'signed-in' : 'signed-out' });
    } catch {
      set({ user: null, status: 'unavailable' });
    }
  },

  async signIn(credentials) {
    const { user } = await account.signIn(credentials);
    set({ user, status: 'signed-in' });
    return user;
  },

  async register(details) {
    const { user } = await account.register(details);
    set({ user, status: 'signed-in' });
    return user;
  },

  /** Rejects, and stays signed in, when the server could not end the session. */
  async signOut() {
    await Promise.allSettled([...beforeSignOut].map(task => task()));
    try {
      await account.signOut();
    } catch (error) {
      if (error.status !== 401) throw error; // 401: it had ended already
    }
    set({ user: null, status: 'signed-out' });
  },

  /** Replaces the profile after an update (e.g. profile or password change). */
  setUser: user => set({ user, status: user ? 'signed-in' : 'signed-out' }),

  /** The server said the session ended (401): forget the user. */
  expire: () => set({ user: null, status: 'signed-out' }),
}));

onSessionEnded('customer', () => useAuthStore.getState().expire());

export const selectIsSignedIn = state => state.status === 'signed-in';
export const displayName = user => (user ? [user.firstName, user.lastName].filter(Boolean).join(' ') : '');
