<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

class PortalLocale
{
    public function handle(Request $request, Closure $next)
    {
        app()->setLocale($request->getPreferredLanguage(['ar', 'en']) ?? 'ar');

        return $next($request);
    }
}
