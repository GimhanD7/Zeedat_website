import CompareTray from '../components/catalogue/CompareTray.jsx';
import { MiniCart } from '../components/cart/CartComponents.jsx';
import SiteFooter from '../components/footer/SiteFooter.jsx';
import AnnouncementBar from '../components/navigation/AnnouncementBar.jsx';
import Header from '../components/navigation/Header.jsx';
import MobileBottomNav from '../components/navigation/MobileBottomNav.jsx';
import { useEffect } from 'react';
import { Toaster } from '../components/ui/index.js';
import { useAuthStore } from '../store/authStore.js';
import '../styles/compare.css';

/**
 * Shared storefront shell: skip link, announcement, sticky header, page
 * content, footer, phone bottom navigation, the comparison tray (hidden on
 * the comparison, cart and checkout pages), the mini cart drawer and the
 * toast region.
 */
export default function MainLayout({ children, routeType }) {
  // Ask the server (mock for now) who is signed in, once per page load.
  useEffect(() => { useAuthStore.getState().init(); }, []);

  // Focus <main> directly: changing the hash to #main would be read as a route change.
  function skipToContent(event) {
    event.preventDefault();
    const main = document.getElementById('main');
    main?.focus();
    main?.scrollIntoView();
  }

  return (
    <div className="zd-app">
      <a className="skip-link" href="#main" onClick={skipToContent}>Skip to content</a>
      <AnnouncementBar />
      <Header />
      <main id="main" tabIndex={-1}>{children}</main>
      <SiteFooter />
      {!['cart', 'checkout', 'order-confirmation', 'compare'].includes(routeType) && <CompareTray />}
      <MiniCart />
      <MobileBottomNav current={routeType} />
      <Toaster />
    </div>
  );
}

