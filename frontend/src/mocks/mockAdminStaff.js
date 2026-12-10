/*
 * MOCK staff accounts and store settings (Module 17), in memory. Follows the
 * rules of StaffService.php and SettingsService.php.
 */
import { PROPOSED_ROLES } from '../config/admin.js';
import { ApiError } from '../services/apiClient.js';
import { audit, checkVersion, invalid, need, nextId, notFound, pause, technicians } from './adminDb.js';
import { SAMPLE_CHECKOUT_CONFIG } from './checkoutConfig.js';

const person = (id, firstName, lastName, email, role) => ({ id, firstName, lastName, email, role, status: 'active', lastSignInAt: null, hasPassword: false, version: 1 });
const staff = [
  { ...person('staff-sample-1', 'Sample', 'Admin', 'admin@example.com', 'owner'), hasPassword: true },
  ...technicians.map((item, index) => person(item.id, 'Sample', `technician ${index + 1}`, `technician${index + 1}@example.com`, 'technician')),
];
const availableMethods = SAMPLE_CHECKOUT_CONFIG.payment.filter(method => method.id !== 'card').map(({ id, label }) => ({ id, label }));
let settings = { acceptingOrders: true, paymentMethods: availableMethods.map(method => method.id), sampleData: true, version: 1 };

const isYou = row => row.id === 'staff-sample-1';
const refuse = message => new ApiError(409, 'not-allowed', message);
const view = row => ({ ...row, name: `${row.firstName} ${row.lastName}`.trim(), roleLabel: PROPOSED_ROLES.find(role => role.id === row.role).label, isYou: isYou(row) });
const settingsView = () => structuredClone({ ...settings, availableMethods });
function find(id, version) {
  const row = staff.find(item => item.id === id);
  if (!row) throw notFound('staff account');
  checkVersion(row, version);
  return row;
}

export const mockAdminStaff = {
  async listStaff(signal) { await pause(signal); need('staff.manage'); return { staff: staff.map(view), roles: structuredClone(PROPOSED_ROLES) }; },
  async saveStaff({ id, version, firstName, lastName = '', email, role }) {
    await pause();
    need('staff.manage');
    const values = { firstName: String(firstName || '').trim(), lastName: lastName.trim(), email: String(email || '').trim().toLowerCase(), role };
    const errors = {};
    if (!values.firstName) errors.firstName = 'Enter the first name.';
    if (!/^\S+@\S+\.\S+$/.test(values.email)) errors.email = 'Enter an email address like name@example.com.';
    else if (staff.some(item => item.email === values.email && item.id !== id)) errors.email = 'An account already uses this email.';
    if (!PROPOSED_ROLES.some(item => item.id === role)) errors.role = 'Choose a role.';
    if (Object.keys(errors).length) throw invalid(errors);
    const row = id ? find(id, version) : person(nextId('staff'), '', '', '', role);
    if (id && isYou(row) && role !== row.role) throw refuse('You can’t change your own role. Ask another owner.');
    if (!id) staff.push(row);
    Object.assign(row, values, { version: id ? row.version + 1 : 1 });
    audit(id ? 'staff.update' : 'staff.create', 'staff', row.id, id ? 'Edited the account' : `Added ${row.email}`);
    return { id: row.id };
  },
  async setStaffStatus(id, status, { version } = {}) {
    await pause();
    need('staff.manage');
    const row = find(id, version);
    if (isYou(row)) throw refuse('You can’t suspend your own account.');
    Object.assign(row, { status, version: row.version + 1 });
    audit(`staff.${status}`, 'staff', id, status === 'suspended' ? 'Suspended the account' : 'Made the account active again');
  },
  async getStoreSettings(signal) { await pause(signal); need('settings.manage'); return settingsView(); },
  async saveStoreSettings({ version, acceptingOrders, paymentMethods, sampleData }) {
    await pause();
    need('settings.manage');
    checkVersion(settings, version);
    if (acceptingOrders && !paymentMethods.length) throw invalid({ paymentMethods: 'Choose at least one way to pay, or stop accepting orders.' });
    settings = { acceptingOrders, paymentMethods: [...paymentMethods], sampleData, version: settings.version + 1 };
    audit('settings.store', 'settings', 'store', 'Changed the store settings');
    return settingsView();
  },
};
