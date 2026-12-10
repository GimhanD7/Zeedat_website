<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\Session;
use Zeedat\Models\Order;
use Zeedat\Models\User;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Text;
use Zeedat\Validation\AddressValidator;
use Zeedat\Validation\Rules;

/**
 * The signed-in customer's own data. Every query carries the customer id from
 * the session, so another customer's record answers "not found".
 */
final class AccountService
{
    private static function customerId(): int
    {
        return Auth::customer()['customer_id'];
    }

    public static function updateProfile(array $input): array
    {
        $me = Auth::customer();
        $first = Text::line($input['firstName'] ?? $me['first_name']);
        $last = Text::line($input['lastName'] ?? $me['last_name']);
        $email = array_key_exists('email', $input) ? Text::email($input['email']) : $me['email'];
        $phone = array_key_exists('phone', $input) ? Text::clean($input['phone']) : ($me['phone'] ?? '');
        $marketing = is_bool($input['marketingEmails'] ?? null) ? $input['marketingEmails'] : (bool) $me['marketing_emails'];
        ApiError::throwIfInvalid(Rules::errors([
            'firstName' => Rules::name($first, 'your first name'), 'lastName' => Rules::name($last, 'your last name'), 'email' => Rules::email($email), 'phone' => $phone === '' ? null : Rules::phone($phone),
        ]));
        $taken = new ApiError(409, 'email-taken', 'An account already uses this email.', ['email' => 'An account already uses this email.']);
        if ($email !== $me['email']) {
            AuthService::confirmPassword($me['id'], is_string($input['currentPassword'] ?? null) ? $input['currentPassword'] : '', 'Enter your current password to change your email.');
            if (User::emailTaken($email, $me['id'])) {
                throw $taken;
            }
        }
        try {
            Db::transaction(function () use ($me, $first, $last, $email, $phone, $marketing) {
                Db::run('UPDATE users SET first_name = ?, last_name = ?, email = ?, phone = ?, version = version + 1 WHERE id = ?', [$first, $last, $email, Text::phone($phone), $me['id']]);
                Db::run('UPDATE customers SET name = ?, email = ?, phone = ?, marketing_emails = ?, version = version + 1 WHERE id = ?', ["{$first} {$last}", $email, Text::phone($phone), $marketing, $me['customer_id']]);
            });
        } catch (\PDOException $error) {
            throw Db::isDuplicate($error) ? $taken : $error;
        }
        Auth::forget();
        return ['user' => User::profile(Auth::customer())];
    }

    /* ---------- Addresses ---------- */

    public static function addresses(): array
    {
        return array_map(fn ($row) => [
            'id' => (string) $row['id'], 'label' => $row['label'], 'recipient' => $row['recipient'], 'phone' => $row['phone'], 'line1' => $row['line1'], 'line2' => $row['line2'], 'city' => $row['city'], 'district' => $row['district'],
            'postalCode' => $row['postal_code'] ?? '', 'isDefault' => (bool) $row['is_default'],
        ], Db::all('SELECT * FROM customer_addresses WHERE customer_id = ? ORDER BY id', [self::customerId()]));
    }

    public static function saveAddress(?int $id, array $input): array
    {
        [$address, $errors] = AddressValidator::check($input);
        $label = Text::line($input['label'] ?? '');
        $phone = Text::clean($input['phone'] ?? '');
        ApiError::throwIfInvalid($errors + Rules::errors(['label' => Rules::max($label, 40, 'the label'), 'phone' => $phone === '' ? null : Rules::phone($phone)]));
        $customerId = self::customerId();
        $saved = Db::transaction(function () use ($id, $address, $label, $phone, $input, $customerId) {
            // Locking the customer keeps "one default" and the limit true when two tabs save at once.
            Db::value('SELECT id FROM customers WHERE id = ? FOR UPDATE', [$customerId]);
            $count = (int) Db::value('SELECT COUNT(*) FROM customer_addresses WHERE customer_id = ?', [$customerId]);
            if ($id !== null) {
                self::mine($id);
            } elseif ($count >= Contracts::get('account.maxAddresses')) {
                throw new ApiError(400, 'too-many-addresses', 'You can save up to ' . Contracts::get('account.maxAddresses') . ' addresses. Delete one to add another.');
            }
            $row = ['label' => $label, 'recipient' => $address['recipient'], 'phone' => Text::phone($phone), 'line1' => $address['line1'], 'line2' => $address['line2'], 'city' => $address['city'], 'district' => $address['district'], 'postal_code' => $address['postalCode'] ?: null];
            if ($id === null) {
                $id = Db::insert('customer_addresses', $row + ['customer_id' => $customerId]);
            } else {
                Db::update('customer_addresses', $row, ['id' => $id, 'customer_id' => $customerId]);
            }
            if ($count === 0 || ($input['isDefault'] ?? false) === true) {
                self::makeDefault($id, $customerId);
            }
            return (string) $id;
        });
        $addresses = self::addresses();
        return ['address' => array_values(array_filter($addresses, fn ($item) => $item['id'] === $saved))[0], 'addresses' => $addresses];
    }

    public static function deleteAddress(int $id): array
    {
        $customerId = self::customerId();
        Db::transaction(function () use ($id, $customerId) {
            $wasDefault = (bool) self::mine($id)['is_default'];
            Db::run('DELETE FROM customer_addresses WHERE id = ? AND customer_id = ?', [$id, $customerId]);
            $next = $wasDefault ? Db::value('SELECT MIN(id) FROM customer_addresses WHERE customer_id = ?', [$customerId]) : null;
            if ($next !== null) {
                self::makeDefault($next, $customerId);
            }
        });
        return ['addresses' => self::addresses()];
    }

    public static function setDefaultAddress(int $id): array
    {
        self::mine($id);
        Db::transaction(fn () => self::makeDefault($id, self::customerId()));
        return ['addresses' => self::addresses()];
    }

    private static function mine(int $id): array
    {
        return Db::one('SELECT id, is_default FROM customer_addresses WHERE id = ? AND customer_id = ?', [$id, self::customerId()]) ?? throw ApiError::notFound('address');
    }

    private static function makeDefault(int $id, int $customerId): void
    {
        Db::run('UPDATE customer_addresses SET is_default = (id = ?) WHERE customer_id = ?', [$id, $customerId]);
    }

    /* ---------- Orders and sessions ---------- */

    public static function order(string $reference): array
    {
        $order = Order::ofCustomer(self::customerId(), $reference)[0] ?? throw new ApiError(404, 'not-found', 'We couldn’t find that order in your account.');
        return ['order' => $order, 'address' => $order['address']];
    }

    public static function sessions(): array
    {
        $current = Session::for('customer')->id();
        $rows = Db::all("SELECT id, user_agent, last_active_at FROM sessions WHERE user_id = ? AND area = 'customer' ORDER BY last_active_at DESC LIMIT 50", [Auth::customer()['id']]);
        // The stored id is already a hash. Only a short piece of it leaves the server, as a list key.
        return ['sessions' => array_map(fn ($row) => ['id' => substr($row['id'], 0, 12), 'device' => self::device($row['user_agent'] ?? ''), 'current' => $row['id'] === $current, 'lastActiveAt' => Clock::iso($row['last_active_at'])], $rows)];
    }

    private static function device(string $agent): string
    {
        $first = fn (array $names) => array_values(array_filter($names, fn ($name, $part) => str_contains($agent, $part), ARRAY_FILTER_USE_BOTH))[0] ?? null;
        $browser = $first(['Edg' => 'Edge', 'OPR' => 'Opera', 'SamsungBrowser' => 'Samsung Internet', 'Firefox' => 'Firefox', 'Chrome' => 'Chrome', 'Safari' => 'Safari']) ?? 'A browser';
        $system = $first(['Android' => 'Android', 'iPhone' => 'iPhone', 'iPad' => 'iPad', 'Windows' => 'Windows', 'Mac OS' => 'macOS', 'Linux' => 'Linux']);
        return $system ? "{$browser} on {$system}" : $browser;
    }

    /* ---------- Cart and wishlist ---------- */

    public static function cart(): array
    {
        $rows = Db::all('SELECT i.variant_id, v.product_id, i.quantity FROM cart_items i JOIN carts c ON c.id = i.cart_id JOIN product_variants v ON v.id = i.variant_id WHERE c.customer_id = ? ORDER BY i.position, i.added_at', [self::customerId()]);
        return ['items' => array_map(fn ($row) => ['productId' => (string) $row['product_id'], 'variantId' => (string) $row['variant_id'], 'quantity' => $row['quantity']], $rows)];
    }

    /**
     * Replaces the saved cart. With merge (right after signing in), items of
     * this device are added: for an item in both, the larger quantity stays.
     */
    public static function saveCart(array $input, bool $merge): array
    {
        $items = PricingService::readItems($input['items'] ?? null);
        $most = Contracts::get('checkout.maxLineQuantity');
        Db::transaction(function () use ($items, $merge, $most) {
            $cartId = self::listId('carts');
            $wanted = [];
            foreach ($merge ? self::cart()['items'] : [] as $item) {
                $wanted[(int) $item['variantId']] = $item['quantity'];
            }
            foreach ($items as $item) {
                if ($item['variantId'] !== null) {
                    $wanted[$item['variantId']] = min($most, max($item['quantity'], $wanted[$item['variantId']] ?? 0));
                }
            }
            $wanted = array_slice($wanted, 0, 50, true);
            $known = $wanted ? Db::column('SELECT id FROM product_variants WHERE retired_at IS NULL AND id IN (' . Db::marks($wanted) . ')', array_keys($wanted)) : [];
            Db::run('DELETE FROM cart_items WHERE cart_id = ?', [$cartId]);
            $position = 0;
            foreach ($wanted as $variantId => $quantity) {
                if (in_array($variantId, $known, true)) {
                    Db::insert('cart_items', ['cart_id' => $cartId, 'variant_id' => $variantId, 'quantity' => $quantity, 'position' => $position++]);
                }
            }
        });
        return self::cart();
    }

    /** The customer's cart or wishlist row, created on first use and locked. */
    private static function listId(string $table): int
    {
        $customerId = self::customerId();
        Db::run("INSERT IGNORE INTO {$table} (customer_id) VALUES (?)", [$customerId]);
        return Db::value("SELECT id FROM {$table} WHERE customer_id = ? FOR UPDATE", [$customerId]);
    }

    public static function wishlist(): array
    {
        $rows = Db::all('SELECT i.product_id, i.variant_id, ROUND(UNIX_TIMESTAMP(i.added_at) * 1000) AS added FROM wishlist_items i JOIN wishlists w ON w.id = i.wishlist_id WHERE w.customer_id = ? ORDER BY i.added_at, i.product_id', [self::customerId()]);
        return ['items' => array_map(fn ($row) => ['productId' => (string) $row['product_id'], 'variantId' => $row['variant_id'] === null ? null : (string) $row['variant_id'], 'addedAt' => (int) $row['added']], $rows)];
    }

    /** Replaces the list, or joins it with this device's list: the entry added last wins. */
    public static function saveWishlist(array $input, bool $merge): array
    {
        $most = Contracts::get('catalogue.maxWishlist');
        Db::transaction(function () use ($input, $merge, $most) {
            $listId = self::listId('wishlists');
            $wanted = [];
            foreach ([...($merge ? self::wishlist()['items'] : []), ...array_slice(is_array($input['items'] ?? null) ? array_values($input['items']) : [], 0, 500)] as $item) {
                $productId = Text::id($item['productId'] ?? null);
                $added = is_int($item['addedAt'] ?? null) ? max(0, min($item['addedAt'], time() * 1000)) : time() * 1000;
                if ($productId !== null && (!isset($wanted[$productId]) || $added > $wanted[$productId]['added'])) {
                    $wanted[$productId] = ['variant' => Text::id($item['variantId'] ?? null), 'added' => $added];
                }
            }
            uasort($wanted, fn ($a, $b) => $a['added'] <=> $b['added']);
            $wanted = array_slice($wanted, -$most, null, true);
            $known = $wanted ? Db::column('SELECT id FROM products WHERE id IN (' . Db::marks($wanted) . ')', array_keys($wanted)) : [];
            $variants = $wanted ? array_column(Db::all('SELECT id, product_id FROM product_variants WHERE retired_at IS NULL AND product_id IN (' . Db::marks($wanted) . ')', array_keys($wanted)), 'product_id', 'id') : [];
            Db::run('DELETE FROM wishlist_items WHERE wishlist_id = ?', [$listId]);
            foreach ($wanted as $productId => $item) {
                if (in_array($productId, $known, true)) {
                    $variant = ($variants[$item['variant'] ?? 0] ?? null) === $productId ? $item['variant'] : null;
                    Db::insert('wishlist_items', ['wishlist_id' => $listId, 'product_id' => $productId, 'variant_id' => $variant, 'added_at' => gmdate('Y-m-d H:i:s', intdiv($item['added'], 1000)) . sprintf('.%03d', $item['added'] % 1000)]);
                }
            }
        });
        return self::wishlist();
    }
}
