<?php
declare(strict_types=1);

// Bridge from Apache document root (public_html/) to the non-public backend directory.
// Keeps backend/.env and PHP source outside the web root on Namecheap cPanel.
$candidates = [
    dirname(__DIR__) . '/zeedat-backend/public/index.php',
    dirname(__DIR__, 2) . '/zeedat-backend/public/index.php',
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
