import { lazy, Suspense, useState } from 'react';
import MainLayout from './layouts/MainLayout.jsx';
import HomePage from './pages/HomePage.jsx';
import ProductDetailsPage from './pages/ProductDetailsPage.jsx';
import PlaceholderPage from './pages/PlaceholderPage.jsx';
import useStorefrontRoute from './hooks/useStorefrontRoute.js';
import { products, filterProducts } from './services/catalog.js';

const AdminApp = lazy(() => import('./admin/AdminApp.jsx'));

export default function App() {
  const [category, setCategory] = useState('All tech');
  const [query, setQuery] = useState('');
  const route = useStorefrontRoute();
  const product = route.type === 'product' ? products.find(item => item.id === route.id) : null;
  const visibleProducts = filterProducts(products, category, query);

  function browseCategory(nextCategory) {
    setCategory(nextCategory);
    setQuery('');
  }

  if (route.type === 'admin') {
    return (
      <Suspense fallback={null}>
        <AdminApp section={route.section} />
      </Suspense>
    );
  }

  let page;
  if (route.type === 'home') {
    page = <HomePage category={category} query={query} onQuery={setQuery} onCategory={browseCategory} products={visibleProducts} />;
  } else if (route.type === 'product') {
    page = <ProductDetailsPage key={product?.id || 'not-found'} product={product} onCategory={browseCategory} />;
  } else {
    // Department, brand, search, cart, wishlist, repairs and account pages arrive in later modules.
    page = <PlaceholderPage key={JSON.stringify(route)} route={route} />;
  }

  return <MainLayout routeType={route.type} onCategory={browseCategory}>{page}</MainLayout>;
}
