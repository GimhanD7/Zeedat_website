<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Models\Order;
use Zeedat\Models\Setting;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;
use Zeedat\Validation\AddressValidator;
use Zeedat\Validation\Rules;

/** Places orders. Prices, discounts, totals and stock come from the database, never from the request. */
final class CheckoutService
{
    /** Delivery and payment choices. Fees and times are null until the owner confirms them. */
    public static function config(): array
    {
        // Card payment needs a payment provider, so it can't be turned on yet.
        $allowed = array_diff(Setting::get('store.payment_methods') ?? [], ['card']);
        return [
            'isSample' => Setting::isSample(), 'acceptingOrders' => Setting::get('store.accepting_orders') === true && $allowed !== [], 'currency' => Contracts::get('checkout.currency'), 'fulfilment' => Contracts::get('checkout.fulfilment'),
            'payment' => array_values(array_filter(Contracts::get('checkout.payment'), fn ($method) => in_array($method['id'], $allowed, true))),
        ];
    }

    public static function placeOrder(array $input, string $idempotencyKey, ?array $customer): array
    {
        $config = self::config();
        if (!$config['acceptingOrders']) {
            throw ApiError::refused('Online orders are not open yet. Your cart is saved on this device.', 'orders-closed');
        }
        if (!preg_match('/^[A-Za-z0-9-]{16,100}$/', $idempotencyKey)) {
            throw new ApiError(400, 'idempotency-key', 'Reload the page and try again.');
        }
        $order = self::readOrder($input, $config);
        $items = PricingService::readItems($input['items'] ?? null);
        if (!$items) {
            throw ApiError::invalid([], 'Your cart is empty.');
        }

        // Sending the same request again (a double click, a lost reply) returns the first order.
        $key = hash('sha256', $idempotencyKey);
        $fingerprint = hash('sha256', json_encode([$order, $items, $customer['customer_id'] ?? null]));
        if ($earlier = self::earlier($key, $fingerprint)) {
            return $earlier;
        }
        try {
            $id = Db::transaction(fn () => self::store($order, $items, $input['expectedTotal'] ?? null, $customer, $key, $fingerprint));
        } catch (\PDOException $error) {
            $earlier = Db::isDuplicate($error) ? self::earlier($key, $fingerprint) : null;
            return $earlier ?? throw $error;
        }
        return Order::receipt($id);
    }

    private static function earlier(string $key, string $fingerprint): ?array
    {
        $row = Db::one('SELECT id, request_hash FROM orders WHERE idempotency_key = ?', [$key]);
        if ($row && !hash_equals((string) $row['request_hash'], $fingerprint)) {
            throw ApiError::refused('This order was already sent with other details. Reload the page and try again.', 'idempotency-key');
        }
        return $row ? Order::receipt($row['id']) : null;
    }

    private static function readOrder(array $input, array $config): array
    {
        $contact = is_array($input['customer'] ?? null) ? $input['customer'] : [];
        $order = ['name' => Text::line($contact['name'] ?? ''), 'email' => Text::email($contact['email'] ?? ''), 'phone' => Text::phone($contact['phone'] ?? ''), 'address' => null, 'notes' => '', 'coupon' => Text::clean($input['discountCode'] ?? '')];
        $errors = Rules::errors(['name' => Rules::name($order['name'], 'your full name'), 'email' => Rules::email($order['email']), 'phone' => Rules::phone($contact['phone'] ?? '')]);

        $chosen = is_array($input['fulfilment'] ?? null) ? $input['fulfilment'] : [];
        $fulfilment = array_column($config['fulfilment'], null, 'id')[Text::clean($chosen['method'] ?? '')] ?? null;
        $payment = array_column($config['payment'], null, 'id')[Text::clean($input['paymentMethod'] ?? '')] ?? null;
        if (!$fulfilment) {
            $errors['fulfilment'] = 'Choose delivery or store pickup.';
        } elseif (!$payment || !in_array($fulfilment['id'], $payment['fulfilment'], true)) {
            $errors['paymentMethod'] = 'Choose how you’d like to pay.';
        }
        if ($fulfilment && $fulfilment['requiresAddress']) {
            [$order['address'], $problems] = AddressValidator::check($chosen['address'] ?? null);
            $order['notes'] = Text::line($chosen['address']['notes'] ?? '');
            $errors += $problems + Rules::errors(['notes' => Rules::max($order['notes'], 200, 'delivery notes')]);
        }
        ApiError::throwIfInvalid($errors, 'Check your details before placing the order.');
        return $order + ['fulfilment' => $fulfilment['id'], 'payment' => $payment['id']];
    }

    /** Runs inside one transaction: everything is stored, or nothing. */
    private static function store(array $order, array $items, mixed $expectedTotal, ?array $customer, string $key, string $fingerprint): int
    {
        $stock = InventoryService::lock(array_values(array_filter(array_column($items, 'variantId'))));
        $lines = PricingService::price($items, $stock);
        if ($problems = array_filter($lines, fn ($line) => $line['issue'] !== null)) {
            $first = reset($problems);
            throw ApiError::refused(($first['name'] ? "{$first['name']}: " : '') . $first['issue'], 'cart-changed');
        }
        $subtotal = PricingService::subtotal($lines);
        $customerId = $customer['customer_id'] ?? self::guest($order);
        $coupon = PricingService::coupon($order['coupon'], $subtotal, $customerId, $order['email'], true);
        $discount = $coupon['discount'] ?? 0;
        $total = $subtotal - $discount;
        // The total the shopper saw is only compared: it never decides the price.
        if ((is_int($expectedTotal) || is_float($expectedTotal)) && (int) round($expectedTotal * 100) !== $total) {
            throw ApiError::refused('Prices changed while you were checking out. Review your cart, then place the order again.', 'price-changed');
        }

        $now = Clock::now();
        $address = $order['address'];
        $reference = Text::reference('ZD');
        $id = Db::insert('orders', [
            'reference' => $reference, 'customer_id' => $customerId, 'fulfilment' => $order['fulfilment'], 'payment_method' => $order['payment'], 'contact_name' => $order['name'], 'contact_email' => $order['email'], 'contact_phone' => $order['phone'],
            'ship_recipient' => $address['recipient'] ?? null, 'ship_line1' => $address['line1'] ?? null, 'ship_line2' => $address['line2'] ?? null, 'ship_city' => $address['city'] ?? null, 'ship_district' => $address['district'] ?? null,
            'ship_province' => $address ? Rules::province($address['district']) : null, 'ship_postal_code' => ($address['postalCode'] ?? '') ?: null, 'ship_notes' => $order['notes'] ?: null,
            'currency' => Contracts::get('checkout.currency'), 'item_count' => array_sum(array_column($lines, 'quantity')), 'subtotal' => Money::decimal($subtotal), 'discount_total' => Money::decimal($discount), 'delivery_fee' => null, 'total' => Money::decimal($total),
            'coupon_id' => $coupon['id'] ?? null, 'coupon_code' => $coupon['code'] ?? null, 'coupon_label' => $coupon['label'] ?? null, 'idempotency_key' => $key, 'request_hash' => $fingerprint, 'placed_at' => $now,
        ]);
        $actor = ['id' => null, 'name' => 'Customer'];
        foreach ($lines as $line) {
            Db::insert('order_items', [
                'order_id' => $id, 'product_id' => $line['productId'], 'variant_id' => $line['variantId'], 'product_name' => $line['name'], 'option_label' => $line['option'], 'sku' => $line['sku'], 'category_slug' => $line['category'], 'image_path' => $line['image'],
                'quantity' => $line['quantity'], 'regular_price' => Money::decimal($line['regular']), 'unit_price' => Money::decimal($line['unit']), 'line_total' => Money::decimal($line['total']),
            ]);
            InventoryService::take($stock, $line['variantId'], $line['quantity'], 'order', $reference, $actor, $id);
        }
        $offline = in_array($order['payment'], ['cash-on-delivery', 'pay-at-store'], true);
        Db::insert('payments', ['order_id' => $id, 'kind' => 'charge', 'status' => $offline ? 'due' : 'awaiting', 'amount' => Money::decimal($total), 'created_at' => $now]);
        Db::insert('order_status_history', ['order_id' => $id, 'status' => 'placed', 'actor_name' => 'Customer', 'created_at' => $now]);
        if ($coupon) {
            Db::insert('coupon_redemptions', ['order_id' => $id, 'coupon_id' => $coupon['id'], 'customer_id' => $customerId, 'email' => $order['email'], 'amount' => Money::decimal($discount), 'created_at' => $now]);
        }
        if ($customer) {
            Db::run('DELETE i FROM cart_items i JOIN carts c ON c.id = i.cart_id WHERE c.customer_id = ?', [$customerId]);
        }
        return $id;
    }

    /** A guest's orders are grouped by email for staff. They never join an account by themselves. */
    public static function guest(array $contact): int
    {
        if (Db::value("SELECT 1 FROM customers WHERE email = ? AND status = 'suspended'", [$contact['email']])) {
            throw ApiError::refused('We can’t take this request online. Contact us for help.', 'not-accepted');
        }
        return Db::value('SELECT id FROM customers WHERE email = ? AND user_id IS NULL ORDER BY id LIMIT 1', [$contact['email']])
            ?? Db::insert('customers', ['user_id' => null, 'name' => $contact['name'], 'email' => $contact['email'], 'phone' => $contact['phone']]);
    }
}
