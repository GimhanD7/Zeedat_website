<?php
declare(strict_types=1);

const ADMIN_SESSION_NAME = 'ZEEDAT_ADMIN_SID';
const ADMIN_LOGIN_MAX_ATTEMPTS = 10;
const ADMIN_LOGIN_WINDOW_SECONDS = 900;

function startAdminSession(): void
{
    if (session_status() === PHP_SESSION_ACTIVE) {
        return;
    }

    ini_set('session.use_strict_mode', '1');
    ini_set('session.use_only_cookies', '1');

    session_name(ADMIN_SESSION_NAME);
    session_set_cookie_params([
        'lifetime' => 0,
        'path' => '/',
        'domain' => '',
        'secure' => isHttpsRequest(),
        'httponly' => true,
        'samesite' => 'Lax',
    ]);
    session_start();
}

function ensureCsrfToken(): string
{
    startAdminSession();
    if (empty($_SESSION['csrf_token']) || !is_string($_SESSION['csrf_token'])) {
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf_token'];
}

function verifyCsrfOrFail(): bool
{
    startAdminSession();
    $expected = $_SESSION['csrf_token'] ?? '';
    $provided = getRequestHeader('X-CSRF-Token');
    if (!is_string($expected) || $expected === '' || $provided === '' || !hash_equals($expected, $provided)) {
        jsonResponse([
            'error' => [
                'code' => 'CSRF_INVALID',
                'message' => 'Session expired or invalid security token. Refresh the page and try again.',
            ],
        ], 403);
        return false;
    }
    return true;
}

function loginRateLimitFile(string $email): string
{
    $key = hash('sha256', clientIpAddress() . '|' . strtolower(trim($email)));
    return rtrim(sys_get_temp_dir(), '/\\') . DIRECTORY_SEPARATOR . 'zeedat_admin_rl_' . $key . '.json';
}

function isLoginRateLimited(string $email): bool
{
    $path = loginRateLimitFile($email);
    if (!is_file($path)) {
        return false;
    }
    $raw = @file_get_contents($path);
    $timestamps = is_string($raw) ? json_decode($raw, true) : null;
    if (!is_array($timestamps)) {
        return false;
    }
    $cutoff = time() - ADMIN_LOGIN_WINDOW_SECONDS;
    $recent = array_values(array_filter($timestamps, static fn($ts): bool => is_int($ts) && $ts >= $cutoff));
    return count($recent) >= ADMIN_LOGIN_MAX_ATTEMPTS;
}

function recordFailedLoginAttempt(string $email): void
{
    $path = loginRateLimitFile($email);
    $cutoff = time() - ADMIN_LOGIN_WINDOW_SECONDS;
    $recent = [];
    if (is_file($path)) {
        $raw = @file_get_contents($path);
        $decoded = is_string($raw) ? json_decode($raw, true) : null;
        if (is_array($decoded)) {
            $recent = array_values(array_filter($decoded, static fn($ts): bool => is_int($ts) && $ts >= $cutoff));
        }
    }
    $recent[] = time();
    @file_put_contents($path, json_encode($recent), LOCK_EX);
}

function clearLoginAttempts(string $email): void
{
    $path = loginRateLimitFile($email);
    if (is_file($path)) {
        @unlink($path);
    }
}

function destroyAdminSession(): void
{
    startAdminSession();
    $_SESSION = [];
    if (ini_get('session.use_cookies')) {
        $params = session_get_cookie_params();
        setcookie(
            session_name(),
            '',
            [
                'expires' => time() - 42000,
                'path' => $params['path'] ?: '/',
                'domain' => $params['domain'] ?: '',
                'secure' => (bool)$params['secure'],
                'httponly' => (bool)$params['httponly'],
                'samesite' => $params['samesite'] ?: 'Lax',
            ]
        );
    }
    session_destroy();
}
