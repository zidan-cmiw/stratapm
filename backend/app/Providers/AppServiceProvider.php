<?php

namespace App\Providers;

use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        //
    }

    public function boot(): void
    {
        // NFR-02: 60 requests/minute per authenticated user (or IP for guests).
        RateLimiter::for('api', fn (Request $request) => Limit::perMinute(60)
            ->by($request->user()?->id ?: $request->ip()));

        // Credential attempts are limited per account + IP so one noisy client cannot
        // lock every demo account out of the presentation laptop.
        RateLimiter::for('login', fn (Request $request) => Limit::perMinute(20)
            ->by(mb_strtolower((string) $request->input('email')).'|'.$request->ip()));
    }
}
