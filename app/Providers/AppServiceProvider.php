<?php

namespace App\Providers;

use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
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

        // Self-healing schema check for shared hosting environments
        if (! app()->environment('testing') && ! app()->runningInConsole()) {
            try {
                if (! Cache::get('hs_schema_v1_35_22_verified')) {
                    $this->ensureLatestSchemaColumns();
                    Cache::put('hs_schema_v1_35_22_verified', true, now()->addDays(30));
                }
            } catch (\Throwable) {
                // Fail silently if database connection is not yet available
            }
        }
    }

    /**
     * Automatically ensure latest columns and tables exist on live database.
     */
    protected function ensureLatestSchemaColumns(): void
    {
        if (Schema::hasTable('job_design_proofs')) {
            if (! Schema::hasColumn('job_design_proofs', 'deleted_at')) {
                Schema::table('job_design_proofs', function (Blueprint $table): void {
                    $table->softDeletes();
                });
            }
            if (! Schema::hasColumn('job_design_proofs', 'approved_by_email')) {
                Schema::table('job_design_proofs', function (Blueprint $table): void {
                    $table->string('approved_by_email')->nullable();
                });
            }
            if (! Schema::hasColumn('job_design_proofs', 'client_notes')) {
                Schema::table('job_design_proofs', function (Blueprint $table): void {
                    $table->text('client_notes')->nullable();
                });
            }
        }

        if (Schema::hasTable('job_design_proof_files')) {
            if (! Schema::hasColumn('job_design_proof_files', 'caption')) {
                Schema::table('job_design_proof_files', function (Blueprint $table): void {
                    $table->string('caption')->nullable();
                });
            }
        }
    }
}
