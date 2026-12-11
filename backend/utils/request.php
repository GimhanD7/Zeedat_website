<?php
declare(strict_types=1);

/**
 * Reads and decodes a JSON request body (max 64 KB).
 * Returns null if the body is invalid JSON or not an object.
 */
function readJsonBody(): ?array
{
    $raw = file_get_contents('php://input', false, null, 0, 65537);
    if ($raw === false || strlen($raw) > 65536) {
        return null;
    }
    if (trim($raw) === '') {
        return [];
    }
    try {
        $decoded = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
    } catch (JsonException) {
        return null;
    }
    return is_array($decoded) ? $decoded : null;
}

function getRequestHeader(string $name): string
{
    $key = 'HTTP_' . strtoupper(str_replace('-', '_', $name));
    $value = $_SERVER[$key] ?? '';
    return is_string($value) ? trim($value) : '';
}

function clientIpAddress(): string
{
    $remote = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';
    return is_string($remote) ? $remote : '0.0.0.0';
}

function isHttpsRequest(): bool
{
    if (!empty($_SERVER['HTTPS']) && strtolower((string)$_SERVER['HTTPS']) !== 'off') {
        return true;
    }
    if (($_SERVER['SERVER_PORT'] ?? null) == 443) {
        return true;
    }
    $forwardedProto = strtolower((string)($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? ''));
    return $forwardedProto === 'https';
}
