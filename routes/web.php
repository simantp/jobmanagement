<?php

use App\Http\Controllers\ChatController;
use App\Http\Controllers\ClientController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\JobMaterialController;
use App\Http\Controllers\JobQuoteController;
use App\Http\Controllers\JobTicketController;
use App\Http\Controllers\LeadController;
use App\Http\Controllers\NotificationController;
use App\Http\Controllers\PhotoGalleryController;
use App\Http\Controllers\ProfileController;
use App\Http\Controllers\PublicDesignProofController;
use App\Http\Controllers\PublicJobTrackingController;
use App\Http\Controllers\PublicQuoteController;
use App\Http\Controllers\PushSubscriptionController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\StaffController;
use App\Http\Controllers\TeamController;
use App\Http\Controllers\TravelTimeController;
use App\Http\Controllers\WorkflowStageController;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

// Public customer job tracking route (no login required)
Route::get('/tracking/{token}', [PublicJobTrackingController::class, 'show'])->name('jobs.public.tracking');

// Public customer quote view & approval routes (no login required)
Route::get('/quotes/view/{token}', [PublicQuoteController::class, 'show'])->name('quotes.public.show');
Route::post('/quotes/view/{token}/approve', [PublicQuoteController::class, 'approve'])->name('quotes.public.approve');
Route::post('/quotes/view/{token}/changes', [PublicQuoteController::class, 'requestChanges'])->name('quotes.public.changes');

// Public customer design proof review & approval routes (no login required)
Route::get('/design-proofs/view/{token}', [PublicDesignProofController::class, 'show'])->name('design-proofs.public.show');
Route::post('/design-proofs/view/{token}/approve', [PublicDesignProofController::class, 'approve'])->name('design-proofs.public.approve');
Route::post('/design-proofs/view/{token}/changes', [PublicDesignProofController::class, 'requestChanges'])->name('design-proofs.public.changes');
Route::get('/design-proofs/view/{token}/download/{fileId}', [PublicDesignProofController::class, 'downloadFile'])->name('design-proofs.public.download');

// Direct storage fallback route for shared hosting when symlinks are broken/unsupported
Route::get('/storage/{path}', function (string $path) {
    $filePath = storage_path('app/public/'.$path);
    if (! file_exists($filePath)) {
        abort(404);
    }

    $mime = mime_content_type($filePath) ?: 'application/octet-stream';

    return response()->file($filePath, [
        'Content-Type' => $mime,
        'Cache-Control' => 'public, max-age=86400',
    ]);
})->where('path', '.*')->name('storage.fallback');

// Redirect root to dashboard (if authenticated) or login
Route::get('/', function () {
    if (auth()->check()) {
        return redirect()->route('dashboard');
    }

    return redirect()->route('login');
});

Route::middleware(['auth'])->group(function (): void {
    // Role-tailored Dashboard
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

    // Dedicated Leads tab & conversion
    Route::get('/leads', [LeadController::class, 'index'])->name('leads.index');
    Route::get('/leads/{job}', [LeadController::class, 'show'])->name('leads.show')->withTrashed();
    Route::patch('/leads/{job}', [LeadController::class, 'update'])->name('leads.update');
    Route::patch('/leads/{job}/assign', [LeadController::class, 'assign'])->name('leads.assign');
    Route::patch('/leads/{job}/convert', [LeadController::class, 'convert'])->name('leads.convert');

    // Jobs routes (Accessible by both Admin and Staff)
    Route::get('/jobs', [JobTicketController::class, 'index'])->name('jobs.index');
    Route::post('/jobs', [JobTicketController::class, 'store'])->name('jobs.store');
    Route::get('/jobs/{job}', [JobTicketController::class, 'show'])->name('jobs.show')->withTrashed();
    Route::patch('/jobs/{job}', [JobTicketController::class, 'update'])->name('jobs.update');
    Route::patch('/jobs/{job}/status', [JobTicketController::class, 'updateStatus'])->name('jobs.update-status');
    Route::patch('/jobs/{job}/stage', [JobTicketController::class, 'updateStage'])->name('jobs.update-stage');
    Route::post('/jobs/{job}/notes', [JobTicketController::class, 'addNote'])->name('jobs.add-note');
    Route::post('/jobs/{job}/photos', [JobTicketController::class, 'uploadPhoto'])->name('jobs.upload-photo');

    // Central Job Photo Gallery (Accessible by all users)
    Route::get('/gallery', [PhotoGalleryController::class, 'index'])->name('gallery.index');

    // In-App Notification Center & Real-Time Sync
    Route::get('/notifications', [NotificationController::class, 'index'])->name('notifications.index');
    Route::get('/api/notifications/unread', [NotificationController::class, 'unread'])->name('notifications.unread');
    Route::patch('/notifications/{notification}/read', [NotificationController::class, 'markAsRead'])->name('notifications.mark-read');
    Route::post('/notifications/mark-all-read', [NotificationController::class, 'markAllAsRead'])->name('notifications.mark-all-read');
    Route::delete('/notifications/{notification}', [NotificationController::class, 'destroy'])->name('notifications.destroy');

    // Web Push Subscriptions for Mobile PWA Alerts & Chat
    Route::get('/api/push/vapid-key', [PushSubscriptionController::class, 'vapidKey'])->name('push.vapid-key');
    Route::post('/api/push/subscribe', [PushSubscriptionController::class, 'store'])->name('push.subscribe');
    Route::post('/api/push/unsubscribe', [PushSubscriptionController::class, 'destroy'])->name('push.unsubscribe');
    Route::post('/api/push/test', [PushSubscriptionController::class, 'test'])->name('push.test');

    // Real-Time Group & Job Chat System
    Route::get('/api/chat/channels', [ChatController::class, 'channels'])->name('chat.channels');
    Route::get('/api/chat/channels/{channel}/messages', [ChatController::class, 'messages'])->name('chat.messages');
    Route::post('/api/chat/channels/{channel}/messages', [ChatController::class, 'sendMessage'])->name('chat.send-message');
    Route::post('/api/chat/channels/{channel}/read', [ChatController::class, 'markAsRead'])->name('chat.mark-read');
    Route::post('/api/chat/jobs/{job}/room', [ChatController::class, 'createJobRoom'])->name('chat.job-room');
    Route::get('/api/chat/channels/{channel}/members', [ChatController::class, 'members'])->name('chat.members');
    Route::post('/api/chat/channels/{channel}/members', [ChatController::class, 'addMember'])->name('chat.add-member');
    Route::delete('/api/chat/channels/{channel}/members/{targetUser}', [ChatController::class, 'removeMember'])->name('chat.remove-member');
    Route::patch('/api/chat/channels/{channel}', [ChatController::class, 'updateChannel'])->name('chat.update-channel');
    Route::patch('/api/chat/channels/{channel}/messages/{message}', [ChatController::class, 'updateMessage'])->name('chat.update-message');

    // Client Search for Lead/Job creation autocompletion
    Route::get('/api/clients/search', [ClientController::class, 'search'])->name('clients.search');

    // Real-Time Travel Calculation between Office HQ and Customer Site Address
    Route::post('/api/travel-time/estimate', [TravelTimeController::class, 'estimate'])->name('travel-time.estimate');
    Route::get('/api/travel-time/office-address', [TravelTimeController::class, 'officeAddress'])->name('travel-time.office-address');

    // Job Materials management
    Route::post('/jobs/{job}/materials', [JobMaterialController::class, 'store'])->name('jobs.materials.store');
    Route::patch('/jobs/{job}/materials/{material}', [JobMaterialController::class, 'update'])->name('jobs.materials.update');
    Route::delete('/jobs/{job}/materials/{material}', [JobMaterialController::class, 'destroy'])->name('jobs.materials.destroy');

    // Job Quotes management
    Route::post('/jobs/{job}/quotes', [JobQuoteController::class, 'store'])->name('jobs.quotes.store');
    Route::patch('/jobs/{job}/quotes/{quote}', [JobQuoteController::class, 'update'])->name('jobs.quotes.update');
    Route::delete('/jobs/{job}/quotes/{quote}', [JobQuoteController::class, 'destroy'])->name('jobs.quotes.destroy');
    Route::post('/jobs/{job}/quotes/{quote}/send-email', [JobQuoteController::class, 'sendEmail'])->name('jobs.quotes.send-email');
    Route::patch('/jobs/{job}/quotes/{quote}/admin-approve', [JobQuoteController::class, 'adminApprove'])->name('jobs.quotes.admin-approve');

    // Job Design Proofs management
    Route::patch('/jobs/{job}/design-proofs/{proof}/admin-approve', [PublicDesignProofController::class, 'adminApprove'])->name('jobs.design-proofs.admin-approve');

    // Admin-only operations
    Route::middleware('role:admin')->group(function (): void {
        Route::delete('/jobs/{job}', [JobTicketController::class, 'destroy'])->name('jobs.destroy');
        Route::patch('/jobs/{job}/restore', [JobTicketController::class, 'restore'])->name('jobs.restore')->withTrashed();
        Route::delete('/jobs/{job}/notes/{note}', [JobTicketController::class, 'deleteNote'])->name('jobs.notes.destroy');
        Route::delete('/jobs/{job}/attachments/{attachment}', [JobTicketController::class, 'deleteAttachment'])->name('jobs.attachments.destroy');

        Route::delete('/leads/{job}', [LeadController::class, 'archive'])->name('leads.destroy');
        Route::patch('/leads/{job}/restore', [LeadController::class, 'restore'])->name('leads.restore')->withTrashed();

        // Settings & Workflow Stages management
        Route::get('/admin/settings', [SettingsController::class, 'index'])->name('settings.index');
        Route::patch('/admin/settings/company', [SettingsController::class, 'updateCompany'])->name('settings.company.update');
        Route::patch('/admin/settings/branding', [SettingsController::class, 'updateBranding'])->name('settings.branding.update');
        Route::post('/admin/settings/branding/reset', [SettingsController::class, 'resetBranding'])->name('settings.branding.reset');
        Route::patch('/admin/settings/departments', [SettingsController::class, 'updateDepartments'])->name('settings.departments.update');
        Route::get('/admin/workflow-stages', [WorkflowStageController::class, 'index'])->name('workflow-stages.index');
        Route::post('/admin/workflow-stages', [WorkflowStageController::class, 'store'])->name('workflow-stages.store');
        Route::patch('/admin/workflow-stages/reorder', [WorkflowStageController::class, 'reorder'])->name('workflow-stages.reorder');
        Route::patch('/admin/workflow-stages/{stage}', [WorkflowStageController::class, 'update'])->name('workflow-stages.update');
        Route::delete('/admin/workflow-stages/{stage}', [WorkflowStageController::class, 'destroy'])->name('workflow-stages.destroy');

        // Full Staff & User Team management
        Route::get('/staff', [StaffController::class, 'index'])->name('staff.index');
        Route::post('/staff', [StaffController::class, 'store'])->name('staff.store');
        Route::get('/staff/{user}', [StaffController::class, 'show'])->name('staff.show')->withTrashed();
        Route::patch('/staff/{user}', [StaffController::class, 'update'])->name('staff.update')->withTrashed();
        Route::patch('/staff/{user}/toggle', [StaffController::class, 'toggleStatus'])->name('staff.toggle');
        Route::delete('/staff/{user}', [StaffController::class, 'destroy'])->name('staff.destroy');
        Route::patch('/staff/{user}/restore', [StaffController::class, 'restore'])->name('staff.restore')->withTrashed();

        // Teams & Crews management
        Route::get('/teams', [TeamController::class, 'index'])->name('teams.index');
        Route::post('/teams', [TeamController::class, 'store'])->name('teams.store');
        Route::get('/teams/{team}', [TeamController::class, 'show'])->name('teams.show')->withTrashed();
        Route::patch('/teams/{team}', [TeamController::class, 'update'])->name('teams.update')->withTrashed();
        Route::delete('/teams/{team}', [TeamController::class, 'destroy'])->name('teams.destroy');
        Route::patch('/teams/{team}/restore', [TeamController::class, 'restore'])->name('teams.restore')->withTrashed();
        Route::patch('/jobs/{job}/assign-team', [TeamController::class, 'assignToJob'])->name('jobs.assign-team');

        // Client Management
        Route::get('/clients', [ClientController::class, 'index'])->name('clients.index');
        Route::post('/clients', [ClientController::class, 'store'])->name('clients.store');
        Route::get('/clients/{client}', [ClientController::class, 'show'])->name('clients.show')->withTrashed();
        Route::patch('/clients/{client}', [ClientController::class, 'update'])->name('clients.update')->withTrashed();
        Route::delete('/clients/{client}', [ClientController::class, 'destroy'])->name('clients.destroy');
        Route::patch('/clients/{client}/restore', [ClientController::class, 'restore'])->name('clients.restore')->withTrashed();
    });

    // Profile
    Route::get('/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('/profile', [ProfileController::class, 'update'])->name('profile.update');
    Route::delete('/profile', [ProfileController::class, 'destroy'])->name('profile.destroy');
});

// One-time Setup Helper for Shared Hosting without SSH access
// Usage: Visit /shared-hosting-setup?key=YOUR_APP_KEY to run migrations, link storage, and cache routes
Route::get('/shared-hosting-setup', function (Request $request) {
    $expectedKey = config('app.key');
    if (empty($expectedKey) || $request->query('key') !== $expectedKey) {
        abort(403, 'Unauthorized setup access. Please provide valid ?key=APP_KEY matching your .env file.');
    }

    if ($request->query('action') === 'php_info') {
        $extensions = get_loaded_extensions();
        sort($extensions);

        $opcacheActive = false;
        if (function_exists('opcache_get_status')) {
            $status = @opcache_get_status(false);
            $opcacheActive = is_array($status) && ! empty($status['opcache_enabled']);
        }

        return response()->json([
            'php_version' => PHP_VERSION,
            'opcache_extension_loaded' => extension_loaded('Zend OPcache') || extension_loaded('opcache'),
            'opcache_active' => $opcacheActive,
            'loaded_extensions' => $extensions,
            'mbstring_loaded' => extension_loaded('mbstring'),
            'openssl_loaded' => extension_loaded('openssl'),
            'curl_loaded' => extension_loaded('curl'),
            'pdo_mysql_loaded' => extension_loaded('pdo_mysql'),
            'gmp_loaded' => extension_loaded('gmp'),
        ]);
    }

    if ($request->query('action') === 'optimize') {
        $res = [];
        try {
            Artisan::call('config:cache');
            $res['config'] = 'Config cached';
        } catch (Throwable $e) {
            $res['config_error'] = $e->getMessage();
        }

        try {
            Artisan::call('route:cache');
            $res['routes'] = 'Routes cached';
        } catch (Throwable $e) {
            $res['route_error'] = $e->getMessage();
        }

        try {
            Artisan::call('view:cache');
            $res['views'] = 'Views cached';
        } catch (Throwable $e) {
            $res['view_error'] = $e->getMessage();
        }

        return response()->json([
            'status' => 'success',
            'message' => 'Laravel application optimized! Configuration, routes, and views are now pre-compiled in memory for high-speed performance.',
            'results' => $res,
        ]);
    }

    if ($request->query('action') === 'clear_cache') {
        Artisan::call('optimize:clear');

        return response()->json([
            'status' => 'success',
            'message' => 'All application caches cleared.',
        ]);
    }

    if ($request->query('action') === 'test_routes') {
        $diagUser = User::where('role', 'admin')->first();
        $results = [];

        foreach (['leads' => LeadController::class,
            'jobs' => JobTicketController::class,
            'gallery' => PhotoGalleryController::class] as $name => $ctrl) {
            try {
                $req = Request::create('/'.$name, 'GET');
                $req->setUserResolver(fn () => $diagUser);
                $res = app($ctrl)->index($req);
                $httpRes = $res->toResponse($req);
                $results[$name] = ['status' => $httpRes->getStatusCode(), 'ok' => true];
            } catch (Throwable $err) {
                $results[$name] = [
                    'ok' => false,
                    'error' => $err->getMessage(),
                    'file' => $err->getFile(),
                    'line' => $err->getLine(),
                    'trace' => array_slice(explode("\n", $err->getTraceAsString()), 0, 10),
                ];
            }
        }

        // Also fetch last 50 lines of laravel.log
        $logPath = storage_path('logs/laravel.log');
        $logTail = file_exists($logPath) ? array_slice(file($logPath), -50) : ['No log file found at '.$logPath];

        return response()->json([
            'results' => $results,
            'log_tail' => $logTail,
        ]);
    }

    $output = [];

    try {
        $migrator = app('migrator');
        $migrator->run([database_path('migrations')], ['force' => true]);
        $output['migrate'] = 'Migrations completed successfully. '.count($migrator->getNotes()).' action(s).';
    } catch (Throwable $e) {
        try {
            Artisan::call('migrate', ['--force' => true]);
            $output['migrate'] = trim(Artisan::output());
        } catch (Throwable $ae) {
            $output['migrate_error'] = $e->getMessage().' | Artisan: '.$ae->getMessage();
        }
    }

    try {
        app(DatabaseSeeder::class)->run();
        $output['db_seed'] = 'DatabaseSeeder completed successfully.';
    } catch (Throwable $e) {
        try {
            Artisan::call('db:seed', ['--force' => true]);
            $output['db_seed'] = trim(Artisan::output());
        } catch (Throwable $ae) {
            $output['db_seed_error'] = $e->getMessage();
        }
    }

    try {
        $target = storage_path('app/public');
        $link = public_path('storage');
        if (! file_exists($link)) {
            @symlink($target, $link);
            $output['storage_link'] = 'Storage link created via PHP symlink.';
        } else {
            $output['storage_link'] = 'Storage link already exists.';
        }
    } catch (Throwable $e) {
        try {
            Artisan::call('storage:link');
            $output['storage_link'] = trim(Artisan::output());
        } catch (Throwable $ae) {
            $output['storage_link_note'] = $e->getMessage();
        }
    }

    try {
        Artisan::call('config:clear');
        Artisan::call('route:clear');
        Artisan::call('view:clear');
        $output['optimize'] = 'Caches cleared successfully.';
    } catch (Throwable $e) {
        $output['optimize_error'] = $e->getMessage();
    }

    return response()->json([
        'status' => 'success',
        'message' => 'HS Creations Shared Hosting Setup Completed!',
        'results' => $output,
    ]);
});

require __DIR__.'/auth.php';
