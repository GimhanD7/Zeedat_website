import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation, useParams } from 'react-router';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import MainLayout from './layouts/MainLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import CataloguePage from './pages/CataloguePage.jsx';
import ProductDetailsPage from './pages/ProductDetailsPage.jsx';
import ComparePage from './pages/ComparePage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import CartPage from './pages/CartPage.jsx';
import CheckoutPage from './pages/CheckoutPage.jsx';
import OrderConfirmationPage from './pages/OrderConfirmationPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import { RedirectIfSignedIn, RequireAuth } from './components/account/AccountShell.jsx';
import { Container, Skeleton } from './components/ui/index.js';

// Account, ZEEDAT Care and company pages load on first visit (separate chunks), keeping the storefront bundle smaller.
const named = (load, name) => lazy(() => load().then(module => ({ default: module[name] })));
const authPages = () => import('./pages/account/AuthPages.jsx');
const orderPages = () => import('./pages/account/OrderPages.jsx');
const settingsPages = () => import('./pages/account/SettingsPages.jsx');
const SignInPage = named(authPages, 'SignInPage');
const RegisterPage = named(authPages, 'RegisterPage');
const ForgotPasswordPage = named(authPages, 'ForgotPasswordPage');
const ResetPasswordPage = named(authPages, 'ResetPasswordPage');
const OrdersPage = named(orderPages, 'OrdersPage');
const OrderDetailsPage = named(orderPages, 'OrderDetailsPage');
const RepairsPage = named(orderPages, 'RepairsPage');
const AccountWishlistPage = named(orderPages, 'AccountWishlistPage');
const AccountOverviewPage = named(settingsPages, 'AccountOverviewPage');
const AddressesPage = named(settingsPages, 'AddressesPage');
const ProfilePage = named(settingsPages, 'ProfilePage');
const SecurityPage = named(settingsPages, 'SecurityPage');
const carePages = () => import('./pages/care/CarePages.jsx');
const requestPages = () => import('./pages/care/RequestPages.jsx');
const CareHomePage = named(carePages, 'CareHomePage');
const CareServicePage = named(carePages, 'CareServicePage');
const RepairBookingPage = named(requestPages, 'RepairBookingPage');
const RepairRequestedPage = named(requestPages, 'RepairRequestedPage');
const RepairTrackingPage = named(requestPages, 'RepairTrackingPage');
const InfoPage = named(() => import('./pages/company/InfoPages.jsx'), 'InfoPage');
const brandPages = () => import('./pages/company/BrandPages.jsx');
const BrandDirectoryPage = named(brandPages, 'BrandDirectoryPage');
const BrandPage = named(brandPages, 'BrandPage');
// The admin is a separate route tree with its own layout; storefront visitors never download it.
const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

function PageLoading() {
  return (
    <Container className="ac-loading" aria-busy="true">
      <p className="zd-visually-hidden" role="status">Loading…</p>
      <Skeleton height="2.5rem" width="16rem" /><Skeleton height="12rem" />
    </Container>
  );
}
import useStorefrontRoute from './hooks/useStorefrontRoute.js';
import { PRODUCT_ROUTE_PATH } from './utils/productRoute.js';
import { PAYMENT_RETURN_PATH } from './services/paymentService.js';

/** /admin renders the staff dashboard (src/admin/); every other path is the storefront. */
export default function App() {
  const { pathname } = useLocation();
  const isAdmin = /^\/admin(\/|$)/.test(pathname);
  return (
    <AppErrorBoundary resetKey={pathname}>
      {isAdmin ? <Suspense fallback={<PageLoading />}><AdminApp /></Suspense> : <StorefrontApp />}
    </AppErrorBoundary>
  );
}

/**
 * React Router (HashRouter, see main.jsx) matches the product, compare,
 * wishlist, cart, checkout, repairs, brand, information and account routes; the remaining pages still resolve through readRoute() in utils/routes.js and
 * move to <Route> elements as their modules are built.
 */
function StorefrontApp() {
  const route = useStorefrontRoute();
  return (
    <MainLayout routeType={route.type}>
      <Suspense fallback={<PageLoading />}>
      <Routes>
        <Route path={PRODUCT_ROUTE_PATH} element={<ProductRoute />} />
        <Route path="/compare" element={<ComparePage />} />
        <Route path="/wishlist" element={<WishlistPage />} />
        <Route path="/cart" element={<CartPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/checkout/confirmation/:reference" element={<OrderConfirmationPage />} />
        <Route path={PAYMENT_RETURN_PATH} element={<OrderConfirmationPage />} />
        <Route path="/info/:slug" element={<InfoPage />} />
        <Route path="/brands" element={<BrandDirectoryPage />} />
        <Route path="/brands/:slug" element={<BrandPage />} />
        <Route path="/repairs" element={<CareHomePage />} />
        <Route path="/repairs/book" element={<RepairBookingPage />} />
        <Route path="/repairs/track" element={<RepairTrackingPage />} />
        <Route path="/repairs/requested/:reference" element={<RepairRequestedPage />} />
        <Route path="/repairs/:service" element={<CareServicePage />} />
        <Route path="/account/sign-in" element={<RedirectIfSignedIn><SignInPage /></RedirectIfSignedIn>} />
        <Route path="/account/register" element={<RedirectIfSignedIn><RegisterPage /></RedirectIfSignedIn>} />
        <Route path="/account/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/account/reset-password" element={<ResetPasswordPage />} />
        <Route path="/account" element={<RequireAuth><AccountOverviewPage /></RequireAuth>} />
        <Route path="/account/orders" element={<RequireAuth><OrdersPage /></RequireAuth>} />
        <Route path="/account/orders/:reference" element={<RequireAuth><OrderDetailsPage /></RequireAuth>} />
        <Route path="/account/repairs" element={<RequireAuth><RepairsPage /></RequireAuth>} />
        <Route path="/account/wishlist" element={<RequireAuth><AccountWishlistPage /></RequireAuth>} />
        <Route path="/account/addresses" element={<RequireAuth><AddressesPage /></RequireAuth>} />
        <Route path="/account/profile" element={<RequireAuth><ProfilePage /></RequireAuth>} />
        <Route path="/account/security" element={<RequireAuth><SecurityPage /></RequireAuth>} />
        <Route path="/account/settings" element={<Navigate to="/account/profile" replace />} />
        <Route path="*" element={<StorefrontPage route={route} />} />
      </Routes>
      </Suspense>
    </MainLayout>
  );
}

function ProductRoute() {
  const { productSlug } = useParams();
  return <ProductDetailsPage key={productSlug} slug={productSlug} />;
}

function StorefrontPage({ route }) {
  if (route.type === 'home') return <HomePage />;
  if (route.type === 'shop' || route.type === 'category') {
    // Keyed by path only: filter, sort and page changes update the same page instance.
    return <CataloguePage key={`${route.category || 'all'}/${route.sub || ''}`} route={route} />;
  }
  if (route.type === 'search') return <CataloguePage key={`search/${route.query}`} route={route} />;
  return <PlaceholderPage key={JSON.stringify(route)} route={route} />;
}
