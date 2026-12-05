<?php
declare(strict_types=1);

final class HealthController
{
    public static function show(): void
    {
        jsonResponse(['status' => 'ok', 'service' => 'zeedat-api']);
    }
}
