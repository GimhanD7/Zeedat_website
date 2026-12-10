<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Db;

/** Who did what to which record. The actor comes from the session, never from the request. */
final class AuditService
{
    /** Call inside the transaction of the change, so there is never one without the other. */
    public static function log(string $action, string $type, string|int $id, string $summary, ?string $reason = null): void
    {
        $staff = Auth::staff();
        self::write($staff['id'], $staff['name'], $staff['role'], $action, $type, $id, $summary, $reason);
    }

    public static function logConsole(string $action, string $type, string|int $id, string $summary): void
    {
        self::write(null, 'Server console', 'Server', $action, $type, $id, $summary, null);
    }

    public static function write(?int $userId, string $name, string $role, string $action, string $type, string|int $id, string $summary, ?string $reason): void
    {
        Db::insert('audit_logs', [
            'user_id' => $userId, 'actor_name' => $name, 'actor_role' => mb_substr($role, 0, 160), 'action' => $action, 'target_type' => $type, 'target_id' => mb_substr((string) $id, 0, 80),
            'summary' => mb_substr($summary, 0, 500), 'reason' => $reason === null || $reason === '' ? null : mb_substr($reason, 0, 600), 'created_at' => Clock::now(),
        ]);
    }

    /** The latest 100 entries about one record. */
    public static function forTarget(string $type, string $id): array
    {
        return array_map(fn ($row) => [
            'id' => (string) $row['id'], 'at' => Clock::iso($row['created_at']), 'actor' => $row['actor_name'], 'role' => $row['actor_role'], 'action' => $row['action'],
            'target' => ['type' => $row['target_type'], 'id' => $row['target_id']], 'summary' => $row['summary'], 'reason' => $row['reason'],
        ], Db::all('SELECT * FROM audit_logs WHERE target_type = ? AND target_id = ? ORDER BY id DESC LIMIT 100', [$type, $id]));
    }
}
