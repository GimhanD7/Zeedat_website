<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/**
 * Choices, limits and workflow steps shared with the interface. The file is
 * generated from frontend/src/config by "npm run contracts", so a rule is
 * written once and enforced here.
 */
final class Contracts
{
    private static ?array $data = null;

    /** Contracts::get('orders.stages.delivery') */
    public static function get(string $path): mixed
    {
        self::$data ??= json_decode((string) file_get_contents(dirname(__DIR__) . '/config/contracts.json'), true, 64, JSON_THROW_ON_ERROR);
        $value = self::$data;
        foreach (explode('.', $path) as $key) {
            if (!is_array($value) || !array_key_exists($key, $value)) {
                throw new \LogicException("Unknown contract: {$path}");
            }
            $value = $value[$key];
        }
        return $value;
    }

    /** The choice with this value, or null. Lists look like [{ value, label }]. */
    public static function option(string $path, mixed $value, string $key = 'value'): ?array
    {
        foreach (self::get($path) as $option) {
            if ($option[$key] === $value) {
                return $option;
            }
        }
        return null;
    }

    public static function label(string $path, string $value, string $key = 'value'): string
    {
        return self::option($path, $value, $key)['label'] ?? $value;
    }
}
