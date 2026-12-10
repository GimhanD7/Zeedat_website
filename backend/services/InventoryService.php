<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Product;
use Zeedat\Models\Setting;
use Zeedat\Models\Taxonomy;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;

/**
 * Stock by variant and branch. Every change goes through change(), which also
 * writes the movement, and only after lock(), so two requests can never use
 * the same item twice.
 */
final class InventoryService
{
    private const MAX_QUANTITY = 100000;

    /** @return list<array{id: int, name: string}> active branches, the first one first */
    public static function branches(): array
    {
        return Db::all('SELECT id, name FROM branches WHERE is_active = 1 ORDER BY position, id');
    }

    /**
     * Locks the variants until the transaction ends and returns their stock:
     * [variant id => [branch id => quantity]]. Always in id order, so two
     * orders with the same products can't wait for each other.
     */
    public static function lock(array $variantIds): array
    {
        if (!$variantIds) {
            return [];
        }
        $ids = array_values(array_unique($variantIds));
        sort($ids);
        $stock = array_fill_keys(Db::column('SELECT id FROM product_variants WHERE id IN (' . Db::marks($ids) . ') ORDER BY id FOR UPDATE', $ids), []);
        foreach (Db::all('SELECT variant_id, branch_id, quantity FROM inventory WHERE variant_id IN (' . Db::marks($ids) . ') ORDER BY variant_id, branch_id FOR UPDATE', $ids) as $row) {
            $stock[$row['variant_id']][$row['branch_id']] = $row['quantity'];
        }
        return $stock;
    }

    /**
     * Changes the stock of one variant in one branch and records it.
     * $stock is the array from lock(), kept up to date.
     * @param array{id: int|null, name: string} $actor
     */
    public static function change(array &$stock, int $variantId, int $branchId, int $change, string $reason, string $note, array $actor, ?int $orderId = null): void
    {
        if ($change === 0) {
            return;
        }
        $before = array_sum($stock[$variantId]);
        $quantity = ($stock[$variantId][$branchId] ?? 0) + $change;
        if ($quantity < 0) {
            throw new \LogicException('Stock cannot go below zero.');
        }
        Db::run('INSERT INTO inventory (variant_id, branch_id, quantity) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE quantity = VALUES(quantity)', [$variantId, $branchId, $quantity]);
        $stock[$variantId][$branchId] = $quantity;
        Db::insert('stock_movements', [
            'variant_id' => $variantId, 'branch_id' => $branchId, 'quantity_change' => $change, 'total_before' => $before, 'total_after' => $before + $change,
            'reason' => $reason, 'note' => $note, 'order_id' => $orderId, 'user_id' => $actor['id'], 'actor_name' => $actor['name'], 'created_at' => Clock::now(),
        ]);
    }

    /** Takes items from the first branches that have them. The caller has checked that there are enough. */
    public static function take(array &$stock, int $variantId, int $quantity, string $reason, string $note, array $actor, ?int $orderId = null): void
    {
        foreach (self::branches() as $branch) {
            $part = min($quantity, $stock[$variantId][$branch['id']] ?? 0);
            self::change($stock, $variantId, $branch['id'], -$part, $reason, $note, $actor, $orderId);
            $quantity -= $part;
        }
        if ($quantity > 0) {
            throw new \LogicException('Not enough stock was checked.');
        }
    }

    /** Puts an order's items back where they came from. */
    public static function returnOrder(int $orderId, string $reference, array $actor): void
    {
        $taken = Db::all("SELECT variant_id, branch_id, -SUM(quantity_change) AS quantity FROM stock_movements WHERE order_id = ? GROUP BY variant_id, branch_id HAVING quantity > 0 ORDER BY variant_id, branch_id", [$orderId]);
        $stock = self::lock(array_column($taken, 'variant_id'));
        foreach ($taken as $row) {
            self::change($stock, $row['variant_id'], $row['branch_id'], (int) $row['quantity'], 'order-cancelled', $reference, $actor, $orderId);
        }
    }

    /* ---------- Staff pages ---------- */

    public static function list(Request $request): array
    {
        $where = ["p.status = 'published'", 'v.is_active = 1', 'v.retired_at IS NULL'];
        $params = [];
        $from = 'FROM product_variants v JOIN products p ON p.id = v.product_id JOIN categories c ON c.id = p.category_id LEFT JOIN ' . Product::STOCK . ' st ON st.variant_id = v.id';
        $quantity = 'COALESCE(st.quantity, 0)';
        $state = "CASE WHEN {$quantity} <= 0 THEN 'out' WHEN {$quantity} <= v.reorder_level THEN 'low' ELSE 'in' END";
        $counts = array_replace(['in' => 0, 'low' => 0, 'out' => 0], array_map(intval(...), array_column(Db::all("SELECT {$state} AS state, COUNT(*) AS total {$from} WHERE " . implode(' AND ', $where) . ' GROUP BY state'), 'total', 'state')));
        if (isset($counts[$wanted = $request->queryText('state', 5)])) {
            $where[] = "{$state} = ?";
            $params[] = $wanted;
        }
        if ($category = $request->queryText('category', 80)) {
            $where[] = 'c.slug = ?';
            $params[] = $category;
        }
        Page::search($request->queryText('q'), ['p.name', 'v.sku', '(SELECT GROUP_CONCAT(ov.label SEPARATOR \' \') FROM variant_option_values vo JOIN product_option_values ov ON ov.id = vo.option_value_id WHERE vo.variant_id = v.id)'], $where, $params);
        $page = Page::query($request, "v.id, v.product_id, v.sku, v.price, v.reorder_level, p.name, p.status, c.slug AS category, {$quantity} AS quantity, {$state} AS state", "{$from} WHERE " . implode(' AND ', $where), $params, ['name' => 'p.name', 'quantity' => $quantity, 'sku' => 'v.sku'], 'quantity:asc', 15, 'p.name, v.position, v.id');
        $page['items'] = self::rows($page['items']);
        return $page + [
            'counts' => $counts, 'branches' => array_map(fn ($branch) => ['id' => (string) $branch['id'], 'label' => $branch['name']], self::branches()), 'branchInventory' => Setting::get('inventory.by_branch') === true,
            'categories' => array_map(fn ($category) => ['value' => $category['slug'], 'label' => $category['label']], array_values(Taxonomy::categories())),
        ];
    }

    /** Variants at or under their low-stock level, empty ones first. */
    public static function low(): array
    {
        return self::rows(Db::all(
            "SELECT v.id, v.product_id, v.sku, v.price, v.reorder_level, p.name, p.status, c.slug AS category, COALESCE(st.quantity, 0) AS quantity FROM product_variants v JOIN products p ON p.id = v.product_id JOIN categories c ON c.id = p.category_id
             LEFT JOIN " . Product::STOCK . " st ON st.variant_id = v.id WHERE p.status = 'published' AND v.is_active = 1 AND v.retired_at IS NULL AND COALESCE(st.quantity, 0) <= v.reorder_level ORDER BY quantity, p.name, v.position"
        ));
    }

    private static function rows(array $rows): array
    {
        $ids = array_column($rows, 'id');
        $names = Product::variantNames($ids, ' / ');
        $stock = [];
        foreach ($ids ? Db::all('SELECT i.variant_id, i.branch_id, i.quantity FROM inventory i JOIN branches b ON b.id = i.branch_id AND b.is_active = 1 WHERE i.variant_id IN (' . Db::marks($ids) . ')', $ids) : [] as $row) {
            $stock[$row['variant_id']][$row['branch_id']] = $row['quantity'];
        }
        return array_map(fn ($row) => [
            'id' => (string) $row['id'], 'productId' => (string) $row['product_id'], 'name' => $row['name'], 'option' => $names[$row['id']] ?? '', 'sku' => $row['sku'] ?? '', 'category' => $row['category'], 'status' => $row['status'],
            'price' => \Zeedat\Utils\Money::number($row['price']), 'currency' => Contracts::get('checkout.currency'), 'quantity' => (int) $row['quantity'], 'stock' => (object) ($stock[$row['id']] ?? []), 'reorderLevel' => $row['reorder_level'],
            'state' => Product::stockState((int) $row['quantity'], $row['reorder_level']),
        ], $rows);
    }

    public static function movements(Request $request): array
    {
        $page = Page::query($request, 'm.*, v.product_id, COALESCE(v.sku, v.retired_sku) AS sku, p.name, b.name AS branch', 'FROM stock_movements m JOIN product_variants v ON v.id = m.variant_id JOIN products p ON p.id = v.product_id JOIN branches b ON b.id = m.branch_id', [], ['at' => 'm.id'], 'at:desc', 15, 'm.id DESC');
        $names = Product::variantNames(array_column($page['items'], 'variant_id'), ' / ');
        $byBranch = Setting::get('inventory.by_branch') === true;
        $page['items'] = array_map(fn ($row) => [
            'id' => (string) $row['id'], 'at' => Clock::iso($row['created_at']), 'productId' => (string) $row['product_id'], 'name' => $row['name'], 'option' => $names[$row['variant_id']] ?? '', 'sku' => $row['sku'] ?? '',
            'change' => $row['quantity_change'], 'before' => $row['total_before'], 'after' => $row['total_after'], 'branch' => $byBranch ? $row['branch'] : null, 'reasonLabel' => self::reasonLabel($row['reason']), 'note' => $row['note'], 'by' => $row['actor_name'],
        ], $page['items']);
        return $page;
    }

    private static function reasonLabel(string $reason): string
    {
        return Contracts::get('products.systemReasons')[$reason] ?? Contracts::label('products.adjustmentReasons', $reason);
    }

    /** Add, remove, count or move stock. Returns the new total. */
    public static function adjust(int $variantId, array $input): array
    {
        $mode = $input['mode'] ?? null;
        $reason = $input['reason'] ?? null;
        $note = mb_substr(Text::line($input['note'] ?? ''), 0, 300);
        $amount = is_int($input['quantity'] ?? null) ? $input['quantity'] : (ctype_digit($digits = str_replace([',', ' '], '', Text::clean($input['quantity'] ?? ''))) && strlen($digits) < 10 ? (int) $digits : null);
        $branches = array_column(self::branches(), 'name', 'id');
        $byBranch = Setting::get('inventory.by_branch') === true;
        if (!in_array($mode, ['add', 'remove', 'set', 'transfer'], true) || ($mode === 'transfer' && !$byBranch)) {
            throw ApiError::invalid(['mode' => 'Choose what to change.']);
        }
        $from = $byBranch && isset($branches[$input['branchId'] ?? '']) ? (int) $input['branchId'] : array_key_first($branches);
        $to = isset($branches[$input['toBranchId'] ?? '']) ? (int) $input['toBranchId'] : null;

        return Db::transaction(function () use ($variantId, $mode, $reason, $note, $amount, $byBranch, $branches, $from, $to) {
            $stock = self::lock([$variantId]);
            $variant = Db::one('SELECT v.sku, v.product_id FROM product_variants v WHERE v.id = ? AND v.retired_at IS NULL', [$variantId]);
            if (!$variant) {
                throw ApiError::notFound('product');
            }
            $active = array_intersect_key($stock[$variantId], $branches);
            $available = $byBranch ? $active[$from] ?? 0 : array_sum($active);
            $option = Contracts::option('products.adjustmentReasons', $reason);
            ApiError::throwIfInvalid(array_filter([
                'quantity' => match (true) {
                    $amount === null || $amount < ($mode === 'set' ? 0 : 1) => $mode === 'set' ? 'Enter a whole number, 0 or more.' : 'Enter a whole number above zero.',
                    $amount > self::MAX_QUANTITY => 'Enter 100,000 or fewer.',
                    in_array($mode, ['remove', 'transfer'], true) && $amount > $available => "Only {$available} in stock" . ($byBranch ? ' at this branch.' : '.'),
                    $mode === 'set' && $amount === $available => "The stock is already {$available}.",
                    default => null,
                },
                'reason' => $option && in_array($mode, $option['modes'], true) ? null : 'Choose a reason.',
                'note' => $reason === 'correction' && mb_strlen($note) < 5 ? 'Explain the correction in a few words.' : null,
                'toBranchId' => $mode === 'transfer' && ($to === null || $to === $from) ? 'Choose a different branch.' : null,
            ]));
            $staff = Auth::staff();
            if ($mode === 'transfer') {
                self::change($stock, $variantId, $from, -$amount, $reason, $note, $staff);
                self::change($stock, $variantId, $to, $amount, $reason, $note, $staff);
            } else {
                $change = ['add' => $amount, 'remove' => -$amount, 'set' => $amount - $available][$mode];
                if ($change < 0 && !$byBranch) {
                    self::take($stock, $variantId, -$change, $reason, $note, $staff);
                } else {
                    self::change($stock, $variantId, $from, $change, $reason, $note, $staff);
                }
            }
            $total = array_sum(array_intersect_key($stock[$variantId], $branches));
            AuditService::log('stock.adjust', 'product', $variant['product_id'], ($variant['sku'] ?? 'No SKU') . ': ' . ($mode === 'transfer' ? "moved {$amount} from {$branches[$from]} to {$branches[$to]}" : "stock is now {$total}"), $option['label']);
            return ['quantity' => $total];
        });
    }

    public static function setByBranch(bool $on): void
    {
        Db::transaction(function () use ($on) {
            Setting::set('inventory.by_branch', $on, Auth::staff()['id']);
            AuditService::log('inventory.branches', 'settings', 'branch-inventory', $on ? 'Turned on stock by branch' : 'Turned off stock by branch');
        });
    }
}
