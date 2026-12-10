<?php
declare(strict_types=1);

namespace Zeedat\Utils;

/** Typed access to environment settings. Names and defaults: backend/.env.example. */
final class Env
{
    /** @var array<string, string> values from backend/.env */
    private static array $file = [];

    /**
     * Minimal dotenv reader: literal values only, no interpolation or multiline
     * values. Values stay in this request. putenv() would change the whole
     * server process, and a request that ends would remove them from another.
     */
    public static function load(string $path): void
    {
        self::$file = [];
        foreach (is_file($path) ? file($path, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES) : [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$name, $value] = array_map('trim', explode('=', $line, 2));
            if (strlen($value) >= 2 && (($value[0] === '"' && str_ends_with($value, '"')) || ($value[0] === "'" && str_ends_with($value, "'")))) {
                $value = substr($value, 1, -1);
            }
            if (preg_match('/^[A-Z_][A-Z0-9_]*$/', $name)) {
                self::$file[$name] ??= $value;
            }
        }
    }

    /** Variables that the server sets win over the file. */
    public static function get(string $name, string $default = ''): string
    {
        $value = getenv($name);
        if ($value === false) {
            $value = self::$file[$name] ?? '';
        }
        return $value === '' ? $default : $value;
    }

    public static function int(string $name, int $default): int
    {
        $value = self::get($name);
        return ctype_digit($value) ? (int) $value : $default;
    }

    public static function bool(string $name, bool $default): bool
    {
        $value = strtolower(self::get($name));
        return $value === '' ? $default : in_array($value, ['1', 'true', 'yes', 'on'], true);
    }

    /** Anything that is not clearly a development machine counts as production. */
    public static function isProduction(): bool
    {
        return !in_array(strtolower(self::get('APP_ENV', 'production')), ['local', 'development', 'test'], true);
    }

    /** Private files: backend/storage unless STORAGE_PATH says otherwise. */
    public static function storage(string $folder): string
    {
        $path = rtrim(self::get('STORAGE_PATH', dirname(__DIR__) . '/storage'), '/\\') . '/' . $folder;
        if (!is_dir($path) && !mkdir($path, 0750, true) && !is_dir($path)) {
            throw new \RuntimeException('The storage folder cannot be created.');
        }
        return $path;
    }
}
