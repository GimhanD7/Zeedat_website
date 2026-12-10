<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Models\Setting;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;

/** The store switches: whether orders are accepted, how customers may pay, and whether the records are samples. */
final class SettingsService
{
    private const NAMES = ['acceptingOrders' => 'store.accepting_orders', 'paymentMethods' => 'store.payment_methods', 'sampleData' => 'store.sample_data'];

    public static function store(): array
    {
        return [
            'acceptingOrders' => Setting::get(self::NAMES['acceptingOrders']) === true, 'paymentMethods' => Setting::get(self::NAMES['paymentMethods']) ?? [], 'sampleData' => Setting::isSample(),
            // Card payment appears here once a hosted payment provider is connected.
            'availableMethods' => array_values(array_map(fn ($method) => ['id' => $method['id'], 'label' => $method['label']], array_filter(Contracts::get('checkout.payment'), fn ($method) => $method['id'] !== 'card'))),
            'version' => (int) Db::value("SELECT SUM(version) FROM settings WHERE name LIKE 'store.%'"),
        ];
    }

    public static function save(array $input): array
    {
        $next = [
            'acceptingOrders' => $input['acceptingOrders'] ?? null, 'sampleData' => $input['sampleData'] ?? null,
            'paymentMethods' => array_values(array_unique(array_filter(is_array($input['paymentMethods'] ?? null) ? $input['paymentMethods'] : [], is_string(...)))),
        ];
        Db::transaction(function () use ($next, $input) {
            Db::all("SELECT name FROM settings WHERE name LIKE 'store.%' FOR UPDATE");
            $now = self::store();
            ApiError::checkVersion($now, $input['version'] ?? null);
            if (!is_bool($next['acceptingOrders']) || !is_bool($next['sampleData']) || array_diff($next['paymentMethods'], array_column($now['availableMethods'], 'id'))) {
                throw ApiError::invalid([], 'Choose from the listed settings.');
            }
            if ($next['acceptingOrders'] && !$next['paymentMethods']) {
                throw ApiError::invalid(['paymentMethods' => 'Choose at least one way to pay, or stop accepting orders.']);
            }
            $changes = [];
            foreach ($next as $key => $value) {
                if ($value !== $now[$key]) {
                    Setting::set(self::NAMES[$key], $value, Auth::staff()['id']);
                    $changes[] = match ($key) {
                        'acceptingOrders' => $value ? 'Started accepting orders' : 'Stopped accepting orders',
                        'paymentMethods' => 'Changed the ways to pay to: ' . (implode(', ', $value) ?: 'none'),
                        'sampleData' => $value ? 'Marked the records as samples' : 'Marked the records as real',
                    };
                }
            }
            if ($changes) {
                AuditService::log('settings.store', 'settings', 'store', implode('. ', $changes));
            }
        });
        return self::store();
    }
}
