import { useEffect } from 'react';
import { Breadcrumbs, Container, Eyebrow } from '../components/ui/index.js';
import WishlistContent from '../components/wishlist/WishlistContent.jsx';
import { useAuthStore } from '../store/authStore.js';
import { accountHref, homeHref, signInHref } from '../utils/routes.js';

const SITE_TITLE = 'ZEEDAT — Connecting You, Always.';

/**
 * #/wishlist (React Router). Products saved on this device, and in the account
 * of signed-in customers (services/accountSync.js), who also see the list in
 * their dashboard (#/account/wishlist).
 */
export default function WishlistPage() {
  const signedIn = useAuthStore(state => state.status === 'signed-in');
  const focusTitle = () => document.getElementById('page-title')?.focus({ preventScroll: true });

  useEffect(() => {
    document.title = 'Wishlist | ZEEDAT';
    focusTitle();
    return () => { document.title = SITE_TITLE; };
  }, []);

  return (
    <div className="cw-page">
      <Container>
        <Breadcrumbs className="cw-breadcrumbs" items={[{ label: 'Home', href: homeHref() }, { label: 'Wishlist' }]} />
        <header className="cw-head">
          <Eyebrow>Saved for later</Eyebrow>
          <h1 className="cw-head__title" id="page-title" tabIndex={-1}>Wishlist</h1>
          <p className="cw-head__lede">
            {signedIn
              ? <>Saved in <a href={accountHref('wishlist')}>your account</a>, so it’s here on every device you sign in on.</>
              : <>Saved on this device. <a href={signInHref('/wishlist')}>Sign in</a> to keep it in your account.</>}
          </p>
        </header>
        <WishlistContent onCleared={focusTitle} />
      </Container>
    </div>
  );
}
