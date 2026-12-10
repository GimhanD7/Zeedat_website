/** A browser-like API client for tests: keeps cookies and the CSRF token of one area. */
export class Client {
  constructor(base, { area = 'customer' } = {}) { this.base = `${base}/api/v1`; this.area = area; this.cookies = new Map(); this.csrf = null; }

  async send(method, path, { body, headers = {}, csrf = true } = {}) {
    const unsafe = !['GET', 'HEAD'].includes(method);
    if (unsafe && csrf && !this.csrf) this.csrf = (await this.send('GET', this.area === 'staff' ? '/admin/auth/csrf' : '/auth/csrf')).data.csrfToken;
    const form = body instanceof FormData;
    const response = await fetch(this.base + path, {
      method,
      headers: {
        ...(this.cookies.size ? { Cookie: [...this.cookies].map(([name, value]) => `${name}=${value}`).join('; ') } : {}),
        ...(unsafe && csrf ? { 'X-CSRF-Token': this.csrf } : {}), ...(body !== undefined && !form ? { 'Content-Type': 'application/json' } : {}), ...headers,
      },
      body: body === undefined || form ? body : JSON.stringify(body),
    });
    const setCookies = response.headers.getSetCookie();
    for (const line of setCookies) {
      const [, name, value] = /^([^=]+)=([^;]*)/.exec(line);
      if (value && value !== 'deleted') this.cookies.set(name, value); else this.cookies.delete(name);
    }
    if (response.headers.get('X-CSRF-Token')) this.csrf = response.headers.get('X-CSRF-Token');
    const type = response.headers.get('Content-Type') || '';
    const payload = type.includes('json') && method !== 'HEAD' ? await response.json() : null;
    if (!payload) await response.arrayBuffer();
    return { status: response.status, data: payload?.data, error: payload?.error, headers: response.headers, setCookies };
  }
  get(path) { return this.send('GET', path); }
  post(path, body = {}, options) { return this.send('POST', path, { body, ...options }); }
  put(path, body = {}) { return this.send('PUT', path, { body }); }
  patch(path, body = {}) { return this.send('PATCH', path, { body }); }
  delete(path) { return this.send('DELETE', path); }
  /** Staff sign in on /admin, customers on /auth. */
  signIn(email, password) { return this.post(this.area === 'staff' ? '/admin/auth/sign-in' : '/auth/sign-in', { email, password }); }
}
