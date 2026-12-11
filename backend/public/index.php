<?php
declare(strict_types=1);

/*
 * Front controller: every /api request starts here. Apache sends them with
 * .htaccess. For development: php -S 127.0.0.1:8000 -t backend/public backend/public/index.php
 */

use Zeedat\Services\UploadService;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Request;
use Zeedat\Utils\Response;
use Zeedat\Utils\Router;

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: same-origin');
header_remove('X-Powered-By');

try {
    require_once dirname(__DIR__) . '/config/bootstrap.php';
    $path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);

    // Only PHP's development server gets here for /media. Apache serves those files itself.
    if (PHP_SAPI === 'cli-server' && is_string($path) && str_starts_with($path, '/media/')) {
        $file = UploadService::mediaFolder() . '/' . basename($path);
        $type = ['jpg' => 'image/jpeg', 'png' => 'image/png', 'webp' => 'image/webp'][pathinfo($file, PATHINFO_EXTENSION)] ?? null;
        if ($type && is_file($file)) {
            Response::file($file, $type, basename($file))->send();
            exit;
        }
    }

    // Answers depend on the person and change at any time, so nothing keeps a copy.
    header('Cache-Control: no-store');
    header("Content-Security-Policy: default-src 'none'; frame-ancestors 'none'");
    $router = new Router(require dirname(__DIR__) . '/routes/api.php', '/api/v1');
    if ($path !== '/api/health') {
        $response = $router->handle(Request::capture());
    } elseif (in_array($_SERVER['REQUEST_METHOD'] ?? 'GET', ['GET', 'HEAD'], true)) {
        $response = Response::json(['status' => 'ok', 'service' => 'zeedat-api']); // deployments check this: no database needed
    } else {
        throw new ApiError(405, 'method-not-allowed', 'This address does not support that request.', [], ['Allow' => 'GET']);
    }
} catch (ApiError $error) {
    $response = Response::error($error);
} catch (Throwable $error) {
    // The log gets the details. The visitor gets a number to mention, never a path, query or stack trace.
    $incident = bin2hex(random_bytes(4));
    error_log("ZEEDAT API error {$incident}: " . $error::class . ': ' . $error->getMessage() . ' at ' . $error->getFile() . ':' . $error->getLine());
    $response = Response::error(new ApiError(500, 'server', "Something went wrong on our side. Try again in a moment. (Reference: {$incident})"));
}
$response->send();
