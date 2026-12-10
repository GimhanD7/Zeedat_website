<?php
declare(strict_types=1);

namespace Zeedat\Models;

use Zeedat\Utils\Db;

/** Values of the settings table, stored as JSON. */
final class Setting
{
    private static array $known = [];

    public static function get(string $name): mixed
    {
        if (!array_key_exists($name, self::$known)) {
            self::$known[$name] = json_decode((string) Db::value('SELECT value FROM settings WHERE name = ?', [$name]), true);
        }
        return self::$known[$name];
    }

    public static function set(string $name, mixed $value, int $userId): void
    {
        Db::run('UPDATE settings SET value = ?, version = version + 1, updated_by = ?, updated_at = UTC_TIMESTAMP() WHERE name = ?', [json_encode($value), $userId, $name]);
        self::$known[$name] = $value;
    }

    /** True while the catalogue holds sample data. The site then labels prices and records as samples. */
    public static function isSample(): bool
    {
        return self::get('store.sample_data') === true;
    }
}
