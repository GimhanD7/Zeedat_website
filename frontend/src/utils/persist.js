/*
 * Small, failure-tolerant wrappers around Web Storage. Private windows,
 * blocked site data and server-side tests (no window) all fall back quietly:
 * state then simply lasts for the current page view.
 */
function storage(kind) {
  try {
    return kind === 'session' ? globalThis.sessionStorage : globalThis.localStorage;
  } catch {
    return undefined;
  }
}

export function loadJSON(key, fallback, kind = 'local') {
  try {
    const raw = storage(kind)?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key, value, kind = 'local') {
  try {
    storage(kind)?.setItem(key, JSON.stringify(value));
  } catch {
    // Quota exceeded or storage blocked: keep the in-memory state only.
  }
}
