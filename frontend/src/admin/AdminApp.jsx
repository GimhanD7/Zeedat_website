import { lazy, useEffect } from 'react';
import { Route, Routes } from 'react-router';
import '../styles/admin.css';
import { ADMIN_SECTIONS } from '../config/admin.js';
import { loadSite } from '../services/siteService.js';
import AdminLayout from './layout/AdminLayout.jsx';
import PermissionGate from './components/PermissionGate.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import AdminNotFoundPage from './pages/AdminNotFoundPage.jsx';

const named = (load, name) => lazy(() => load().then(module => ({ default: module[name] })));
const ProductsPage = lazy(() => import('./pages/products/ProductsPage.jsx'));
const ProductFormPage = lazy(() => import('./pages/products/ProductFormPage.jsx'));
const CategoriesPage = named(() => import('./pages/products/TaxonomyPages.jsx'), 'CategoriesPage');
const BrandsPage = named(() => import('./pages/products/TaxonomyPages.jsx'), 'BrandsPage');
const ImportExportPage = lazy(() => import('./pages/products/ImportExportPage.jsx'));
const InventoryPage = lazy(() => import('./pages/InventoryPage.jsx'));
const StockHistoryPage = named(() => import('./pages/InventoryPage.jsx'), 'StockHistoryPage');
const OrdersPage = lazy(() => import('./pages/orders/OrdersPage.jsx'));
const OrderPage = lazy(() => import('./pages/orders/OrderPage.jsx'));
const CustomersPage = lazy(() => import('./pages/customers/CustomersPage.jsx'));
const CustomerPage = lazy(() => import('./pages/customers/CustomerPage.jsx'));
const RepairsPage = lazy(() => import('./pages/repairs/RepairsPage.jsx'));
const RepairPage = lazy(() => import('./pages/repairs/RepairPage.jsx'));
const contentPages = () => import('./pages/content/ContentPages.jsx');
const ContentOverviewPage = named(contentPages, 'ContentOverviewPage');
const NavigationPage = named(contentPages, 'NavigationPage');
const FooterPage = named(contentPages, 'FooterPage');
const BusinessPage = named(contentPages, 'BusinessPage');
const SeoPage = named(contentPages, 'SeoPage');
const MediaPage = named(contentPages, 'MediaPage');
const HomepageEditorPage = lazy(() => import('./pages/content/HomepageEditor.jsx'));
const PreviewPage = lazy(() => import('./pages/content/PreviewPage.jsx'));
const campaignPages = () => import('./pages/promotions/CampaignPages.jsx');
const CampaignsPage = named(campaignPages, 'CampaignsPage');
const CampaignPage = named(campaignPages, 'CampaignPage');
const CouponsPage = lazy(() => import('./pages/promotions/CouponsPage.jsx'));
const StaffPage = lazy(() => import('./pages/settings/StaffPage.jsx'));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage.jsx'));

/** Pages of each section: [path within the section, element, permission if not the section's own]. */
const PAGES = {
  dashboard: [['', <DashboardPage />]],
  products: [
    ['', <ProductsPage />], ['new', <ProductFormPage />, 'products.manage'], ['categories', <CategoriesPage />], ['brands', <BrandsPage />],
    ['import-export', <ImportExportPage />], [':productId', <ProductFormPage />],
  ],
  inventory: [['', <InventoryPage />], ['history', <StockHistoryPage />]],
  orders: [['', <OrdersPage />], [':reference', <OrderPage />]],
  customers: [['', <CustomersPage />], [':customerId', <CustomerPage />]],
  repairs: [['', <RepairsPage />], [':reference', <RepairPage />]],
  content: [
    ['', <ContentOverviewPage />], ['homepage', <HomepageEditorPage />], ['navigation', <NavigationPage />], ['footer', <FooterPage />],
    ['business', <BusinessPage />], ['seo', <SeoPage />], ['media', <MediaPage />],
  ],
  promotions: [['', <CampaignsPage />], ['new', <CampaignPage />, 'promotions.manage'], ['coupons', <CouponsPage />], [':campaignId', <CampaignPage />]],
  staff: [['', <StaffPage />]],
  settings: [['', <SettingsPage />]],
};

/**
 * The /admin route tree, generated from config/admin.js so each section's
 * path and permission are declared once. PermissionGate only keeps the
 * interface tidy: access is decided by the API (docs/admin.md).
 */
export default function AdminApp() {
  // Staff who go on to the store see the content, menus and settings they just changed.
  useEffect(() => () => { loadSite(); }, []);
  // Browser translation moves text out of React's hands, which can break the page while staff work.
  useEffect(() => {
    document.documentElement.translate = false;
    return () => { document.documentElement.translate = true; };
  }, []);
  return (
    <Routes>
      {/* Shown inside the content editor's preview frame, without the admin layout. */}
      <Route path="/admin/preview" element={<PreviewPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        {ADMIN_SECTIONS.flatMap(section => PAGES[section.id].map(([sub, page, permission]) => {
          const path = [section.path, sub].filter(Boolean).join('/');
          const element = <PermissionGate permission={permission || section.permission}>{page}</PermissionGate>;
          return path ? <Route key={path} path={path} element={element} /> : <Route key="index" index element={element} />;
        }))}
        <Route path="*" element={<AdminNotFoundPage />} />
      </Route>
    </Routes>
  );
}
