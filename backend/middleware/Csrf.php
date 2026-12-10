<?php
declare(strict_types=1);

namespace Zeedat\Middleware;

use Zeedat\Utils\ApiError;
use Zeedat\Utils\Request;

/**
 * Every change must carry the session's token in a header. Another website can
 * make a browser send the cookie, but it can't read the token or set the header.
 */
final class Csrf
{
    public static function check(string $area): void
    {
        if (!Session::for($area)->acceptsCsrf(Request::header('X-CSRF-Token'))) {
            throw new ApiError(419, 'csrf', 'This page was open for a long time. Try again.');
        }
    }
}
