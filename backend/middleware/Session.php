<?php
declare(strict_types=1);

namespace Zeedat\Middleware;

use Zeedat\Utils\Db;
use Zeedat\Utils\Env;
use Zeedat\Utils\Request;

/**
 * Server-side session. The browser holds a random 256-bit token in an HttpOnly
 * cookie. The database holds only its SHA-256, so a leaked table can't be used
 * to sign in. Customers and staff have separate cookies and separate sessions.
 */
final class Session
{
    private const TOUCH_SECONDS = 60;
    private const GUEST_SECONDS = 86400;

    /** @var array<string, self> */
    private static array $open = [];

    private ?array $row = null;

    private function __construct(private readonly string $area)
    {
        $token = $_COOKIE[$this->cookie()] ?? '';
        if (is_string($token) && preg_match('/^[a-f0-9]{64}$/', $token)) {
            $this->row = Db::one('SELECT id, user_id, payload, remember, UNIX_TIMESTAMP(created_at) AS created, UNIX_TIMESTAMP(last_active_at) AS active FROM sessions WHERE id = ? AND area = ?', [hash('sha256', $token), $area]);
        }
        if ($this->row && $this->isExpired()) {
            $this->end();
        }
        if ($this->row && time() - $this->row['active'] >= self::TOUCH_SECONDS) {
            Db::run('UPDATE sessions SET last_active_at = UTC_TIMESTAMP() WHERE id = ?', [$this->row['id']]);
        }
    }

    /** @param 'customer'|'staff' $area */
    public static function for(string $area): self
    {
        return self::$open[$area] ??= new self($area);
    }

    private function cookie(): string
    {
        return $this->area === 'staff' ? 'zeedat_staff' : 'zeedat_session';
    }

    private function idleSeconds(array $row): int
    {
        return match (true) {
            $row['user_id'] === null => self::GUEST_SECONDS,
            $this->area === 'staff' => Env::int('STAFF_IDLE_MINUTES', 30) * 60,
            (bool) $row['remember'] => Env::int('SESSION_REMEMBER_DAYS', 30) * 86400,
            default => Env::int('SESSION_DAYS', 7) * 86400,
        };
    }

    private function isExpired(): bool
    {
        $now = time();
        return $now - $this->row['active'] > $this->idleSeconds($this->row)
            || ($this->area === 'staff' && $now - $this->row['created'] > Env::int('STAFF_MAX_HOURS', 12) * 3600);
    }

    public function userId(): ?int
    {
        return $this->row['user_id'] ?? null;
    }

    public function id(): ?string
    {
        return $this->row['id'] ?? null;
    }

    /** The token that every change must send back. Starts a guest session when there is none. */
    public function csrfToken(): string
    {
        if (!$this->row) {
            $this->create(null, false);
        }
        return json_decode($this->row['payload'], true)['csrf'];
    }

    public function acceptsCsrf(string $token): bool
    {
        return $this->row !== null && $token !== '' && hash_equals($this->csrfToken(), $token);
    }

    /** A new id and a new CSRF token at every sign-in, so a planted session id is worthless. */
    public function signIn(int $userId, bool $remember = false): void
    {
        $this->end();
        $this->create($userId, $remember);
    }

    public function end(): void
    {
        if ($this->row) {
            Db::run('DELETE FROM sessions WHERE id = ?', [$this->row['id']]);
            $this->row = null;
            $this->sendCookie('', 1);
        }
    }

    /** Ends the user's other sessions in this area and returns how many there were. */
    public static function endOthers(int $userId, string $area, ?string $keep): int
    {
        return Db::run('DELETE FROM sessions WHERE user_id = ? AND area = ? AND id <> ?', [$userId, $area, $keep ?? ''])->rowCount();
    }

    /** After a password reset or a suspension. */
    public static function endAll(int $userId): void
    {
        Db::run('DELETE FROM sessions WHERE user_id = ?', [$userId]);
    }

    private function create(?int $userId, bool $remember): void
    {
        $token = bin2hex(random_bytes(32));
        $payload = json_encode(['csrf' => bin2hex(random_bytes(32))]);
        $agent = mb_substr(mb_scrub(Request::header('User-Agent')), 0, 255);
        $id = hash('sha256', $token);
        Db::insert('sessions', ['id' => $id, 'area' => $this->area, 'user_id' => $userId, 'payload' => $payload, 'remember' => $remember, 'user_agent' => $agent, 'created_at' => gmdate('Y-m-d H:i:s'), 'last_active_at' => gmdate('Y-m-d H:i:s')]);
        $this->row = ['id' => $id, 'user_id' => $userId, 'payload' => $payload, 'remember' => $remember, 'created' => time(), 'active' => time()];
        // Without "keep me signed in" the cookie also goes when the browser closes.
        $this->sendCookie($token, $remember ? time() + $this->idleSeconds($this->row) : 0);
    }

    private function sendCookie(string $value, int $expires): void
    {
        setcookie($this->cookie(), $value, [
            'expires' => $expires,
            'path' => $this->area === 'staff' ? '/api/v1/admin' : '/api',
            'secure' => Env::bool('COOKIE_SECURE', Env::isProduction()),
            'httponly' => true,
            'samesite' => $this->area === 'staff' ? 'Strict' : 'Lax',
        ]);
    }
}
