<?php
declare(strict_types=1);

/*
 * Every endpoint under /api/v1: [method, path, handler, what it needs].
 * utils/Router.php explains the keys (auth, can, csrf, limit). An /admin
 * route must say "can", or "auth" => "staff" when any staff member may use
 * it; backend/tests/api.test.mjs checks this. Reference: docs/api.md.
 */

use Zeedat\Controllers\AccountController as Account;
use Zeedat\Controllers\AdminCatalogueController as Catalogue;
use Zeedat\Controllers\AdminContentController as Content;
use Zeedat\Controllers\AdminController as Admin;
use Zeedat\Controllers\AuthController as Auth;
use Zeedat\Controllers\StoreController as Store;

$customer = ['auth' => 'customer'];
$staff = ['auth' => 'staff'];

return [
    // Store
    ['GET', '/health', Store::health(...)],
    ['GET', '/site', Store::site(...)],
    ['GET', '/products', Store::products(...)],
    ['GET', '/products/lookup', Store::lookup(...)],
    ['GET', '/products/comparable', Store::comparable(...)],
    ['GET', '/products/{slug}', Store::product(...)],
    ['GET', '/search', Store::search(...)],
    ['GET', '/categories', Store::categories(...)],
    ['GET', '/brands', Store::brands(...)],
    ['GET', '/brands/{slug}', Store::brand(...)],
    ['POST', '/cart/quote', Store::quote(...), ['csrf' => false, 'limit' => [600, 600]]],
    ['GET', '/checkout/config', Store::checkoutConfig(...)],
    ['POST', '/checkout/orders', Store::placeOrder(...), ['limit' => [30, 600]]],
    ['GET', '/care/devices', Store::devices(...)],
    ['POST', '/care/requests', Store::requestRepair(...), ['limit' => [10, 3600]]],
    ['POST', '/care/track', Store::trackRepair(...), ['csrf' => false, 'limit' => [20, 600]]],

    // Customer sign-in
    ['GET', '/auth/csrf', Auth::csrf(...), ['limit' => [300, 600]]],
    ['GET', '/auth/session', Auth::session(...)],
    ['POST', '/auth/sign-in', Auth::signIn(...)], // limited per account in AuthService
    ['POST', '/auth/sign-out', Auth::signOut(...)],
    ['POST', '/auth/register', Auth::register(...), ['limit' => [10, 3600]]],
    ['POST', '/auth/password/forgot', Auth::forgotPassword(...), ['limit' => [10, 3600]]],
    ['POST', '/auth/password/check', Auth::checkResetToken(...), ['csrf' => false, 'limit' => [30, 900]]],
    ['POST', '/auth/password/reset', Auth::resetPassword(...), ['limit' => [20, 900]]],

    // Customer account
    ['PATCH', '/account/profile', Account::updateProfile(...), $customer],
    ['PUT', '/account/password', Account::changePassword(...), $customer],
    ['GET', '/account/addresses', Account::addresses(...), $customer],
    ['POST', '/account/addresses', Account::addAddress(...), $customer],
    ['PUT', '/account/addresses/{id}', Account::saveAddress(...), $customer],
    ['DELETE', '/account/addresses/{id}', Account::deleteAddress(...), $customer],
    ['POST', '/account/addresses/{id}/default', Account::setDefaultAddress(...), $customer],
    ['GET', '/account/orders', Account::orders(...), $customer],
    ['GET', '/account/orders/{reference}', Account::order(...), $customer],
    ['GET', '/account/repairs', Account::repairs(...), $customer],
    ['GET', '/account/sessions', Account::sessions(...), $customer],
    ['DELETE', '/account/sessions/others', Account::endOtherSessions(...), $customer],
    ['GET', '/account/cart', Account::cart(...), $customer],
    ['PUT', '/account/cart', Account::saveCart(...), $customer],
    ['POST', '/account/cart/merge', Account::mergeCart(...), $customer],
    ['GET', '/account/wishlist', Account::wishlist(...), $customer],
    ['PUT', '/account/wishlist', Account::saveWishlist(...), $customer],
    ['POST', '/account/wishlist/merge', Account::mergeWishlist(...), $customer],

    // Staff sign-in. The first two are open: they start the session.
    ['GET', '/admin/auth/csrf', Auth::staffCsrf(...), ['limit' => [300, 600]]],
    ['POST', '/admin/auth/sign-in', Auth::staffSignIn(...)],
    ['POST', '/admin/auth/sign-out', Auth::staffSignOut(...), $staff],
    ['PUT', '/admin/auth/password', Auth::staffPassword(...), $staff],
    ['GET', '/admin/session', Auth::staffSession(...), $staff],

    // Dashboard
    ['GET', '/admin/dashboard', Admin::dashboard(...), ['can' => 'dashboard.view']],
    ['GET', '/admin/search', Admin::search(...), $staff], // each group needs its own permission
    ['GET', '/admin/notifications', Admin::notifications(...), $staff],
    ['POST', '/admin/notifications/read', Admin::readNotifications(...), $staff],

    // Products, categories, brands
    ['GET', '/admin/catalogue-options', Catalogue::options(...), ['can' => ['products.view', 'content.view', 'promotions.view']]],
    ['GET', '/admin/products', Catalogue::products(...), ['can' => ['products.view', 'content.view', 'promotions.view']]],
    ['POST', '/admin/products', Catalogue::addProduct(...), ['can' => 'products.manage']],
    ['GET', '/admin/products/lookup', Catalogue::lookup(...), ['can' => ['products.view', 'content.view', 'promotions.view']]],
    ['GET', '/admin/products/export', Catalogue::export(...), ['can' => 'products.view']],
    ['POST', '/admin/products/import/check', Catalogue::checkImport(...), ['can' => 'products.manage']],
    ['POST', '/admin/products/import', Catalogue::import(...), ['can' => 'products.manage']],
    ['GET', '/admin/products/{id}', Catalogue::product(...), ['can' => ['products.view', 'inventory.view']]],
    ['GET', '/admin/products/{id}/edit', Catalogue::editProduct(...), ['can' => 'products.view']],
    ['PUT', '/admin/products/{id}', Catalogue::saveProduct(...), ['can' => 'products.manage']],
    ['POST', '/admin/products/{id}/status', Catalogue::productStatus(...), ['can' => 'products.manage']],
    ['POST', '/admin/products/{id}/duplicate', Catalogue::duplicateProduct(...), ['can' => 'products.manage']],
    ['POST', '/admin/categories', Catalogue::addCategory(...), ['can' => 'products.manage']],
    ['PUT', '/admin/categories/{slug}', Catalogue::saveCategory(...), ['can' => 'products.manage']],
    ['DELETE', '/admin/categories/{slug}', Catalogue::deleteCategory(...), ['can' => 'products.manage']],
    ['POST', '/admin/categories/{slug}/move', Catalogue::moveCategory(...), ['can' => 'products.manage']],
    ['POST', '/admin/brands', Catalogue::addBrand(...), ['can' => 'products.manage']],
    ['PUT', '/admin/brands/{slug}', Catalogue::saveBrand(...), ['can' => 'products.manage']],
    ['DELETE', '/admin/brands/{slug}', Catalogue::deleteBrand(...), ['can' => 'products.manage']],

    // Stock
    ['GET', '/admin/stock', Catalogue::stock(...), ['can' => 'inventory.view']],
    ['GET', '/admin/stock/movements', Catalogue::movements(...), ['can' => 'inventory.view']],
    ['POST', '/admin/stock/{id}/adjustments', Catalogue::adjustStock(...), ['can' => 'inventory.adjust']],
    ['PUT', '/admin/settings/branch-inventory', Catalogue::branchInventory(...), ['can' => 'inventory.adjust']],

    // Orders, customers, repairs
    ['GET', '/admin/orders', Admin::orders(...), ['can' => 'orders.view']],
    ['GET', '/admin/orders/{reference}', Admin::order(...), ['can' => 'orders.view']],
    ['POST', '/admin/orders/{reference}/{action}', Admin::orderAction(...), ['can' => ['orders.manage', 'orders.refund']]], // OrderService checks which one
    ['GET', '/admin/customers', Admin::customers(...), ['can' => 'customers.view']],
    ['GET', '/admin/customers/{id}', Admin::customer(...), ['can' => 'customers.view']],
    ['POST', '/admin/customers/{id}/status', Admin::customerStatus(...), ['can' => 'customers.manage']],
    ['GET', '/admin/repairs', Admin::repairs(...), ['can' => 'repairs.view']],
    ['GET', '/admin/repairs/{reference}', Admin::repair(...), ['can' => 'repairs.view']],
    ['GET', '/admin/repairs/{reference}/attachments/{id}', Admin::repairPhoto(...), ['can' => 'repairs.view']],
    ['POST', '/admin/repairs/{reference}/{action}', Admin::repairAction(...), ['can' => 'repairs.manage']],

    // Website content, media, campaigns, coupons
    ['GET', '/admin/content', Content::documents(...), ['can' => 'content.view']],
    ['GET', '/admin/content/{key}', Content::document(...), ['can' => 'content.view']],
    ['PUT', '/admin/content/{key}', Content::save(...), ['can' => 'content.manage']],
    ['POST', '/admin/content/{key}/publish', Content::publish(...), ['can' => 'content.publish']],
    ['POST', '/admin/content/{key}/discard', Content::discard(...), ['can' => 'content.manage']],
    ['GET', '/admin/media', Content::media(...), ['can' => ['content.view', 'products.view', 'promotions.view']]],
    ['POST', '/admin/media', Content::upload(...), ['can' => ['content.manage', 'products.manage']]],
    ['PATCH', '/admin/media/{id}', Content::updateMedia(...), ['can' => 'content.manage']],
    ['DELETE', '/admin/media/{id}', Content::deleteMedia(...), ['can' => 'content.manage']],
    ['GET', '/admin/campaigns', Content::campaigns(...), ['can' => 'promotions.view']],
    ['POST', '/admin/campaigns', Content::addCampaign(...), ['can' => 'promotions.manage']],
    ['GET', '/admin/campaigns/{id}', Content::campaign(...), ['can' => 'promotions.view']],
    ['PUT', '/admin/campaigns/{id}', Content::saveCampaign(...), ['can' => 'promotions.manage']],
    ['DELETE', '/admin/campaigns/{id}', Content::deleteCampaign(...), ['can' => 'promotions.manage']],
    ['POST', '/admin/campaigns/{id}/status', Content::campaignStatus(...), ['can' => 'promotions.manage']],
    ['GET', '/admin/coupons', Content::coupons(...), ['can' => 'promotions.view']],
    ['POST', '/admin/coupons', Content::addCoupon(...), ['can' => 'promotions.manage']],
    ['PUT', '/admin/coupons/{id}', Content::saveCoupon(...), ['can' => 'promotions.manage']],
    ['DELETE', '/admin/coupons/{id}', Content::deleteCoupon(...), ['can' => 'promotions.manage']],
    ['POST', '/admin/coupons/{id}/status', Content::couponStatus(...), ['can' => 'promotions.manage']],

    // History, staff, settings
    ['GET', '/admin/audit', Admin::audit(...), ['can' => 'audit.view']],
    ['GET', '/admin/staff', Admin::staff(...), ['can' => 'staff.manage']],
    ['POST', '/admin/staff', Admin::addStaff(...), ['can' => 'staff.manage']],
    ['PUT', '/admin/staff/{id}', Admin::saveStaff(...), ['can' => 'staff.manage']],
    ['POST', '/admin/staff/{id}/status', Admin::staffStatus(...), ['can' => 'staff.manage']],
    ['GET', '/admin/settings/store', Admin::settings(...), ['can' => 'settings.manage']],
    ['PUT', '/admin/settings/store', Admin::saveSettings(...), ['can' => 'settings.manage']],
];
