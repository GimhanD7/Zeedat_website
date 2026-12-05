import Footer from '../components/Footer.jsx';
import AnnouncementBar from '../components/navigation/AnnouncementBar.jsx';
import Header from '../components/navigation/Header.jsx';
import MobileBottomNav from '../components/navigation/MobileBottomNav.jsx';
import { Toaster } from '../components/ui/index.js';

/**
 * Shared storefront shell: skip link, announcement, sticky header, page
 * content, footer, phone bottom navigation and the toast region.
 */
export default function MainLayout({ children, routeType, onCategory }) {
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
      <Footer onCategory={onCategory} />
      <MobileBottomNav current={routeType} />
      <Toaster />
    </div>
  );
}
