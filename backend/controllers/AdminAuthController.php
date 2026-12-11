<?php
declare(strict_types=1);

final class AdminAuthController
{
    private static function isSetupTokenConfigured(): bool
    {
        $token = envValue('ADMIN_SETUP_TOKEN');
        return $token !== null && trim($token) !== '';
    }

    private static function isTableMissingException(PDOException $error): bool
    {
        $sqlState = (string)$error->getCode();
        return $sqlState === '42S02' || str_contains($error->getMessage(), '42S02') || str_contains($error->getMessage(), '1146');
    }

    private static function authenticatedAdmin(PDO $pdo): ?array
    {
        startAdminSession();
        $adminId = $_SESSION['admin_id'] ?? null;
        if (!is_int($adminId) && !ctype_digit((string)$adminId)) {
            return null;
        }
        $user = AdminUser::findById($pdo, (int)$adminId);
        if ($user === null || (int)$user['is_active'] !== 1) {
            unset($_SESSION['admin_id']);
            return null;
        }
        return AdminUser::toPublicProfile($user);
    }

    public static function me(): void
    {
        $csrfToken = ensureCsrfToken();

        try {
            $pdo = createDatabaseConnection();
        } catch (RuntimeException) {
            jsonResponse([
                'data' => [
                    'authenticated' => false,
                    'admin' => null,
                    'status' => 'db_not_configured',
                    'setupEnabled' => false,
                    'csrfToken' => $csrfToken,
                ],
            ]);
            return;
        } catch (PDOException) {
            error_log('ZEEDAT admin session check: database connection failed');
            jsonResponse([
                'data' => [
                    'authenticated' => false,
                    'admin' => null,
                    'status' => 'db_unavailable',
                    'setupEnabled' => false,
                    'csrfToken' => $csrfToken,
                ],
            ]);
            return;
        }

        try {
            $count = AdminUser::countAll($pdo);
        } catch (PDOException $error) {
            if (self::isTableMissingException($error)) {
                jsonResponse([
                    'data' => [
                        'authenticated' => false,
                        'admin' => null,
                        'status' => 'needs_setup',
                        'tableReady' => false,
                        'setupEnabled' => self::isSetupTokenConfigured(),
                        'csrfToken' => $csrfToken,
                    ],
                ]);
                return;
            }
            error_log('ZEEDAT admin session check: query failed');
            jsonResponse([
                'data' => [
                    'authenticated' => false,
                    'admin' => null,
                    'status' => 'db_unavailable',
                    'setupEnabled' => false,
                    'csrfToken' => $csrfToken,
                ],
            ]);
            return;
        }

        if ($count === 0) {
            jsonResponse([
                'data' => [
                    'authenticated' => false,
                    'admin' => null,
                    'status' => 'needs_setup',
                    'tableReady' => true,
                    'setupEnabled' => self::isSetupTokenConfigured(),
                    'csrfToken' => $csrfToken,
                ],
            ]);
            return;
        }

        $admin = self::authenticatedAdmin($pdo);
        jsonResponse([
            'data' => [
                'authenticated' => $admin !== null,
                'admin' => $admin,
                'status' => $admin !== null ? 'authenticated' : 'unauthenticated',
                'setupEnabled' => false,
                'csrfToken' => $csrfToken,
            ],
        ]);
    }

    public static function setup(): void
    {
        if (!verifyCsrfOrFail()) {
            return;
        }

        $expectedToken = envValue('ADMIN_SETUP_TOKEN');
        if ($expectedToken === null || trim($expectedToken) === '') {
            jsonResponse([
                'error' => [
                    'code' => 'SETUP_DISABLED',
                    'message' => 'Initial admin setup is disabled. Set ADMIN_SETUP_TOKEN in backend/.env first.',
                ],
            ], 403);
            return;
        }

        $body = readJsonBody();
        if ($body === null) {
            jsonResponse(['error' => ['code' => 'INVALID_JSON', 'message' => 'Invalid JSON request body.']], 400);
            return;
        }

        $setupToken = trim((string)($body['setupToken'] ?? ''));
        if ($setupToken === '' || !hash_equals(trim($expectedToken), $setupToken)) {
            jsonResponse([
                'error' => [
                    'code' => 'INVALID_SETUP_TOKEN',
                    'message' => 'Invalid setup token. Check ADMIN_SETUP_TOKEN in backend/.env.',
                ],
            ], 403);
            return;
        }

        $name = trim((string)($body['name'] ?? ''));
        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if (strlen($name) < 2 || strlen($name) > 120) {
            jsonResponse(['error' => ['code' => 'VALIDATION_ERROR', 'message' => 'Name must be between 2 and 120 characters.']], 422);
            return;
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            jsonResponse(['error' => ['code' => 'VALIDATION_ERROR', 'message' => 'Enter a valid email address.']], 422);
            return;
        }
        if (strlen($password) < 10) {
            jsonResponse(['error' => ['code' => 'VALIDATION_ERROR', 'message' => 'Password must be at least 10 characters long.']], 422);
            return;
        }

        $pdo = createDatabaseConnection();
        AdminUser::ensureTable($pdo);

        if (AdminUser::countAll($pdo) > 0) {
            jsonResponse([
                'error' => [
                    'code' => 'ALREADY_INITIALIZED',
                    'message' => 'An admin account already exists. Sign in instead.',
                ],
            ], 403);
            return;
        }

        $hash = password_hash($password, PASSWORD_DEFAULT);
        $adminId = AdminUser::create($pdo, $name, $email, $hash, 'owner');
        AdminUser::touchLastLogin($pdo, $adminId);
        $created = AdminUser::findById($pdo, $adminId);

        startAdminSession();
        session_regenerate_id(true);
        $_SESSION['admin_id'] = $adminId;
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

        jsonResponse([
            'data' => [
                'authenticated' => true,
                'admin' => $created !== null ? AdminUser::toPublicProfile($created) : null,
                'csrfToken' => $_SESSION['csrf_token'],
            ],
        ], 201);
    }

    public static function login(): void
    {
        if (!verifyCsrfOrFail()) {
            return;
        }

        $body = readJsonBody();
        if ($body === null) {
            jsonResponse(['error' => ['code' => 'INVALID_JSON', 'message' => 'Invalid JSON request body.']], 400);
            return;
        }

        $email = strtolower(trim((string)($body['email'] ?? '')));
        $password = (string)($body['password'] ?? '');

        if ($email === '' || $password === '') {
            jsonResponse(['error' => ['code' => 'VALIDATION_ERROR', 'message' => 'Email and password are required.']], 422);
            return;
        }

        if (isLoginRateLimited($email)) {
            jsonResponse([
                'error' => [
                    'code' => 'RATE_LIMITED',
                    'message' => 'Too many sign-in attempts. Please wait 15 minutes and try again.',
                ],
            ], 429);
            return;
        }

        $pdo = createDatabaseConnection();
        $user = AdminUser::findByEmail($pdo, $email);

        if ($user === null || (int)$user['is_active'] !== 1 || !password_verify($password, (string)$user['password_hash'])) {
            recordFailedLoginAttempt($email);
            jsonResponse([
                'error' => [
                    'code' => 'INVALID_CREDENTIALS',
                    'message' => 'Invalid email or password.',
                ],
            ], 401);
            return;
        }

        clearLoginAttempts($email);
        $adminId = (int)$user['id'];
        AdminUser::touchLastLogin($pdo, $adminId);
        $fresh = AdminUser::findById($pdo, $adminId);

        startAdminSession();
        session_regenerate_id(true);
        $_SESSION['admin_id'] = $adminId;
        $_SESSION['csrf_token'] = bin2hex(random_bytes(32));

        jsonResponse([
            'data' => [
                'authenticated' => true,
                'admin' => $fresh !== null ? AdminUser::toPublicProfile($fresh) : AdminUser::toPublicProfile($user),
                'csrfToken' => $_SESSION['csrf_token'],
            ],
        ]);
    }

    public static function logout(): void
    {
        if (!verifyCsrfOrFail()) {
            return;
        }

        destroyAdminSession();
        $freshCsrf = ensureCsrfToken();

        jsonResponse([
            'data' => [
                'authenticated' => false,
                'admin' => null,
                'csrfToken' => $freshCsrf,
            ],
        ]);
    }

    public static function dashboard(): void
    {
        $pdo = createDatabaseConnection();
        $admin = self::authenticatedAdmin($pdo);
        if ($admin === null) {
            jsonResponse([
                'error' => [
                    'code' => 'UNAUTHENTICATED',
                    'message' => 'Admin sign-in is required.',
                ],
            ], 401);
            return;
        }

        $dbVersion = null;
        try {
            $ver = $pdo->query('SELECT VERSION()')->fetchColumn();
            if (is_string($ver)) {
                $dbVersion = $ver;
            }
        } catch (PDOException) {
            $dbVersion = null;
        }

        jsonResponse([
            'data' => [
                'admin' => $admin,
                'admins' => AdminUser::listAll($pdo),
                'system' => [
                    'apiStatus' => 'ok',
                    'databaseStatus' => 'connected',
                    'databaseVersion' => $dbVersion,
                    'phpVersion' => PHP_VERSION,
                    'environment' => envValue('APP_ENV', 'production') ?? 'production',
                    'setupTokenStillActive' => self::isSetupTokenConfigured(),
                ],
                'modules' => [
                    ['name' => 'Design System', 'status' => 'active'],
                    ['name' => 'Header & Navigation', 'status' => 'active'],
                    ['name' => 'Admin Authentication', 'status' => 'active'],
                    ['name' => 'Catalog & Inventory API', 'status' => 'planned'],
                    ['name' => 'Repair Requests API', 'status' => 'planned'],
                    ['name' => 'Orders & Checkout API', 'status' => 'planned'],
                ],
            ],
        ]);
    }
}
