/*
 * PHP admin API adapter, used unless the build shows sample data. Same
 * interface as mocks/mockAdminBackend.js. The server owns every access
 * decision: it answers 401 without a staff session and 403 without the
 * permission, and leaves out dashboard blocks the role may not see.
 * Contract: docs/admin.md and docs/api.md.
 */
import { API_BASE, apiRequest } from './apiClient.js';

const enc = encodeURIComponent;
const withQuery = (path, query = {}) => {
  const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value !== undefined && value !== null && value !== '')).toString();
  return params ? `${path}?${params}` : path;
};
const post = (path, body = {}) => apiRequest(path, { method: 'POST', body });

function uploadMedia(file, { alt = '' } = {}) {
  const body = new FormData();
  body.append('file', file);
  body.append('alt', alt);
  return apiRequest('/admin/media', { method: 'POST', body });
}

/** file -> media record, so saving again after an error does not upload the same file twice. */
const uploaded = new WeakMap();
/** New product images are uploaded first, one at a time; the product is then saved with media ids and descriptions only. */
async function withMediaIds(product) {
  const images = [];
  for (const { id, alt, file } of product.images) {
    if (file && !uploaded.has(file)) uploaded.set(file, await uploadMedia(file, { alt }));
    images.push({ id: file ? uploaded.get(file).id : id, alt });
  }
  return { ...product, images };
}

export const httpAdminBackend = {
  getSession: () => apiRequest('/admin/session'),
  signIn: ({ email, password }) => post('/admin/auth/sign-in', { email, password }),
  signOut: () => post('/admin/auth/sign-out'),
  changePassword: ({ currentPassword, newPassword }) => apiRequest('/admin/auth/password', { method: 'PUT', body: { currentPassword, newPassword } }),
  getDashboard: ({ from, to }, signal) => apiRequest(`/admin/dashboard?from=${enc(from)}&to=${enc(to)}`, { signal }),
  search: (query, signal) => apiRequest(`/admin/search?q=${enc(query)}`, { signal }),
  getRecord: async (type, id, signal) => ({ ...await apiRequest(`/admin/${enc(type)}s/${enc(id)}`, { signal }), type }),
  listNotifications: () => apiRequest('/admin/notifications'),
  markNotificationsRead: ids => post('/admin/notifications/read', { ids }),

  // Products, categories, brands and stock (Module 12)
  getCatalogueOptions: () => apiRequest('/admin/catalogue-options'),
  listProducts: (query, signal) => apiRequest(withQuery('/admin/products', query), { signal }),
  getProduct: (id, signal) => apiRequest(`/admin/products/${enc(id)}/edit`, { signal }),
  saveProduct: async (product, { publish = false } = {}) => apiRequest(product.id ? `/admin/products/${enc(product.id)}` : '/admin/products', { method: product.id ? 'PUT' : 'POST', body: { ...await withMediaIds(product), publish } }),
  setProductStatus: (id, status, { version } = {}) => post(`/admin/products/${enc(id)}/status`, { status, version }),
  duplicateProduct: id => post(`/admin/products/${enc(id)}/duplicate`),
  saveTaxonomy: (kind, original, form) => apiRequest(original ? `/admin/${kind === 'category' ? 'categories' : 'brands'}/${enc(original)}` : `/admin/${kind === 'category' ? 'categories' : 'brands'}`, { method: original ? 'PUT' : 'POST', body: form }),
  deleteTaxonomy: (kind, slug) => apiRequest(`/admin/${kind === 'category' ? 'categories' : 'brands'}/${enc(slug)}`, { method: 'DELETE' }),
  moveCategory: (slug, step) => post(`/admin/categories/${enc(slug)}/move`, { step }),
  listStock: (query, signal) => apiRequest(withQuery('/admin/stock', query), { signal }),
  listMovements: (query, signal) => apiRequest(withQuery('/admin/stock/movements', query), { signal }),
  adjustStock: (variantId, body) => post(`/admin/stock/${enc(variantId)}/adjustments`, body),
  setBranchInventory: on => apiRequest('/admin/settings/branch-inventory', { method: 'PUT', body: { on } }),
  exportProducts: query => apiRequest(withQuery('/admin/products/export', query)),
  checkProductImport: csv => post('/admin/products/import/check', { csv }),
  applyProductImport: csv => post('/admin/products/import', { csv }),

  // Orders, customers and repairs (Module 13). Reasons travel with the action; the server adds the actor from the session.
  listOrders: (query, signal) => apiRequest(withQuery('/admin/orders', query), { signal }),
  getOrder: (reference, signal) => apiRequest(`/admin/orders/${enc(reference)}`, { signal }),
  orderAction: (reference, action, body) => post(`/admin/orders/${enc(reference)}/${enc(action)}`, body),
  listCustomers: (query, signal) => apiRequest(withQuery('/admin/customers', query), { signal }),
  getCustomer: (id, signal) => apiRequest(`/admin/customers/${enc(id)}`, { signal }),
  setCustomerStatus: (id, status, body) => post(`/admin/customers/${enc(id)}/status`, { status, ...body }),
  listRepairs: (query, signal) => apiRequest(withQuery('/admin/repairs', query), { signal }),
  getRepair: (reference, signal) => apiRequest(`/admin/repairs/${enc(reference)}`, { signal }),
  repairAction: (reference, action, body) => post(`/admin/repairs/${enc(reference)}/${enc(action)}`, body),
  repairPhotoUrl: (reference, id) => `${API_BASE}/admin/repairs/${enc(reference)}/attachments/${enc(id)}`,

  // Website content, campaigns, coupons and media (Module 14)
  listContent: signal => apiRequest('/admin/content', { signal }),
  getContent: (key, signal) => apiRequest(`/admin/content/${enc(key)}`, { signal }),
  saveContent: (key, content, { version } = {}) => apiRequest(`/admin/content/${enc(key)}`, { method: 'PUT', body: { content, version } }),
  publishContent: (key, { version } = {}) => post(`/admin/content/${enc(key)}/publish`, { version }),
  discardContent: (key, { version } = {}) => post(`/admin/content/${enc(key)}/discard`, { version }),
  lookupProducts: (ids, signal) => apiRequest(withQuery('/admin/products/lookup', { ids: ids.join(',') }), { signal }),
  listMedia: (query, signal) => apiRequest(withQuery('/admin/media', query), { signal }),
  uploadMedia,
  updateMedia: (id, body) => apiRequest(`/admin/media/${enc(id)}`, { method: 'PATCH', body }),
  deleteMedia: id => apiRequest(`/admin/media/${enc(id)}`, { method: 'DELETE' }),
  listCampaigns: signal => apiRequest('/admin/campaigns', { signal }),
  getCampaign: (id, signal) => apiRequest(`/admin/campaigns/${enc(id)}`, { signal }),
  saveCampaign: campaign => apiRequest(campaign.id ? `/admin/campaigns/${enc(campaign.id)}` : '/admin/campaigns', { method: campaign.id ? 'PUT' : 'POST', body: campaign }),
  setCampaignStatus: (id, status, { version } = {}) => post(`/admin/campaigns/${enc(id)}/status`, { status, version }),
  deleteCampaign: id => apiRequest(`/admin/campaigns/${enc(id)}`, { method: 'DELETE' }),
  listCoupons: signal => apiRequest('/admin/coupons', { signal }),
  saveCoupon: coupon => apiRequest(coupon.id ? `/admin/coupons/${enc(coupon.id)}` : '/admin/coupons', { method: coupon.id ? 'PUT' : 'POST', body: coupon }),
  setCouponStatus: (id, status, { version } = {}) => post(`/admin/coupons/${enc(id)}/status`, { status, version }),
  deleteCoupon: id => apiRequest(`/admin/coupons/${enc(id)}`, { method: 'DELETE' }),

  // Staff accounts and store settings (Module 17)
  listStaff: signal => apiRequest('/admin/staff', { signal }),
  saveStaff: staff => apiRequest(staff.id ? `/admin/staff/${enc(staff.id)}` : '/admin/staff', { method: staff.id ? 'PUT' : 'POST', body: staff }),
  setStaffStatus: (id, status, { version } = {}) => post(`/admin/staff/${enc(id)}/status`, { status, version }),
  getStoreSettings: signal => apiRequest('/admin/settings/store', { signal }),
  saveStoreSettings: settings => apiRequest('/admin/settings/store', { method: 'PUT', body: settings }),
  listAudit: (target, signal) => apiRequest(withQuery('/admin/audit', target), { signal }),
};
