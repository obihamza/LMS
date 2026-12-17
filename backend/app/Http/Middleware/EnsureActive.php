<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** A suspended account loses access on its next request, not at its next sign-in. */
class EnsureActive
{
    public function handle(Request $request, Closure $next)
    {
        abort_unless($request->user()?->isActive(), 403, __('portal.inactive'));

        return $next($request);
    }
}
