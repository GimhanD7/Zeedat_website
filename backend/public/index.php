<?php
declare(strict_types=1);

// Prevent PHP notices/warnings from leaking internals or corrupting JSON responses.
ini_set('display_errors', '0');

require_once dirname(__DIR__) . '/utils/response.php';

try {
    require_once dirname(__DIR__) . '/config/bootstrap.php';
    require_once dirname(__DIR__) . '/config/database.php';
    require_once dirname(__DIR__) . '/utils/request.php';
    require_once dirname(__DIR__) . '/middleware/session.php';
    require_once dirname(__DIR__) . '/models/AdminUser.php';
    require_once dirname(__DIR__) . '/controllers/HealthController.php';
    require_once dirname(__DIR__) . '/controllers/AdminAuthController.php';

    $routes = require dirname(__DIR__) . '/routes/api.php';
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
    $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
    if (!is_string($path) || !isset($routes[$path])) {
        jsonResponse(['error' => 'Not found'], 404);
    } elseif (!isset($routes[$path][$method])) {
        header('Allow: ' . implode(', ', array_keys($routes[$path])));
        jsonResponse(['error' => 'Method not allowed'], 405);
    } else {
        call_user_func($routes[$path][$method]);
    }
} catch (Throwable $error) {
    // Avoid exposing configuration, credentials, or stack traces to clients.
    error_log('ZEEDAT API request failed: ' . get_class($error));
    jsonResponse(['error' => 'Internal server error'], 500);
}
