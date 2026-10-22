<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\WorkflowStage;
use App\Services\SmsBroadcastService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class SettingsController extends Controller
{
    /**
     * Default company identity information.
     */
    public const DEFAULT_COMPANY = [
        'name' => 'HS Creations',
        'tagline' => 'Signage, Print & Visual Identity Specialists',
        'email' => 'operations@hscreations.com.au',
        'phone' => '+61 400 000 000',
        'address' => 'Sydney, NSW, Australia',
        'currency' => 'AUD ($)',
        'timezone' => 'Australia/Sydney',
    ];

    public const DEFAULT_DEPARTMENTS = [
        'Design & Artwork',
        'Print & Production',
        'Signage & Fabrication',
        'Site Installation',
        'Sales & Estimation',
        'Field Operations',
        'Management & Administration',
    ];

    /**
     * Default 4-Color Brand Theme Palette.
     */
    public const DEFAULT_THEME = [
        'midnight' => '#010736', // Base dark canvas, sidebar, top headers
        'navy' => '#0D1C42',     // Cards, elevated surfaces, action bars
        'blue' => '#22396F',     // Primary action blue, active tabs, buttons, avatars
        'cream' => '#FCF1D0',    // Warm cream text, accents, high-contrast borders
    ];

    /**
     * Display the admin settings dashboard with the workflow stages, company settings, roles, and departments.
     */
    public function index(): Response
    {
        $stages = WorkflowStage::query()
            ->withCount('jobs')
            ->orderBy('sort_order', 'asc')
            ->get();

        $company = Cache::get('hs_company_settings', self::DEFAULT_COMPANY);
        $departments = Cache::get('hs_company_departments', self::DEFAULT_DEPARTMENTS);
        $theme = Cache::get('hs_company_theme', self::DEFAULT_THEME);

        // Department staff counts
        $departmentCounts = User::query()
            ->whereNotNull('department')
            ->where('department', '!=', '')
            ->selectRaw('department, count(*) as count')
            ->groupBy('department')
            ->pluck('count', 'department')
            ->toArray();

        // Role statistics
        $roleStats = [
            'admin_count' => User::where('role', 'admin')->count(),
            'staff_count' => User::where('role', 'staff')->count(),
            'active_count' => User::where('is_active', true)->count(),
        ];

        $smsService = app(SmsBroadcastService::class);
        $smsCredentials = $smsService->getCredentials();
        $smsSettings = [
            'username' => $smsCredentials['username'],
            'has_password' => ! empty($smsCredentials['password']),
            'from' => $smsCredentials['from'],
            'is_configured' => $smsService->isConfigured(),
        ];

        return Inertia::render('Admin/Settings/Index', [
            'stages' => $stages,
            'company' => $company,
            'theme' => $theme,
            'departments' => $departments,
            'departmentCounts' => $departmentCounts,
            'roleStats' => $roleStats,
            'availablePermissions' => array_values(User::PERMISSIONS_LIST),
            'smsSettings' => $smsSettings,
        ]);
    }

    /**
     * Update system-wide 4-color branding theme (Admin only).
     */
    public function updateBranding(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can update branding settings.');
        }

        $validated = $request->validate([
            'midnight' => ['required', 'string', 'regex:/^#([a-f0-9]{6}|[a-f0-9]{3})$/i'],
            'navy' => ['required', 'string', 'regex:/^#([a-f0-9]{6}|[a-f0-9]{3})$/i'],
            'blue' => ['required', 'string', 'regex:/^#([a-f0-9]{6}|[a-f0-9]{3})$/i'],
            'cream' => ['required', 'string', 'regex:/^#([a-f0-9]{6}|[a-f0-9]{3})$/i'],
        ]);

        Cache::forever('hs_company_theme', [
            'midnight' => strtoupper($validated['midnight']),
            'navy' => strtoupper($validated['navy']),
            'blue' => strtoupper($validated['blue']),
            'cream' => strtoupper($validated['cream']),
        ]);

        return redirect()->back()->with('success', 'System-wide branding color theme updated successfully.');
    }

    /**
     * Reset branding theme back to default HS Creations 4-color palette (Admin only).
     */
    public function resetBranding(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can reset branding settings.');
        }

        Cache::forever('hs_company_theme', self::DEFAULT_THEME);

        return redirect()->back()->with('success', 'Branding palette reset to HS Creations default.');
    }

    /**
     * Update managed departments list (Admin only).
     */
    public function updateDepartments(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can update department settings.');
        }

        $validated = $request->validate([
            'departments' => 'required|array|min:1',
            'departments.*' => 'required|string|max:100',
        ]);

        // Clean & unique department names
        $cleaned = array_values(array_unique(array_filter(array_map('trim', $validated['departments']))));

        Cache::forever('hs_company_departments', $cleaned);

        return redirect()->back()->with('success', 'Departments list updated successfully.');
    }

    /**
     * Update company operations profile and business info (Admin only).
     */
    public function updateCompany(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can update company settings.');
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'tagline' => 'nullable|string|max:255',
            'email' => 'required|email|max:255',
            'phone' => 'nullable|string|max:50',
            'address' => 'nullable|string|max:255',
            'currency' => 'required|string|max:50',
            'timezone' => 'required|string|max:100',
        ]);

        Cache::forever('hs_company_settings', $validated);

        return redirect()->back()->with('success', 'Company operations settings updated successfully.');
    }

    /**
     * Update SMS Broadcast credentials and settings (Admin only).
     */
    public function updateSmsSettings(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can update SMS settings.');
        }

        $validated = $request->validate([
            'username' => ['required', 'string', 'max:100'],
            'password' => ['nullable', 'string', 'max:150'],
            'from' => ['nullable', 'string', 'max:11'],
        ]);

        $current = Cache::get('hs_smsbroadcast_settings', []);
        $newPassword = ! empty($validated['password']) ? $validated['password'] : ($current['password'] ?? env('SMSBROADCAST_PASSWORD', ''));

        Cache::forever('hs_smsbroadcast_settings', [
            'username' => trim($validated['username']),
            'password' => trim((string) $newPassword),
            'from' => ! empty($validated['from']) ? substr(preg_replace('/[^a-zA-Z0-9]/', '', $validated['from']), 0, 11) : 'HSCreations',
        ]);

        return redirect()->back()->with('success', 'SMS Broadcast settings updated successfully.');
    }
}
