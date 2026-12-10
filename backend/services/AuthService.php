<?php
declare(strict_types=1);

namespace Zeedat\Services;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\RateLimit;
use Zeedat\Middleware\Session;
use Zeedat\Models\User;
use Zeedat\Utils\ApiError;
use Zeedat\Utils\Clock;
use Zeedat\Utils\Contracts;
use Zeedat\Utils\Db;
use Zeedat\Utils\Env;
use Zeedat\Utils\Request;
use Zeedat\Utils\Text;
use Zeedat\Validation\Rules;

/** Sign-in, registration and passwords, for customers and staff. */
final class AuthService
{
    private const LOCK_SECONDS = 900;
    private const RESET_MINUTES = 30;
    /** Hash of a discarded random value. Checked when an account does not exist, so the answer takes as long as for a wrong password. */
    private const DUMMY_HASH = '$2y$10$no6j399wqIGXzgdQy6OyMO5TFKQdbYMqxyU95glVjXZMvaxyNd3Ha';

    public static function signInCustomer(array $input): array
    {
        $user = self::verify('customer', $input, fn (int $id) => User::customer($id) !== null);
        Session::for('customer')->signIn($user['id'], ($input['remember'] ?? false) === true);
        Auth::forget();
        return ['user' => User::profile(Auth::customer())];
    }

    public static function signInStaff(array $input): array
    {
        $user = self::verify('staff', $input, fn (int $id) => User::staff($id) !== null);
        Session::for('staff')->signIn($user['id']);
        Auth::forget();
        AuditService::log('staff.sign-in', 'staff', $user['id'], 'Signed in to the admin');
        return StaffService::session();
    }

    /**
     * Attempts are counted before the password is checked, so parallel
     * requests can't get extra tries. A correct sign-in clears the count.
     */
    private static function verify(string $area, array $input, callable $mayEnter): array
    {
        $email = Text::email($input['email'] ?? '');
        $password = is_string($input['password'] ?? null) ? $input['password'] : '';
        ApiError::throwIfInvalid(Rules::errors(['email' => Rules::email($email), 'password' => $password === '' ? 'Enter your password.' : null]));
        $message = 'Too many sign-in attempts. Wait 15 minutes or reset your password.';
        $here = $email . '|' . Request::ip();
        RateLimit::hit("{$area}-sign-in-ip", Request::ip(), 60, self::LOCK_SECONDS, $message);
        RateLimit::hit("{$area}-sign-in-account", $email, 60, self::LOCK_SECONDS, $message);
        RateLimit::hit("{$area}-sign-in", $here, Contracts::get('account.maxSignInAttempts'), self::LOCK_SECONDS, $message);

        $user = User::byEmail($email);
        $matches = password_verify($password, $user['password_hash'] ?? self::DUMMY_HASH);
        if (!$user || $user['password_hash'] === null || !$matches || $user['status'] !== 'active' || !$mayEnter($user['id'])) {
            // One message for every reason, so emails and account states can't be discovered.
            throw new ApiError(401, 'invalid-credentials', 'That email and password don’t match. Check them and try again.');
        }
        RateLimit::clear("{$area}-sign-in", $here);
        if (password_needs_rehash($user['password_hash'], PASSWORD_DEFAULT)) {
            Db::update('users', ['password_hash' => password_hash($password, PASSWORD_DEFAULT)], ['id' => $user['id']]);
        }
        Db::update('users', ['last_login_at' => Clock::now()], ['id' => $user['id']]);
        return $user;
    }

    public static function register(array $input): array
    {
        $first = Text::line($input['firstName'] ?? '');
        $last = Text::line($input['lastName'] ?? '');
        $email = Text::email($input['email'] ?? '');
        $phone = Text::clean($input['phone'] ?? '');
        $password = $input['password'] ?? null;
        ApiError::throwIfInvalid(Rules::errors([
            'firstName' => Rules::name($first, 'your first name'), 'lastName' => Rules::name($last, 'your last name'), 'email' => Rules::email($email),
            'phone' => $phone === '' ? null : Rules::phone($phone), 'password' => Rules::newPassword($password),
        ]));
        $taken = new ApiError(409, 'email-taken', 'An account already uses this email.', ['email' => 'An account already uses this email. Sign in, or reset your password if you’ve forgotten it.']);
        if (User::emailTaken($email)) {
            throw $taken;
        }
        $hash = password_hash($password, PASSWORD_DEFAULT);
        try {
            $userId = Db::transaction(function () use ($first, $last, $email, $phone, $hash, $input) {
                $id = Db::insert('users', ['email' => $email, 'password_hash' => $hash, 'first_name' => $first, 'last_name' => $last, 'phone' => Text::phone($phone), 'password_changed_at' => Clock::now(), 'last_login_at' => Clock::now()]);
                // Always a new customer record. Earlier guest orders with this email stay separate: nobody has proved the address is theirs.
                Db::insert('customers', ['user_id' => $id, 'name' => "{$first} {$last}", 'email' => $email, 'phone' => Text::phone($phone), 'marketing_emails' => ($input['marketingEmails'] ?? false) === true]);
                return $id;
            });
        } catch (\PDOException $error) {
            throw Db::isDuplicate($error) ? $taken : $error;
        }
        Session::for('customer')->signIn($userId);
        Auth::forget();
        return ['user' => User::profile(Auth::customer())];
    }

    /** Answers the same way for every address. Only the email itself shows whether there is an account. */
    public static function forgotPassword(mixed $email): void
    {
        $email = Text::email($email);
        ApiError::throwIfInvalid(Rules::errors(['email' => Rules::email($email)]));
        $user = User::byEmail($email);
        if (!$user || $user['status'] !== 'active') {
            return;
        }
        if ((int) Db::value('SELECT COUNT(*) FROM password_resets WHERE user_id = ? AND created_at > UTC_TIMESTAMP() - INTERVAL 1 HOUR', [$user['id']]) >= 3) {
            return;
        }
        $token = bin2hex(random_bytes(32));
        Db::run('INSERT INTO password_resets (token_hash, user_id, expires_at, created_at) VALUES (?, ?, UTC_TIMESTAMP() + INTERVAL ? MINUTE, UTC_TIMESTAMP())', [hash('sha256', $token), $user['id'], self::RESET_MINUTES]);
        // The address comes from the configuration, never from the request's Host header.
        $link = rtrim(Env::get('APP_URL', 'http://127.0.0.1:5173'), '/') . "/#/account/reset-password?token={$token}";
        try {
            MailService::send($email, 'Choose your ZEEDAT password', "Use this link to choose a new password:\n\n{$link}\n\nIt works once and expires in " . self::RESET_MINUTES . " minutes. If you did not ask for it, ignore this message: your password has not changed.\n");
        } catch (\Throwable $error) {
            error_log('ZEEDAT: a password email could not be sent: ' . $error->getMessage());
        }
    }

    public static function resetTokenIsValid(string $token): bool
    {
        return Db::value("SELECT 1 FROM password_resets r JOIN users u ON u.id = r.user_id WHERE r.token_hash = ? AND r.used_at IS NULL AND r.expires_at > UTC_TIMESTAMP() AND u.status = 'active'", [hash('sha256', $token)]) !== null;
    }

    public static function resetPassword(array $input): void
    {
        $password = $input['password'] ?? null;
        ApiError::throwIfInvalid(Rules::errors(['password' => Rules::newPassword($password)]));
        $hash = hash('sha256', Text::clean($input['token'] ?? ''));
        Db::transaction(function () use ($hash, $password) {
            // Marking it used first means two requests with one link can't both succeed.
            $claimed = Db::run('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()', [$hash])->rowCount();
            if ($claimed !== 1) {
                throw new ApiError(400, 'invalid-token', 'This reset link has expired or was already used. Request a new one.');
            }
            $userId = (int) Db::value('SELECT user_id FROM password_resets WHERE token_hash = ?', [$hash]);
            User::setPassword($userId, $password);
            Db::run('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ? AND used_at IS NULL', [$userId]);
            Session::endAll($userId);
        });
        Auth::forget();
    }

    /** Changes the signed-in person's password and ends their other sessions. */
    public static function changePassword(string $area, int $userId, array $input): void
    {
        $current = is_string($input['currentPassword'] ?? null) ? $input['currentPassword'] : '';
        $next = $input['newPassword'] ?? null;
        self::confirmPassword($userId, $current, 'Your current password is incorrect.');
        ApiError::throwIfInvalid(Rules::errors(['newPassword' => Rules::newPassword($next)]));
        if ($next === $current) {
            throw new ApiError(400, 'same-password', 'Choose a password you haven’t used here.', ['newPassword' => 'Choose a different password from your current one.']);
        }
        Db::transaction(function () use ($userId, $next) {
            User::setPassword($userId, $next);
            Session::endAll($userId);
        });
        Session::for($area)->signIn($userId);
        Auth::forget();
    }

    /** Asks for the password again before a sensitive change, with the same limit as signing in. */
    public static function confirmPassword(int $userId, string $password, string $message): void
    {
        RateLimit::hit('confirm-password', (string) $userId, Contracts::get('account.maxSignInAttempts'), self::LOCK_SECONDS);
        $hash = Db::value('SELECT password_hash FROM users WHERE id = ?', [$userId]);
        if (!is_string($hash) || !password_verify($password, $hash)) {
            throw new ApiError(400, 'wrong-password', $message, ['currentPassword' => $message]);
        }
        RateLimit::clear('confirm-password', (string) $userId);
    }
}
