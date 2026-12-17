<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Passes when the Computer Center member holds at least one of the listed permissions. */
class EnsurePermission
{
    public function handle(Request $request, Closure $next, string ...$permissions)
    {
        abort_unless($request->user()?->permitted(...$permissions), 403, __('portal.forbidden'));

        return $next($request);
    }
}
