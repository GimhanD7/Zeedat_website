<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Order;
use Zeedat\Models\Repair;
use Zeedat\Models\Setting;
use Zeedat\Models\Taxonomy;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;

/**
 * Figures for the dashboard, its notifications and search. A block that the
 * role may not see is null and its queries never run.
 *
 * Revenue (proposed) = the value of the items in orders placed in the period,
 * leaving out cancelled orders, before delivery fees and discounts. Order
 * counts include cancelled orders.
 */
final class DashboardService
{
    private const MAX_DAYS = 366;
    private const MAX_DAILY_POINTS = 92;
    /** Stored times are UTC; days and hours on the dashboard are Sri Lanka's. */
    private const LOCAL = 'o.placed_at + INTERVAL 330 MINUTE';

    public static function build(Request $request): array
    {
        $range = self::range($request);
        $endsToday = $range['to'] === Clock::today();
        $now = [Clock::dayStart($range['from']), Clock::dayStart(Clock::addDays($range['to'], 1))];
        // Compare with the same time of day, never part of a day with a whole one.
        $before = [Clock::dayStart($range['previous']['from']), $endsToday ? gmdate('Y-m-d H:i:s', time() - $range['days'] * 86400) : $now[0]];
        $result = ['range' => $range, 'generatedAt' => Clock::iso(Clock::now()), 'currency' => Contracts::get('checkout.currency'), 'isSample' => Setting::isSample(), 'sales' => null, 'orders' => null, 'products' => null, 'inventory' => null, 'repairs' => null];
        $current = self::totals($now);
        $earlier = self::totals($before);

        if (Auth::can('revenue.view')) {
            $result['sales'] = [
                'revenue' => ['value' => Money::toNumber($current['revenue']), 'previous' => Money::toNumber($earlier['revenue'])],
                'average' => ['value' => self::average($current), 'previous' => self::average($earlier)],
                'trend' => self::trend($range, $now, $before, 'revenue', $endsToday), 'byCategory' => self::byCategory($now),
            ];
        }
        if (Auth::can('orders.view')) {
            $counts = array_column(Db::all('SELECT status, COUNT(*) AS total FROM orders WHERE placed_at >= ? AND placed_at < ? GROUP BY status', $now), 'total', 'status');
            $labels = Contracts::get('orders.labels');
            $result['orders'] = [
                'total' => ['value' => $current['orders'], 'previous' => $earlier['orders']],
                'byStatus' => array_map(fn ($id, $label) => ['id' => $id, 'label' => $label, 'value' => (int) ($counts[$id] ?? 0)], array_keys($labels), array_values($labels)),
                'trend' => self::trend($range, $now, $before, 'orders', $endsToday), 'recent' => Order::rowsWhere('o.placed_at >= ? AND o.placed_at < ?', $now, 40),
            ];
        }
        if (Auth::can('products.view')) {
            $inStock = 'EXISTS (SELECT 1 FROM product_variants v JOIN inventory i ON i.variant_id = v.id JOIN branches b ON b.id = i.branch_id AND b.is_active = 1 WHERE v.product_id = p.id AND v.is_active = 1 AND v.retired_at IS NULL AND i.quantity > 0)';
            $listed = Db::one("SELECT COUNT(*) AS listed, COALESCE(SUM({$inStock}), 0) AS in_stock FROM products p WHERE p.status = 'published'");
            $result['products'] = ['listed' => (int) $listed['listed'], 'inStock' => (int) $listed['in_stock'], 'units' => ['value' => $current['units'], 'previous' => $earlier['units']], 'top' => self::top($now)];
        }
        if (Auth::can('inventory.view')) {
            [$low, $out] = self::lowStock();
            $result['inventory'] = ['low' => count($low) - $out, 'out' => $out, 'items' => $low];
        }
        if (Auth::can('repairs.view')) {
            $stages = array_column(Db::all("SELECT status, COUNT(*) AS total FROM repair_requests WHERE status NOT IN ('completed', 'cancelled') GROUP BY status"), 'total', 'status');
            $received = fn (array $between) => (int) Db::value('SELECT COUNT(*) FROM repair_requests WHERE created_at >= ? AND created_at < ?', $between);
            $open = array_filter(Contracts::get('repairs.stages'), fn ($stage) => $stage['id'] !== 'completed');
            $result['repairs'] = [
                'received' => ['value' => $received($now), 'previous' => $received($before)], 'open' => (int) array_sum($stages), 'awaitingApproval' => (int) ($stages['customer-approval'] ?? 0), 'ready' => (int) ($stages['ready-for-collection'] ?? 0),
                'byStage' => array_values(array_map(fn ($stage) => ['id' => $stage['id'], 'label' => $stage['label'], 'value' => (int) ($stages[$stage['id']] ?? 0)], $open)),
            ];
        }
        return $result + ['activity' => self::activity()];
    }

    private static function range(Request $request): array
    {
        $today = Clock::today();
        $from = $request->queryText('from', 10) ?: Clock::addDays($today, -29);
        $to = $request->queryText('to', 10) ?: $today;
        $days = 0;
        $errors = array_filter(['from' => Text::isDate($from) ? null : 'Choose a start date.', 'to' => Text::isDate($to) ? null : 'Choose an end date.']);
        if (!$errors) {
            $days = intdiv(strtotime("{$to} UTC") - strtotime("{$from} UTC"), 86400) + 1;
            $errors = match (true) {
                $to > $today => ['to' => 'Choose an end date that is today or earlier.'],
                $days < 1 => ['from' => 'Choose a start date before the end date.'],
                $days > self::MAX_DAYS => ['from' => 'Choose a range of ' . self::MAX_DAYS . ' days or fewer.'],
                default => [],
            };
        }
        ApiError::throwIfInvalid($errors);
        return ['from' => $from, 'to' => $to, 'days' => $days, 'previous' => ['from' => Clock::addDays($from, -$days), 'to' => Clock::addDays($from, -1)]];
    }

    /** { orders, kept, revenue (cents), units } between two moments. */
    private static function totals(array $between): array
    {
        $row = Db::one("SELECT COUNT(*) AS orders, COALESCE(SUM(status <> 'cancelled'), 0) AS kept, COALESCE(SUM(IF(status = 'cancelled', 0, subtotal)), 0) AS revenue, COALESCE(SUM(IF(status = 'cancelled', 0, item_count)), 0) AS units FROM orders WHERE placed_at >= ? AND placed_at < ?", $between);
        return ['orders' => (int) $row['orders'], 'kept' => (int) $row['kept'], 'revenue' => Money::cents((string) $row['revenue']), 'units' => (int) $row['units']];
    }

    private static function average(array $totals): ?int
    {
        return $totals['kept'] ? (int) round($totals['revenue'] / 100 / $totals['kept']) : null;
    }

    private static function byCategory(array $between): array
    {
        $sold = array_column(Db::all("SELECT i.category_slug, SUM(i.line_total) AS value, SUM(i.quantity) AS units FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.status <> 'cancelled' AND o.placed_at >= ? AND o.placed_at < ? GROUP BY i.category_slug", $between), null, 'category_slug');
        $labels = array_map(fn ($category) => $category['label'], Taxonomy::categories());
        foreach (array_keys($sold) as $slug) {
            $labels[$slug] ??= 'Deleted category'; // its past sales still count
        }
        $rows = array_map(fn ($slug, $label) => ['id' => (string) $slug, 'label' => $label, 'value' => Money::number((string) ($sold[$slug]['value'] ?? '0')), 'units' => (int) ($sold[$slug]['units'] ?? 0)], array_keys($labels), array_values($labels));
        usort($rows, fn ($a, $b) => $b['value'] <=> $a['value']);
        return $rows;
    }

    private static function top(array $between): array
    {
        $rows = Db::all("SELECT i.product_id, MAX(i.product_name) AS name, SUM(i.quantity) AS units, SUM(i.line_total) AS revenue FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.status <> 'cancelled' AND i.product_id IS NOT NULL AND o.placed_at >= ? AND o.placed_at < ? GROUP BY i.product_id ORDER BY units DESC, revenue DESC LIMIT 5", $between);
        return array_map(fn ($row) => ['id' => (string) $row['product_id'], 'name' => $row['name'], 'units' => (int) $row['units'], 'revenue' => Auth::can('revenue.view') ? Money::number((string) $row['revenue']) : null], $rows);
    }

    /** @return array{0: list<array>, 1: int} the items, and how many of them are empty */
    private static function lowStock(): array
    {
        $low = InventoryService::low();
        return [$low, count(array_filter($low, fn ($item) => $item['quantity'] <= 0))];
    }

    /* ---------- Trend ---------- */

    /** One point per hour, day or month, with the matching stretch of the period before. */
    private static function trend(array $range, array $now, array $before, string $measure, bool $endsToday): array
    {
        $hourly = $range['days'] === 1;
        $money = $measure === 'revenue';
        $read = function (array $between) use ($hourly, $money) {
            $sum = $money ? "COALESCE(SUM(IF(o.status = 'cancelled', 0, o.subtotal)), 0)" : 'COUNT(*)';
            $bucket = ($hourly ? 'HOUR(' : 'DATE(') . self::LOCAL . ')';
            $values = array_column(Db::all("SELECT {$bucket} AS bucket, {$sum} AS value FROM orders o WHERE o.placed_at >= ? AND o.placed_at < ? GROUP BY bucket", $between), 'value', 'bucket');
            return array_map(fn ($value) => $money ? Money::cents((string) $value) : (int) $value, $values);
        };
        $current = $read($now);
        $previous = $read($before);
        $shown = fn (int $value) => $money ? Money::toNumber($value) : $value;
        $points = [];
        if ($hourly) {
            $hour = $endsToday ? (int) Clock::local()->format('G') : 23;
            for ($index = 0; $index < 24; $index++) {
                $clock = sprintf('%02d:00', $index);
                $points[] = [
                    'tick' => $clock, 'label' => self::span($range['from'], $range['from']) . ", {$clock}", 'previousLabel' => self::span($range['previous']['from'], $range['previous']['from']) . ", {$clock}",
                    'current' => $index > $hour ? null : $shown($current[$index] ?? 0), 'previous' => $index > $hour ? null : $shown($previous[$index] ?? 0),
                ];
            }
            return $points;
        }
        $between = fn (array $values, string $from, string $to) => array_sum(array_filter($values, fn ($day) => $day >= $from && $day <= $to, ARRAY_FILTER_USE_KEY));
        $monthly = $range['days'] > self::MAX_DAILY_POINTS;
        for ($start = $range['from']; $start <= $range['to']; $start = Clock::addDays($end, 1)) {
            $end = $monthly ? min($range['to'], gmdate('Y-m-t', strtotime("{$start} UTC"))) : $start;
            [$from, $to] = [Clock::addDays($start, -$range['days']), Clock::addDays($end, -$range['days'])];
            $points[] = [
                'tick' => gmdate($monthly ? 'M' : 'j M', strtotime("{$start} UTC")), 'label' => self::span($start, $end) . ($endsToday && $end === $range['to'] ? ', so far' : ''), 'previousLabel' => self::span($from, $to),
                'current' => $shown($between($current, $start, $end)), 'previous' => $shown($between($previous, $from, $to)),
            ];
        }
        return $points;
    }

    private static function span(string $from, string $to): string
    {
        $day = fn (string $date, string $format) => gmdate($format, strtotime("{$date} UTC"));
        $sameYear = substr($from, 0, 4) === substr($to, 0, 4);
        return $from === $to ? $day($from, 'j M Y') : $day($from, $sameYear ? 'j M' : 'j M Y') . ' – ' . $day($to, 'j M Y');
    }

    /* ---------- Activity, notifications, search ---------- */

    /** The latest five orders and three repair requests. Not affected by the date range. */
    private static function activity(): array
    {
        $items = [];
        foreach (Auth::can('orders.view') ? Order::rowsWhere('1 = 1', [], 5) : [] as $order) {
            $items[] = ['id' => "order-{$order['reference']}", 'kind' => 'order', 'text' => "Order {$order['reference']} placed", 'detail' => "{$order['customer']} · " . Text::plural($order['itemCount'], 'item'), 'at' => $order['createdAt'], 'record' => ['type' => 'order', 'id' => $order['reference']]];
        }
        foreach (Auth::can('repairs.view') ? Repair::rowsWhere('1 = 1', [], 3) : [] as $repair) {
            $items[] = ['id' => "repair-{$repair['reference']}", 'kind' => 'repair', 'text' => "Repair {$repair['reference']} received", 'detail' => $repair['device'], 'at' => $repair['createdAt'], 'record' => ['type' => 'repair', 'id' => $repair['reference']]];
        }
        usort($items, fn ($a, $b) => $b['at'] <=> $a['at']);
        return $items;
    }

    public static function notifications(): array
    {
        $list = [];
        if (Auth::can('inventory.view')) {
            [$low, $out] = self::lowStock();
            // The number is part of the id, so a notification that was read comes back when the situation changes.
            foreach (['out' => [$out, 'out of stock'], 'low' => [count($low) - $out, 'running low']] as $key => [$count, $words]) {
                if ($count > 0) {
                    $list[] = ['id' => "stock-{$key}-{$count}", 'kind' => 'stock', 'title' => Text::plural($count, 'item') . ($count === 1 ? ' is ' : ' are ') . $words, 'detail' => 'Counted by SKU', 'section' => 'inventory'];
                }
            }
        }
        $repairs = fn (string $status, string $words) => array_map(fn ($repair) => ['id' => "{$status}-{$repair['reference']}", 'kind' => 'repair', 'title' => "{$repair['reference']} {$words}", 'detail' => $repair['device'], 'record' => ['type' => 'repair', 'id' => $repair['reference']]], Repair::rowsWhere('r.status = ?', [$status], 5));
        if (Auth::can('repairs.view')) {
            array_push($list, ...$repairs('ready-for-collection', 'is ready for collection'), ...$repairs(Contracts::get('repairs.stages')[0]['id'], 'is a new repair request'));
        }
        foreach (Auth::can('orders.view') ? Order::rowsWhere("o.status = 'placed'", [], 10) : [] as $order) {
            $list[] = ['id' => "new-{$order['reference']}", 'kind' => 'order', 'title' => "{$order['reference']} needs confirming", 'detail' => $order['customer'], 'record' => ['type' => 'order', 'id' => $order['reference']]];
        }
        $read = Db::column('SELECT notification_key FROM notification_reads WHERE user_id = ?', [Auth::staff()['id']]);
        return array_map(fn ($item) => $item + ['read' => in_array($item['id'], $read, true)], $list);
    }

    public static function markRead(mixed $ids): void
    {
        foreach (array_slice(is_array($ids) ? $ids : [], 0, 50) as $id) {
            if (is_string($id) && preg_match('/^[A-Za-z0-9-]{1,80}$/D', $id)) {
                Db::run('INSERT IGNORE INTO notification_reads (user_id, notification_key, read_at) VALUES (?, ?, UTC_TIMESTAMP())', [Auth::staff()['id'], $id]);
            }
        }
    }

    /** Up to five matches of each kind that the person may open. */
    public static function search(string $query): array
    {
        $groups = [];
        $add = function (string $permission, string $type, string $label, array $columns, callable $read, callable $item) use ($query, &$groups) {
            $where = [];
            $params = [];
            Page::search($query, $columns, $where, $params);
            $rows = $where && Auth::can($permission) ? $read(implode(' AND ', $where), $params, 5) : [];
            if ($rows) {
                $groups[] = ['id' => "{$type}s", 'label' => $label, 'items' => array_map(fn ($row) => $item($row) + ['record' => ['type' => $type, 'id' => (string) ($row['reference'] ?? $row['id'])]], $rows)];
            }
        };
        $add('orders.view', 'order', 'Orders', ['o.reference', 'o.contact_name', 'o.contact_email'], Order::rowsWhere(...), fn ($row) => ['title' => $row['reference'], 'detail' => "{$row['customer']} · {$row['statusLabel']}"]);
        $products = fn (string $where, array $params, int $limit) => Db::all("SELECT p.id, p.name, p.status, MIN(v.sku) AS sku FROM products p LEFT JOIN product_variants v ON v.product_id = p.id AND v.retired_at IS NULL WHERE {$where} GROUP BY p.id, p.name, p.status ORDER BY p.name LIMIT ?", [...$params, $limit]);
        $add('products.view', 'product', 'Products', ['p.name', 'v.sku'], $products, fn ($row) => ['title' => $row['name'], 'detail' => implode(' · ', array_filter([$row['sku'], Contracts::label('products.statuses', $row['status'])]))]);
        $add('repairs.view', 'repair', 'Repairs', ['r.reference', 'r.contact_name', 'r.device_name'], Repair::rowsWhere(...), fn ($row) => ['title' => $row['reference'], 'detail' => "{$row['device']} · {$row['statusLabel']}"]);
        return $groups;
    }
}
