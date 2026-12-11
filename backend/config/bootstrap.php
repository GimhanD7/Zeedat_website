<?php
declare(strict_types=1);

// Minimal local dotenv reader: literal values only, no interpolation or multiline values.
// Stores parsed values in memory as well as calling putenv() when available, so hosts
// with putenv disabled in php.ini still read backend/.env reliably.
$GLOBALS['ZEEDAT_ENV'] = $GLOBALS['ZEEDAT_ENV'] ?? [];

$envFile = dirname(__DIR__) . '/.env';
if (is_file($envFile)) {
    $lines = @file($envFile, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
    if (is_array($lines)) {
        foreach ($lines as $index => $line) {
            if ($index === 0) {
                // Strip UTF-8 BOM if present (common when editing files in web editors).
                $line = preg_replace('/^\xEF\xBB\xBF/', '', $line) ?? $line;
            }
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#') || !str_contains($line, '=')) {
                continue;
            }
            [$name, $value] = explode('=', $line, 2);
            $name = trim($name);
            $value = trim($value);
            if (!preg_match('/^[A-Z_][A-Z0-9_]*$/', $name)) {
                continue;
            }
            if (strlen($value) >= 2 && (($value[0] === '"' && str_ends_with($value, '"')) || ($value[0] === "'" && str_ends_with($value, "'")))) {
                $value = substr($value, 1, -1);
            }
            $GLOBALS['ZEEDAT_ENV'][$name] = $value;
            if (getenv($name) === false && function_exists('putenv')) {
                @putenv($name . '=' . $value);
            }
        }
    }
}

function envValue(string $name, ?string $default = null): ?string
{
    $fromGetenv = getenv($name);
    if (is_string($fromGetenv) && $fromGetenv !== '') {
        return $fromGetenv;
    }
    if (isset($_ENV[$name]) && is_string($_ENV[$name]) && $_ENV[$name] !== '') {
        return $_ENV[$name];
    }
    if (isset($_SERVER[$name]) && is_string($_SERVER[$name]) && $_SERVER[$name] !== '') {
        return $_SERVER[$name];
    }
    if (isset($GLOBALS['ZEEDAT_ENV'][$name]) && is_string($GLOBALS['ZEEDAT_ENV'][$name]) && $GLOBALS['ZEEDAT_ENV'][$name] !== '') {
        return $GLOBALS['ZEEDAT_ENV'][$name];
    }
    return $default;
}
