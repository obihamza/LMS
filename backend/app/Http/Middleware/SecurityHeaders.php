<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;

/** Keeps answers and files from being framed, guessed as another type, or kept by shared caches. */
class SecurityHeaders
{
    public function handle(Request $request, Closure $next)
    {
        $response = $next($request);
        $response->headers->add(['X-Content-Type-Options' => 'nosniff', 'X-Frame-Options' => 'DENY', 'Referrer-Policy' => 'same-origin']);
        $cache = (string) $response->headers->get('Cache-Control');
        if (! str_contains($cache, 'max-age')) {
            $response->headers->set('Cache-Control', str_contains($cache, 'public') ? 'private, no-cache' : 'no-store, private');
        }

        return $response;
    }
}
