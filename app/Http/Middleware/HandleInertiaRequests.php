<?php

namespace App\Http\Middleware;

use App\Http\Controllers\SettingsController;
use App\Models\JobTicket;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that is loaded on the first page visit.
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determine the current asset version.
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        return [
            ...parent::share($request),
            'auth' => [
                'user' => $request->user() ? [
                    'id' => $request->user()->id,
                    'name' => $request->user()->name,
                    'email' => $request->user()->email,
                    'role' => $request->user()->role,
                    'phone' => $request->user()->phone,
                    'department' => $request->user()->department,
                    'avatar' => $request->user()->avatar,
                    'permissions' => $request->user()->effectivePermissions(),
                ] : null,
            ],
            'leadsCount' => fn () => $request->user() ? JobTicket::where('status', 'lead')->count() : 0,
            'unreadNotificationsCount' => fn () => $request->user() ? $request->user()->appNotifications()->where('type', '!=', 'chat_message')->unread()->count() : 0,
            'unreadChatCount' => fn () => $request->user() ? $request->user()->unreadChatCount() : 0,
            'brandTheme' => fn () => Cache::get('hs_company_theme', SettingsController::DEFAULT_THEME),
            'flash' => [
                'success' => fn () => $request->session()->get('success'),
                'error' => fn () => $request->session()->get('error'),
                'message' => fn () => $request->session()->get('message'),
            ],
        ];
    }
}
