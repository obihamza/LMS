<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;

class AppServiceProvider extends ServiceProvider
{
    public function boot(): void
    {
        // A whole campus can share one address, so guesses are counted per account first and per address only loosely.
        RateLimiter::for('sign-in', fn (Request $request) => [
            Limit::perMinute(8)->by('account|'.Str::lower(Str::limit((string) $request->string('email'), 190, '')).'|'.$request->ip()),
            Limit::perMinute(120)->by('address|'.$request->ip()),
        ]);
    }
}
