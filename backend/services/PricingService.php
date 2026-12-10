<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Models\Product;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;

/**
 * The only place that decides what an order costs. It reads ids and quantities
 * from the request and everything else from the database. The same code prices
 * the cart page and the final order.
 */
final class PricingService
{
    private const MAX_LINES = 50;

    /** Reads cart lines: [{ productId, variantId, quantity }]. The same variant twice becomes one line. */
    public static function readItems(mixed $items): array
    {
        $lines = [];
        foreach (is_array($items) ? array_slice(array_values($items), 0, self::MAX_LINES + 1) : [] as $item) {
            $variantId = Text::id($item['variantId'] ?? null);
            $productId = Text::id($item['productId'] ?? null);
            $quantity = $item['quantity'] ?? null;
            if (!is_int($quantity) || $quantity < 1 || $quantity > 1000) {
                throw ApiError::invalid([], 'One of the quantities in your cart is not valid. Update your cart and try again.');
            }
            $key = $variantId ?? "product-{$productId}";
            $lines[$key] = ['productId' => $productId, 'variantId' => $variantId, 'quantity' => ($lines[$key]['quantity'] ?? 0) + $quantity];
        }
        if (count($lines) > self::MAX_LINES) {
            throw ApiError::invalid([], 'A cart can hold up to ' . self::MAX_LINES . ' different items.');
        }
        return array_values($lines);
    }

    /**
     * Prices lines from readItems(). `stock` comes from InventoryService::lock()
     * while ordering; without it the current stock is read.
     * Amounts are in cents. `issue` is null when the line can be ordered.
     */
    public static function price(array $lines, ?array $stock = null): array
    {
        $ids = array_values(array_filter(array_column($lines, 'variantId')));
        $rows = $ids ? array_column(Db::all(
            'SELECT v.id, v.product_id, v.sku, v.price, v.promo_price, v.is_active, v.retired_at, p.name, p.slug, p.status, p.promo_from, p.promo_to, c.slug AS category, c.is_visible, COALESCE(st.quantity, 0) AS quantity,
                (SELECT m.path FROM product_images x JOIN media m ON m.id = x.media_id WHERE x.product_id = p.id ORDER BY x.position LIMIT 1) AS image
             FROM product_variants v JOIN products p ON p.id = v.product_id JOIN categories c ON c.id = p.category_id LEFT JOIN ' . Product::STOCK . ' st ON st.variant_id = v.id WHERE v.id IN (' . Db::marks($ids) . ')',
            $ids
        ), null, 'id') : [];
        $names = Product::variantNames($ids);
        $branches = array_column(InventoryService::branches(), 'id', 'id');
        $most = Contracts::get('checkout.maxLineQuantity');
        $priced = [];
        foreach ($lines as $line) {
            $row = $rows[$line['variantId'] ?? 0] ?? null;
            $listed = $row && $row['status'] === 'published' && $row['is_visible'] && $row['is_active'] && $row['retired_at'] === null && ($line['productId'] === null || $line['productId'] === $row['product_id']);
            $available = !$listed ? 0 : ($stock === null ? (int) $row['quantity'] : array_sum(array_intersect_key($stock[$row['id']] ?? [], $branches)));
            $limit = min($most, $available);
            [$price, $regular] = $listed ? Product::priceNow($row, Product::promoRuns($row)) : [null, null];
            $unit = $price === null ? null : Money::cents($price);
            $issue = match (true) {
                !$listed => 'This item is no longer available. Remove it to continue.',
                $unit === null => 'This item has no confirmed price yet. Remove it to continue.',
                $available <= 0 => 'This item is out of stock. Remove it to continue.',
                $line['quantity'] > $limit => $available < $most ? "Only {$available} left. Reduce the quantity." : "You can order up to {$most} of each item.",
                default => null,
            };
            $priced[] = [
                'productId' => $row['product_id'] ?? $line['productId'], 'variantId' => $line['variantId'], 'quantity' => $line['quantity'],
                'name' => $row['name'] ?? null, 'slug' => $row['slug'] ?? null, 'sku' => $row['sku'] ?? null, 'option' => $names[$line['variantId'] ?? 0] ?? null, 'category' => $row['category'] ?? null, 'image' => $row['image'] ?? null,
                'limit' => $limit, 'unit' => $unit, 'regular' => $regular === null ? $unit : Money::cents($regular), 'total' => $issue === null ? $unit * $line['quantity'] : null, 'issue' => $issue,
            ];
        }
        return $priced;
    }

    public static function subtotal(array $priced): int
    {
        return array_sum(array_map(fn ($line) => $line['total'] ?? 0, $priced));
    }

    /**
     * Checks a discount code against the subtotal and returns
     * { id, code, label, discount (cents) } or throws with the reason.
     * With $lock the code stays locked until the order is stored, so a usage
     * limit also holds when several people order at once.
     */
    public static function coupon(mixed $input, int $subtotal, ?int $customerId, ?string $email, bool $lock = false): ?array
    {
        $code = preg_replace('/\s+/', '', mb_strtoupper(Text::clean($input)));
        if ($code === '') {
            return null;
        }
        $refuse = fn (string $message) => ApiError::invalid(['coupon' => $message], $message);
        if (!preg_match('/^[A-Z0-9-]{1,40}$/', $code)) {
            throw $refuse('Discount codes use letters, numbers and dashes only.');
        }
        $coupon = Db::one('SELECT * FROM coupons WHERE code = ?' . ($lock ? ' FOR UPDATE' : ''), [$code]);
        $today = Clock::today();
        if (!$coupon || $coupon['status'] !== 'active' || ($coupon['starts_on'] !== null && $today < $coupon['starts_on'])) {
            throw $refuse("“{$code}” isn’t a valid code. Check the spelling and try again.");
        }
        if ($coupon['ends_on'] !== null && $today > $coupon['ends_on']) {
            throw $refuse("“{$code}” has expired.");
        }
        // A locking read sees orders that were stored while this one waited.
        $count = fn (string $where, array $params) => (int) Db::value("SELECT COUNT(*) FROM coupon_redemptions WHERE coupon_id = ? AND released_at IS NULL {$where}" . ($lock ? ' FOR UPDATE' : ''), [$coupon['id'], ...$params]);
        if ($coupon['usage_limit'] !== null && $count('', []) >= $coupon['usage_limit']) {
            throw $refuse("“{$code}” is no longer available.");
        }
        if ($coupon['per_customer_limit'] !== null && ($customerId !== null || $email !== null) && $count('AND (customer_id = ? OR email = ?)', [$customerId ?? 0, $email ?? '']) >= $coupon['per_customer_limit']) {
            throw $refuse("You have already used “{$code}”.");
        }
        if ($coupon['min_subtotal'] !== null && $subtotal < Money::cents($coupon['min_subtotal'])) {
            throw $refuse("“{$code}” needs a subtotal of " . Money::label(Money::cents($coupon['min_subtotal'])) . ' or more.');
        }
        $value = Money::cents($coupon['value']);
        // value is a percentage with two decimals: 10.00 -> 1000. Half a cent rounds up.
        $discount = $coupon['type'] === 'percent' ? intdiv($subtotal * $value + 5000, 10000) : $value;
        if ($coupon['max_discount'] !== null) {
            $discount = min($discount, Money::cents($coupon['max_discount']));
        }
        $label = $coupon['description'] !== '' ? $coupon['description'] : ($coupon['type'] === 'percent' ? ($value / 100) . '% off' : Money::label($value) . ' off');
        return ['id' => $coupon['id'], 'code' => $code, 'label' => $label, 'discount' => min($discount, $subtotal)];
    }

    /** The cart page: every line with its price or its problem, and provisional totals. */
    public static function quote(array $input, ?array $customer): array
    {
        $lines = self::price(self::readItems($input['items'] ?? null));
        $subtotal = self::subtotal($lines);
        $coupon = null;
        $couponMessage = null;
        try {
            $coupon = self::coupon($input['coupon'] ?? '', $subtotal, $customer['customer_id'] ?? null, $customer['email'] ?? null);
        } catch (ApiError $error) {
            $couponMessage = $error->getMessage();
        }
        $discount = $coupon['discount'] ?? 0;
        return [
            'lines' => array_map(fn ($line) => [
                'productId' => (string) $line['productId'], 'variantId' => $line['variantId'] === null ? null : (string) $line['variantId'], 'quantity' => $line['quantity'], 'limit' => $line['limit'],
                'unitPrice' => $line['unit'] === null ? null : Money::toNumber($line['unit']), 'total' => $line['total'] === null ? null : Money::toNumber($line['total']), 'issue' => $line['issue'],
            ], $lines),
            'subtotal' => Money::toNumber($subtotal), 'discount' => Money::toNumber($discount), 'discountCode' => $coupon['code'] ?? null, 'discountLabel' => $coupon['label'] ?? null, 'couponMessage' => $couponMessage,
            'deliveryFee' => null, 'feesPending' => true, 'total' => Money::toNumber($subtotal - $discount), 'currency' => Contracts::get('checkout.currency'),
            'valid' => $lines !== [] && !array_filter($lines, fn ($line) => $line['issue'] !== null),
        ];
    }
}
