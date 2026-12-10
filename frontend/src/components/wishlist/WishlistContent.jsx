import { Heart } from 'lucide-react';
import { Button, EmptyState, ErrorState, LoadingRegion, Skeleton } from '../ui/index.js';
import WishlistItem from './WishlistItem.jsx';
import { toast } from '../../store/toastStore.js';
import { useWishlistStore } from '../../store/wishlistStore.js';
import useProducts from '../../hooks/useProducts.js';
import { shopHref } from '../../utils/routes.js';
import '../../styles/catalogue.css';
import '../../styles/compare.css';

/**
 * Saved products, newest first: used by #/wishlist and the account
 * dashboard (#/account/wishlist). Prices and stock are read from the
 * catalogue on every render; the list stores ids only.
 */
export default function WishlistContent({ onCleared }) {
  const items = useWishlistStore(state => state.items);
  const { status, products, retry } = useProducts(items.map(item => item.productId));
  const entries = items.map(item => ({ item, product: products.find(product => product.id === item.productId) })).reverse();
  const listed = entries.filter(entry => entry.product);
  const unlisted = entries.filter(entry => !entry.product);

  function clearAll() {
    const previous = useWishlistStore.getState().items;
    useWishlistStore.getState().clear();
    toast.info('Wishlist cleared', {
      message: `${previous.length} ${previous.length === 1 ? 'item' : 'items'} removed.`,
      action: { label: 'Undo', onClick: () => useWishlistStore.getState().hydrate({ items: previous, updatedAt: Date.now() }) },
    });
    onCleared?.();
  }

  function removeUnlisted() {
    for (const { item } of unlisted) useWishlistStore.getState().remove(item.productId);
  }

  if (!items.length) {
    return (
      <EmptyState icon={<Heart size={28} />} headingLevel={2} title="Your wishlist is empty"
        actions={<Button href={shopHref()}>Browse products</Button>}>
        Tap the heart on any product to save it here. Prices and stock are checked again each time you visit.
      </EmptyState>
    );
  }

  if (status === 'error') {
    return <ErrorState title="We couldn’t load your wishlist" headingLevel={2} actions={<Button onClick={retry}>Try again</Button>}>Your saved items are safe. Check your connection and try again.</ErrorState>;
  }
  if (status === 'loading') return <LoadingRegion loading label="Loading your wishlist"><Skeleton height="8rem" /><Skeleton height="8rem" /></LoadingRegion>;

  return (
    <>
      <div className="cw-wish-toolbar">
        <p role="status">{items.length} saved {items.length === 1 ? 'item' : 'items'}</p>
        <Button size="sm" variant="ghost" onClick={clearAll}>Clear wishlist</Button>
      </div>
      {listed.length > 0 && (
        <ul className="cw-wish-list" aria-label="Saved products">
          {listed.map(({ item, product }) => <WishlistItem key={item.productId} item={item} product={product} />)}
        </ul>
      )}
      {unlisted.length > 0 && (
        <div className="cw-unlisted" role="note">
          <p>{unlisted.length === 1 ? '1 saved item is' : `${unlisted.length} saved items are`} no longer listed in the store.</p>
          <Button size="sm" variant="outline" onClick={removeUnlisted}>Remove {unlisted.length === 1 ? 'it' : 'them'}</Button>
        </div>
      )}
    </>
  );
}
