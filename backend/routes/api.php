<?php
declare(strict_types=1);

return [
    '/api/health' => [
        'GET' => [HealthController::class, 'show'],
    ],
    '/api/admin/me' => [
        'GET' => [AdminAuthController::class, 'me'],
    ],
    '/api/admin/setup' => [
        'POST' => [AdminAuthController::class, 'setup'],
    ],
    '/api/admin/login' => [
        'POST' => [AdminAuthController::class, 'login'],
    ],
    '/api/admin/logout' => [
        'POST' => [AdminAuthController::class, 'logout'],
    ],
    '/api/admin/dashboard' => [
        'GET' => [AdminAuthController::class, 'dashboard'],
    ],
];
