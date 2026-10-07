<?php

namespace App\Providers;

use Illuminate\Support\Facades\Vite;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        // When running on shared hosting where public_html is separated from core,
        // point Vite to the correct manifest file location
        if (file_exists(public_path('build/manifest.json'))) {
            Vite::useManifestFilename('manifest.json');
        }

        Vite::prefetch(concurrency: 3);

        Password::defaults(function () {
            return app()->environment('testing')
                ? Password::min(8)
                : Password::min(8)->letters()->mixedCase()->numbers()->symbols();
        });
    }
}
