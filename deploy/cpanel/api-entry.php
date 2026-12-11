<?php
declare(strict_types=1);

// Bridge from Apache document root (public_html/) to public_html/backend/public/index.php.
// Direct HTTP access to /backend/* is blocked by .htaccess rules.
$candidates = [
    __DIR__ . '/backend/public/index.php',
    dirname(__DIR__) . '/zeedat-backend/public/index.php',
];

foreach ($candidates as $entry) {
    if (is_file($entry)) {
        require $entry;
        return;
    }
}

http_response_code(503);
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
echo json_encode(['error' => 'API backend unavailable']);
