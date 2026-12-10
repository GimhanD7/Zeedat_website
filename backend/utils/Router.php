<?php
declare(strict_types=1);

namespace Zeedat\Utils;

use Zeedat\Middleware\Auth;
use Zeedat\Middleware\Csrf;
use Zeedat\Middleware\RateLimit;
use Zeedat\Middleware\Session;

/**
 * Runs the route table in routes/api.php. Each route says what it needs, so
 * access rules can be read (and tested) in one place:
 *
 *   auth   'customer' or 'staff': must be signed in
 *   can    permission, or a list where one is enough (staff only)
 *   csrf   false only for requests that change nothing
 *   limit  [most requests, seconds] for each IP address
 */
final class Router
{
    /** @param list<array{0: string, 1: string, 2: callable, 3?: array}> $routes */
    public function __construct(private readonly array $routes, private readonly string $prefix)
    {
    }

    public function handle(Request $request): Response
    {
        $path = rtrim(substr($request->path, strlen($this->prefix)), '/') ?: '/';
        $allowed = [];
        if (str_starts_with($request->path, $this->prefix)) {
            foreach ($this->routes as $route) {
                if (!preg_match(self::pattern($route[1]), $path, $match)) {
                    continue;
                }
                if ($route[0] !== ($request->method === 'HEAD' ? 'GET' : $request->method)) {
                    $allowed[] = $route[0];
                    continue;
                }
                $request->params = array_map(rawurldecode(...), array_filter($match, is_string(...), ARRAY_FILTER_USE_KEY));
                return $this->run($route, $request);
            }
        }
        if ($allowed) {
            throw new ApiError(405, 'method-not-allowed', 'This address does not support that request.', [], ['Allow' => implode(', ', array_unique($allowed))]);
        }
        throw new ApiError(404, 'not-found', 'There is nothing at this address.');
    }

    private function run(array $route, Request $request): Response
    {
        [$method, $path, $handler] = $route;
        $needs = $route[3] ?? [];
        $area = str_starts_with($path, '/admin') ? 'staff' : 'customer';
        if (isset($needs['limit'])) {
            RateLimit::hit("{$method} {$path}", Request::ip(), ...$needs['limit']);
        }
        if (($needs['auth'] ?? null) === 'customer') {
            Auth::customer();
        }
        if (($needs['auth'] ?? null) === 'staff' || isset($needs['can'])) {
            Auth::staff();
        }
        if ($request->isUnsafe() && ($needs['csrf'] ?? true)) {
            Csrf::check($area);
        }
        if (isset($needs['can'])) {
            Auth::need(...(array) $needs['can']);
        }
        $before = $request->isUnsafe() ? Session::for($area)->id() : null;
        $result = $handler($request);
        if ($request->isUnsafe() && Session::for($area)->id() !== null && Session::for($area)->id() !== $before) {
            header('X-CSRF-Token: ' . Session::for($area)->csrfToken()); // signing in starts a new session with a new token
        }
        return $result instanceof Response ? $result : Response::json($result);
    }

    private static function pattern(string $path): string
    {
        return '#^' . preg_replace('/\{(\w+)\}/', '(?<$1>[^/]{1,200})', $path) . '$#D';
    }
}
