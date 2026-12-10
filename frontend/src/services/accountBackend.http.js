/*
 * Account calls to the PHP API. Same interface as mocks/mockAccountBackend.js;
 * services/accountService.js picks one. Endpoints: docs/api.md.
 */
import { apiRequest } from './apiClient.js';

const enc = encodeURIComponent;

export const httpAccountBackend = {
  getSession: () => apiRequest('/auth/session'),
  signIn: body => apiRequest('/auth/sign-in', { method: 'POST', body }),
  signOut: () => apiRequest('/auth/sign-out', { method: 'POST' }),
  register: body => apiRequest('/auth/register', { method: 'POST', body }),
  requestPasswordReset: body => apiRequest('/auth/password/forgot', { method: 'POST', body }),
  // In the body, so a reset token never reaches a server log.
  checkResetToken: token => apiRequest('/auth/password/check', { method: 'POST', body: { token } }),
  resetPassword: body => apiRequest('/auth/password/reset', { method: 'POST', body }),
  changePassword: body => apiRequest('/account/password', { method: 'PUT', body }),
  updateProfile: body => apiRequest('/account/profile', { method: 'PATCH', body }),
  listAddresses: () => apiRequest('/account/addresses'),
  saveAddress: address => (address.id
    ? apiRequest(`/account/addresses/${enc(address.id)}`, { method: 'PUT', body: address })
    : apiRequest('/account/addresses', { method: 'POST', body: address })),
  deleteAddress: id => apiRequest(`/account/addresses/${enc(id)}`, { method: 'DELETE' }),
  setDefaultAddress: id => apiRequest(`/account/addresses/${enc(id)}/default`, { method: 'POST' }),
  listOrders: () => apiRequest('/account/orders'),
  getOrder: reference => apiRequest(`/account/orders/${enc(reference)}`),
  listRepairs: () => apiRequest('/account/repairs'),
  listSessions: () => apiRequest('/account/sessions'),
  signOutOtherSessions: () => apiRequest('/account/sessions/others', { method: 'DELETE' }),
};
