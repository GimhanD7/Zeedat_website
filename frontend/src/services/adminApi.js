const baseUrl = (import.meta.env?.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

export class AdminApiError extends Error {
  constructor(message, { status = 0, code = 'UNKNOWN_ERROR' } = {}) {
    super(message);
    this.name = 'AdminApiError';
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body, csrfToken, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (csrfToken) headers['X-CSRF-Token'] = csrfToken;

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    credentials: 'include',
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const message = payload?.error?.message
      || (typeof payload?.error === 'string' ? payload.error : null)
      || `Request failed (${response.status})`;
    const code = payload?.error?.code || 'HTTP_ERROR';
    throw new AdminApiError(message, { status: response.status, code });
  }

  return payload?.data ?? payload;
}

export function getAdminSession({ signal } = {}) {
  return request('/admin/me', { signal });
}

export function setupFirstAdmin({ name, email, password, setupToken }, csrfToken) {
  return request('/admin/setup', {
    method: 'POST',
    body: { name, email, password, setupToken },
    csrfToken,
  });
}

export function loginAdmin({ email, password }, csrfToken) {
  return request('/admin/login', {
    method: 'POST',
    body: { email, password },
    csrfToken,
  });
}

export function logoutAdmin(csrfToken) {
  return request('/admin/logout', {
    method: 'POST',
    body: {},
    csrfToken,
  });
}

export function getAdminDashboard({ signal } = {}) {
  return request('/admin/dashboard', { signal });
}
