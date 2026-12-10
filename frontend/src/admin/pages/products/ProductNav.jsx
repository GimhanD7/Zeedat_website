import SubNav from '../../components/SubNav.jsx';

export default function ProductNav() {
  return (
    <SubNav label="Product pages" items={[
      { to: '/admin/products', label: 'Products', end: true }, { to: '/admin/products/categories', label: 'Categories' },
      { to: '/admin/products/brands', label: 'Brands' }, { to: '/admin/products/import-export', label: 'Import and export' },
    ]} />
  );
}
