<?php
declare(strict_types=1);

namespace Zeedat\Models;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;

/** Reads orders. Changes are in services/CheckoutService.php and services/OrderService.php. */
final class Order
{
    /** One charge per order; an open refund request replaces its status. */
    private const PAYMENT = "CASE WHEN EXISTS (SELECT 1 FROM payments r WHERE r.order_id = o.id AND r.kind = 'refund' AND r.status = 'requested') THEN 'refund-requested' ELSE ch.status END";
    private const FROM = "FROM orders o JOIN customers cu ON cu.id = o.customer_id JOIN payments ch ON ch.order_id = o.id AND ch.kind = 'charge'";

    /** @return array<int, list<array>> order items by order id */
    private static function lines(array $orderIds): array
    {
        $lines = [];
        foreach ($orderIds ? Db::all('SELECT * FROM order_items WHERE order_id IN (' . Db::marks($orderIds) . ') ORDER BY id', $orderIds) : [] as $row) {
            $lines[$row['order_id']][] = [
                'id' => (string) $row['id'], 'productId' => $row['product_id'] === null ? null : (string) $row['product_id'], 'variantId' => $row['variant_id'] === null ? null : (string) $row['variant_id'], 'name' => $row['product_name'],
                'option' => $row['option_label'], 'sku' => $row['sku'], 'category' => $row['category_slug'], 'image' => $row['image_path'], 'quantity' => $row['quantity'], 'unitPrice' => Money::number($row['unit_price']), 'total' => Money::number($row['line_total']),
            ];
        }
        return $lines;
    }

    private static function totals(array $row): array
    {
        return [
            'subtotal' => Money::number($row['subtotal']), 'discount' => Money::number($row['discount_total']), 'discountLabel' => $row['coupon_label'], 'deliveryFee' => Money::number($row['delivery_fee']),
            'total' => Money::number($row['total']), 'currency' => $row['currency'], 'feesPending' => $row['delivery_fee'] === null && $row['fulfilment'] === 'delivery',
        ];
    }

    private static function address(array $row): ?array
    {
        return $row['ship_line1'] === null ? null : [
            'recipient' => $row['ship_recipient'], 'line1' => $row['ship_line1'], 'line2' => $row['ship_line2'] ?? '', 'city' => $row['ship_city'], 'district' => $row['ship_district'], 'postalCode' => $row['ship_postal_code'] ?? '', 'phone' => $row['contact_phone'],
        ];
    }

    /** What the shopper gets back after placing an order. No address or contact details. */
    public static function receipt(int $id): array
    {
        $row = Db::one('SELECT * FROM orders WHERE id = ?', [$id]);
        return [
            'reference' => $row['reference'], 'createdAt' => Clock::iso($row['placed_at']), 'status' => 'received', 'isSample' => Setting::isSample(), 'fulfilment' => $row['fulfilment'], 'paymentMethod' => $row['payment_method'],
            'lines' => self::lines([$id])[$id], 'totals' => self::totals($row), 'payment' => ['type' => 'none'],
        ];
    }

    /* ---------- The customer's own orders ---------- */

    /** Every query here carries the customer id from the session. */
    public static function ofCustomer(int $customerId, ?string $reference = null): array
    {
        $rows = Db::all('SELECT o.*, ' . self::PAYMENT . ' AS payment_status ' . self::FROM . ' WHERE o.customer_id = ?' . ($reference === null ? '' : ' AND o.reference = ?') . ' ORDER BY o.placed_at DESC, o.id DESC LIMIT 200', $reference === null ? [$customerId] : [$customerId, $reference]);
        $ids = array_column($rows, 'id');
        $lines = self::lines($ids);
        $history = [];
        foreach ($ids ? Db::all('SELECT order_id, status, created_at FROM order_status_history WHERE order_id IN (' . Db::marks($ids) . ') ORDER BY id', $ids) : [] as $row) {
            $history[$row['order_id']][] = ['status' => $row['status'], 'at' => Clock::iso($row['created_at'])]; // staff notes stay with staff
        }
        return array_map(fn ($row) => [
            'reference' => $row['reference'], 'createdAt' => Clock::iso($row['placed_at']), 'fulfilment' => $row['fulfilment'], 'paymentMethod' => $row['payment_method'], 'paymentStatus' => $row['payment_status'], 'status' => $row['status'],
            'history' => $history[$row['id']], 'discount' => Money::number($row['discount_total']), 'discountLabel' => $row['coupon_label'], 'totals' => self::totals($row), 'lines' => $lines[$row['id']], 'address' => self::address($row), 'isSample' => Setting::isSample(),
        ], $rows);
    }

    /* ---------- Staff ---------- */

    private static function row(array $row): array
    {
        return [
            'reference' => $row['reference'], 'createdAt' => Clock::iso($row['placed_at']), 'customer' => $row['contact_name'], 'customerId' => (string) $row['customer_id'], 'itemCount' => $row['item_count'], 'total' => Money::number($row['total']), 'currency' => $row['currency'],
            'fulfilment' => $row['fulfilment'], 'status' => $row['status'], 'statusLabel' => Contracts::get('orders.labels')[$row['status']], 'paymentStatus' => $row['payment_status'], 'paymentLabel' => Contracts::label('orders.paymentStatuses', $row['payment_status']),
        ];
    }

    public static function list(Request $request): array
    {
        $days = min(366, max(1, $request->queryInt('days', 30)));
        $where = ['o.placed_at >= ?'];
        $params = [Clock::dayStart(Clock::addDays(Clock::today(), -$days))];
        foreach (['status' => 'o.status', 'fulfilment' => 'o.fulfilment', 'payment' => self::PAYMENT] as $name => $column) {
            if (($value = $request->queryText($name, 30)) !== '') {
                $where[] = "{$column} = ?";
                $params[] = $value;
            }
        }
        Page::search($request->queryText('q'), ['o.reference', 'o.contact_name', 'o.contact_email'], $where, $params);
        $page = Page::query($request, 'o.*, ' . self::PAYMENT . ' AS payment_status', self::FROM . ' WHERE ' . implode(' AND ', $where), $params, ['createdAt' => 'o.placed_at', 'total' => 'o.total', 'status' => 'o.status'], 'createdAt:desc', 15, 'o.id DESC');
        $page['items'] = array_map(self::row(...), $page['items']);
        return $page;
    }

    public static function rowsWhere(string $where, array $params, int $limit): array
    {
        return array_map(self::row(...), Db::all('SELECT o.*, ' . self::PAYMENT . ' AS payment_status ' . self::FROM . " WHERE {$where} ORDER BY o.placed_at DESC, o.id DESC LIMIT ?", [...$params, $limit]));
    }

    /** The order for a change, locked until the transaction ends. */
    public static function lock(string $reference): array
    {
        return Db::one('SELECT o.*, ' . self::PAYMENT . ' AS payment_status ' . self::FROM . ' WHERE o.reference = ? FOR UPDATE', [$reference]) ?? throw ApiError::notFound('order');
    }

    public static function detail(string $reference): array
    {
        $row = Db::one('SELECT o.*, ch.reference AS payment_reference, cu.status AS customer_status, ' . self::PAYMENT . ' AS payment_status ' . self::FROM . ' WHERE o.reference = ?', [$reference]) ?? throw ApiError::notFound('order');
        $refund = Db::one("SELECT * FROM payments WHERE order_id = ? AND kind = 'refund' AND status = 'requested' ORDER BY id DESC LIMIT 1", [$row['id']]);
        $history = Db::all('SELECT status, note, actor_name, created_at FROM order_status_history WHERE order_id = ? ORDER BY id', [$row['id']]);
        return self::row($row) + [
            'version' => $row['version'], 'lines' => self::lines([$row['id']])[$row['id']], 'totals' => self::totals($row), 'couponCode' => $row['coupon_code'], 'address' => self::address($row), 'deliveryNotes' => $row['ship_notes'],
            'history' => array_map(fn ($item) => ['status' => $item['status'], 'at' => Clock::iso($item['created_at']), 'by' => $item['actor_name'], 'note' => $item['note']], $history),
            'paymentMethod' => $row['payment_method'], 'paymentMethodLabel' => Contracts::label('checkout.payment', $row['payment_method'], 'id'), 'paymentReference' => $row['payment_reference'],
            'refund' => $refund ? ['amount' => Money::number($refund['amount']), 'reasonLabel' => Contracts::label('orders.refundReasons', $refund['reason']), 'note' => $refund['note'], 'requestedAt' => Clock::iso($refund['created_at']), 'by' => $refund['actor_name']] : null,
            'contact' => ['id' => (string) $row['customer_id'], 'name' => $row['contact_name'], 'email' => $row['contact_email'], 'phone' => $row['contact_phone'], 'status' => $row['customer_status']], 'isSample' => Setting::isSample(),
        ];
    }
}
