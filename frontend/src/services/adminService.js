/*
 * Admin data boundary. Admin components call these functions only. They use
 * the PHP API with a staff session, or sample records in the browser when the
 * build shows sample data (config/dataSource.js).
 */
import { SAMPLE_MODE } from '../config/dataSource.js';
import { mockAdminBackend } from '../mocks/mockAdminBackend.js';
import { httpAdminBackend } from './adminBackend.http.js';

export const isMockAdminBackend = SAMPLE_MODE;
const backend = SAMPLE_MODE ? mockAdminBackend : httpAdminBackend;

export const getAdminSession = () => backend.getSession();
export const getDashboard = (range, signal) => backend.getDashboard(range, signal);
export const searchAdmin = (query, signal) => backend.search(query, signal);
export const getAdminRecord = (type, id, signal) => backend.getRecord(type, id, signal);
export const listNotifications = () => backend.listNotifications();
export const markNotificationsRead = ids => backend.markNotificationsRead(ids);

/*
 * Management calls, named like their backend methods. Both backends throw
 * ApiError: 401/403 no access, 404 missing, 409 stale or not allowed now,
 * 422 with `fields` for form errors.
 */
export const {
  getCatalogueOptions, listProducts, getProduct, saveProduct, setProductStatus, duplicateProduct, saveTaxonomy, deleteTaxonomy, moveCategory,
  listStock, listMovements, adjustStock, setBranchInventory, exportProducts, checkProductImport, applyProductImport,
  listOrders, getOrder, orderAction, listCustomers, getCustomer, setCustomerStatus, listRepairs, getRepair, repairAction, repairPhotoUrl, listAudit,
  listContent, getContent, saveContent, publishContent, discardContent, lookupProducts, listMedia, uploadMedia, updateMedia, deleteMedia,
  listCampaigns, getCampaign, saveCampaign, setCampaignStatus, deleteCampaign, listCoupons, saveCoupon, setCouponStatus, deleteCoupon,
  listStaff, saveStaff, setStaffStatus, getStoreSettings, saveStoreSettings,
} = backend;

/** Staff sessions. Undefined with sample data, which has no sign-in. */
export const { signIn: signInStaff, signOut: signOutStaff, changePassword: changeStaffPassword } = backend;

/** Mock only: undefined with the real backend, so the role switcher disappears. */
export const previewRole = SAMPLE_MODE ? id => backend.previewRole(id) : undefined;
