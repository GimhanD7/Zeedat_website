<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Order;
use Zeedat\Models\Repair;
use Zeedat\Models\Setting;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Page;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;

/** Customers as staff see them. "Spent" leaves out cancelled orders. */
final class CustomerService
{
    private const FROM = "FROM customers c
        LEFT JOIN (SELECT customer_id, COUNT(*) AS orders, SUM(IF(status = 'cancelled', 0, total)) AS spent, MAX(placed_at) AS last_order_at FROM orders GROUP BY customer_id) o ON o.customer_id = c.id
        LEFT JOIN (SELECT customer_id, COUNT(*) AS repairs FROM repair_requests GROUP BY customer_id) r ON r.customer_id = c.id
        LEFT JOIN customer_addresses a ON a.id = (SELECT MIN(x.id) FROM customer_addresses x WHERE x.customer_id = c.id AND x.is_default = 1)";
    private const COLUMNS = 'c.*, COALESCE(o.orders, 0) AS order_count, COALESCE(o.spent, 0) AS spent_total, o.last_order_at, COALESCE(r.repairs, 0) AS repair_count, a.district';

    private static function row(array $row): array
    {
        return [
            'id' => (string) $row['id'], 'version' => $row['version'], 'name' => $row['name'], 'email' => $row['email'], 'phone' => $row['phone'] ?? '', 'status' => $row['status'], 'statusReason' => $row['status_reason'], 'district' => $row['district'],
            'hasAccount' => $row['user_id'] !== null, 'joinedAt' => Clock::iso($row['created_at']), 'orders' => (int) $row['order_count'], 'spent' => Money::number((string) $row['spent_total']), 'repairs' => (int) $row['repair_count'], 'lastOrderAt' => Clock::iso($row['last_order_at']),
        ];
    }

    public static function list(Request $request): array
    {
        $where = ['1 = 1'];
        $params = [];
        if (($status = $request->queryText('status', 20)) !== '') {
            $where[] = 'c.status = ?';
            $params[] = $status;
        }
        $query = $request->queryText('q');
        if (($phone = Text::phone($query)) !== null) { // any way of writing the number finds it
            $where[] = 'c.phone = ?';
            $params[] = $phone;
        } else {
            Page::search($query, ['c.name', 'c.email', 'c.phone'], $where, $params);
        }
        $page = Page::query($request, self::COLUMNS, self::FROM . ' WHERE ' . implode(' AND ', $where), $params, ['name' => 'c.name', 'orders' => 'order_count', 'spent' => 'spent_total', 'lastOrderAt' => 'o.last_order_at'], 'lastOrderAt:desc', 15, 'c.id DESC');
        $page['items'] = array_map(self::row(...), $page['items']);
        return $page;
    }

    public static function find(int $id): array
    {
        $row = Db::one('SELECT ' . self::COLUMNS . ' ' . self::FROM . ' WHERE c.id = ?', [$id]) ?? throw ApiError::notFound('customer');
        return self::row($row) + [
            'orderHistory' => Auth::can('orders.view') ? Order::rowsWhere('o.customer_id = ?', [$id], 100) : null,
            'repairHistory' => Auth::can('repairs.view') ? Repair::rowsWhere('r.customer_id = ?', [$id], 100) : null, 'isSample' => Setting::isSample(),
        ];
    }

    /** A suspended customer is signed out everywhere and can't sign in. */
    public static function setStatus(int $id, array $input): void
    {
        $status = $input['status'] ?? null;
        if (!in_array($status, ['active', 'suspended'], true)) {
            throw ApiError::invalid(['status' => 'Choose a status.']);
        }
        $reason = Text::clean($input['reason'] ?? '');
        Db::transaction(function () use ($id, $status, $reason, $input) {
            $row = Db::one('SELECT id, user_id, version FROM customers WHERE id = ? FOR UPDATE', [$id]) ?? throw ApiError::notFound('customer');
            ApiError::checkVersion($row, $input['version'] ?? null);
            if (mb_strlen($reason) < 5 || mb_strlen($reason) > 500) {
                throw ApiError::invalid(['reason' => mb_strlen($reason) < 5 ? 'Explain the reason in a few words.' : 'Use 500 characters or fewer.']);
            }
            Db::update('customers', ['status' => $status, 'status_reason' => $status === 'suspended' ? $reason : null, 'version' => $row['version'] + 1], ['id' => $id]);
            if ($status === 'suspended' && $row['user_id'] !== null) {
                Db::run("DELETE FROM sessions WHERE user_id = ? AND area = 'customer'", [$row['user_id']]);
            }
            AuditService::log("customer.{$status}", 'customer', $id, $status === 'suspended' ? 'Suspended the account' : 'Made the account active again', $reason);
        });
    }
}
