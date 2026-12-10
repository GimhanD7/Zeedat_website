/*
 * Keeps the cart and wishlist of a signed-in customer in their account:
 *   POST /account/cart/merge, /account/wishlist/merge   right after signing in
 *   GET  /account/cart, /account/wishlist               on later visits
 *   PUT  /account/cart, /account/wishlist               after each change
 *
 * The browser keeps a copy so the site works at once. The marker
 * 'zeedat.account-sync.v1' ({ user, cart, wishlist }) says whose copy it is and
 * which lists have changes the server hasn't seen. When the server says nobody
 * is signed in (signed out, or the session ended), the copy is removed from
 * this device; a lost connection never removes anything.
 * Lists carry ids and quantities only. The comparison stays on the device.
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { useAuthStore } from '../store/authStore.js';
import { useCartStore } from '../store/cartStore.js';
import { useWishlistStore } from '../store/wishlistStore.js';
import { loadJSON, saveJSON } from '../utils/persist.js';
import { apiRequest } from './apiClient.js';
import { toRequestItems } from './cartService.js';

const KEY = 'zeedat.account-sync.v1';
const WAIT_MS = 600;
const RETRY_MS = 15_000;

const LISTS = {
  cart: { store: useCartStore, read: () => toRequestItems(useCartStore.getState().items), replace: items => useCartStore.getState().hydrate(items) },
  wishlist: { store: useWishlistStore, read: () => useWishlistStore.getState().items, replace: items => useWishlistStore.getState().hydrate({ items, updatedAt: Date.now() }) },
};
const NAMES = Object.keys(LISTS);

let marker = null; // { user, cart: changed?, wishlist: changed? }
let replacing = false; // true while the server's list is put into a store
const timers = {};

function setMarker(next) {
  marker = next;
  saveJSON(KEY, next);
}

function replace(name, items) {
  replacing = true;
  try { LISTS[name].replace(items); } finally { replacing = false; }
}

/** Sends one list. Keeps it marked as changed when that fails or when it changed again meanwhile. */
async function push(name) {
  clearTimeout(timers[name]);
  if (!marker?.[name]) return;
  const items = LISTS[name].read();
  try {
    await apiRequest(`/account/${name}`, { method: 'PUT', body: { items } });
    if (marker && JSON.stringify(LISTS[name].read()) === JSON.stringify(items)) setMarker({ ...marker, [name]: false });
  } catch (error) {
    if (marker && error.status !== 401) timers[name] = setTimeout(push, RETRY_MS, name);
  }
}

function changed(name) {
  if (replacing || !marker) return;
  if (!marker[name]) setMarker({ ...marker, [name]: true });
  clearTimeout(timers[name]);
  timers[name] = setTimeout(push, WAIT_MS, name);
}

/** Connects this device with the account: joins a guest's lists, or catches up on a later visit. */
async function connect(userId) {
  const previous = marker ?? loadJSON(KEY, null);
  const known = previous?.user === userId;
  const guest = !previous;
  setMarker(known ? previous : { user: userId, cart: false, wishlist: false });
  await Promise.all(NAMES.map(async name => {
    try {
      if (known && marker[name]) return await push(name); // changes made just before the last visit ended
      const before = JSON.stringify(LISTS[name].read());
      // A copy of somebody else's account is replaced, never joined.
      const { items } = guest
        ? await apiRequest(`/account/${name}/merge`, { method: 'POST', body: { items: LISTS[name].read() } })
        : await apiRequest(`/account/${name}`);
      if (marker?.user !== userId) return undefined; // signed out meanwhile
      if (JSON.stringify(LISTS[name].read()) === before) replace(name, items);
      else changed(name);
    } catch (error) {
      // Not connected: what is on the device is sent when the connection is back.
      if (marker && error.status !== 401 && guest) changed(name);
    }
    return undefined;
  }));
}

function disconnect() {
  for (const name of NAMES) clearTimeout(timers[name]);
  if (!(marker ?? loadJSON(KEY, null))) return; // a guest's own lists stay
  setMarker(null);
  replace('cart', []);
  replace('wishlist', []);
}

/** Sends waiting changes now (before signing out). */
export const flushAccountLists = () => Promise.all(NAMES.map(push));

/** Starts the sync once, for the whole visit. Nothing to do with sample data. */
export function startAccountSync() {
  if (SAMPLE_MODE) return;
  for (const name of NAMES) {
    let last = LISTS[name].store.getState().items;
    LISTS[name].store.subscribe(state => {
      if (state.items === last) return;
      last = state.items;
      changed(name);
    });
  }
  const follow = ({ status, user }) => {
    if (status === 'signed-in') connect(user.id);
    if (status === 'signed-out') disconnect();
  };
  let before = useAuthStore.getState();
  follow(before);
  useAuthStore.subscribe(state => {
    const moved = state.status !== before.status || state.user?.id !== before.user?.id;
    before = state;
    if (moved) follow(state);
  });
}
