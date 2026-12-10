<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Order;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Money;
use Zeedat\Utils\Text;

/** What staff can do with an order. Same rules as frontend/src/config/adminOperations.js. */
final class OrderService
{
    /** action => permission it needs, on top of seeing orders */
    private const ACTIONS = ['advance' => 'orders.manage', 'payment' => 'orders.manage', 'cancel' => 'orders.manage', 'refund' => 'orders.refund', 'withdraw-refund' => 'orders.refund'];

    public static function act(string $reference, string $action, array $input): array
    {
        Auth::need(self::ACTIONS[$action] ?? throw ApiError::notFound('action'));
        Db::transaction(function () use ($reference, $action, $input) {
            $order = Order::lock($reference);
            ApiError::checkVersion($order, $input['version'] ?? null);
            [$summary, $reason] = match ($action) {
                'advance' => self::advance($order, $input),
                'payment' => self::recordPayment($order, $input),
                'cancel' => self::cancel($order, $input),
                'refund' => self::requestRefund($order, $input),
                'withdraw-refund' => self::withdrawRefund($order),
            };
            Db::update('orders', ['version' => $order['version'] + 1], ['id' => $order['id']]);
            AuditService::log("order.{$action}", 'order', $reference, $summary, $reason);
        });
        return Order::detail($reference);
    }

    private static function step(array $order, string $status, ?string $note): void
    {
        $staff = Auth::staff();
        Db::update('orders', ['status' => $status], ['id' => $order['id']]);
        Db::insert('order_status_history', ['order_id' => $order['id'], 'status' => $status, 'note' => $note ?: null, 'user_id' => $staff['id'], 'actor_name' => $staff['name'], 'created_at' => Clock::now()]);
    }

    private static function note(array $input): string
    {
        return mb_substr(Text::line($input['note'] ?? ''), 0, 300);
    }

    /** Orders only move forward, one step at a time. */
    private static function advance(array $order, array $input): array
    {
        $stages = Contracts::get('orders.stages')[$order['fulfilment']];
        $index = array_search($order['status'], array_column($stages, 'id'), true);
        $next = $index === false ? null : $stages[$index + 1] ?? null;
        if (!$next) {
            throw ApiError::refused('This order has no next step.');
        }
        self::step($order, $next['id'], self::note($input));
        return ["Status changed to {$next['label']}", null];
    }

    private static function recordPayment(array $order, array $input): array
    {
        if (!in_array($order['payment_status'], ['awaiting', 'due'], true) || $order['status'] === 'cancelled') {
            throw ApiError::refused('This order is not waiting for payment.');
        }
        $reference = Text::line($input['reference'] ?? '');
        if (mb_strlen($reference) < 3 || mb_strlen($reference) > 80) {
            throw ApiError::invalid(['reference' => 'Enter a payment or receipt reference.']);
        }
        if (self::looksLikeCard($reference)) {
            throw ApiError::invalid(['reference' => 'This looks like a card number. Never store card numbers: enter the receipt reference.']);
        }
        $staff = Auth::staff();
        Db::run("UPDATE payments SET status = 'paid', reference = ?, created_by = ?, actor_name = ? WHERE order_id = ? AND kind = 'charge'", [$reference, $staff['id'], $staff['name'], $order['id']]);
        return ["Recorded payment, reference {$reference}", null];
    }

    /** 13 to 19 digits with a correct card checksum. Bank references of that length rarely have one. */
    private static function looksLikeCard(string $text): bool
    {
        $digits = preg_replace('/\D/', '', $text);
        if (strlen($digits) < 13 || strlen($digits) > 19) {
            return false;
        }
        $sum = 0;
        foreach (str_split(strrev($digits)) as $index => $digit) {
            $value = (int) $digit * ($index % 2 + 1);
            $sum += $value > 9 ? $value - 9 : $value;
        }
        return $sum % 10 === 0;
    }

    private static function cancel(array $order, array $input): array
    {
        if (!in_array($order['status'], ['placed', 'confirmed', 'packed'], true)) {
            throw ApiError::refused('This order can no longer be cancelled.');
        }
        $note = self::note($input);
        $reason = Contracts::option('orders.cancelReasons', $input['reason'] ?? null) ?? throw ApiError::invalid(['reason' => 'Choose a reason.']);
        if ($reason['value'] === 'other' && mb_strlen($note) < 5) {
            throw ApiError::invalid(['note' => 'Explain the reason in a few words.']);
        }
        self::step($order, 'cancelled', implode('. ', array_filter([$reason['label'], $note])));
        Db::run("UPDATE payments SET status = 'not-charged' WHERE order_id = ? AND kind = 'charge' AND status IN ('awaiting', 'due')", [$order['id']]);
        Db::run('UPDATE coupon_redemptions SET released_at = UTC_TIMESTAMP() WHERE order_id = ? AND released_at IS NULL', [$order['id']]);
        $restock = ($input['restock'] ?? false) === true;
        if ($restock) {
            $staff = Auth::staff();
            InventoryService::returnOrder($order['id'], $order['reference'], $staff);
        }
        return ['Cancelled the order' . ($restock ? ' and returned the items to stock' : ''), $reason['label']];
    }

    private static function requestRefund(array $order, array $input): array
    {
        if ($order['payment_status'] !== 'paid') {
            throw ApiError::refused('Only a paid order can have a refund request.');
        }
        $note = self::note($input);
        $amount = Money::parse($input['amount'] ?? null);
        $cents = is_string($amount) ? Money::cents($amount) : 0;
        $reason = Contracts::option('orders.refundReasons', $input['reason'] ?? null);
        ApiError::throwIfInvalid(array_filter([
            'amount' => $cents <= 0 ? 'Enter an amount above zero.' : ($cents > Money::cents($order['total']) ? 'The refund can’t be more than the order total.' : null),
            'reason' => $reason ? null : 'Choose a reason.',
            'note' => ($reason['value'] ?? '') === 'other' && mb_strlen($note) < 5 ? 'Explain the reason in a few words.' : null,
        ]));
        $staff = Auth::staff();
        Db::insert('payments', ['order_id' => $order['id'], 'kind' => 'refund', 'status' => 'requested', 'amount' => $amount, 'reason' => $reason['value'], 'note' => $note ?: null, 'created_by' => $staff['id'], 'actor_name' => $staff['name'], 'created_at' => Clock::now()]);
        return ['Requested a refund of ' . Money::label($cents), $reason['label']];
    }

    private static function withdrawRefund(array $order): array
    {
        if ($order['payment_status'] !== 'refund-requested') {
            throw ApiError::refused('There is no refund request to withdraw.');
        }
        Db::run("UPDATE payments SET status = 'withdrawn' WHERE order_id = ? AND kind = 'refund' AND status = 'requested'", [$order['id']]);
        return ['Withdrew the refund request', null];
    }
}
