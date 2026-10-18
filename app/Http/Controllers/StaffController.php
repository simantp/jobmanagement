<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\MediaStorageService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    /**
     * Display a listing of all users / team members (Admins & Staff).
     */
    public function index(Request $request): Response
    {
        $roleFilter = $request->input('role', 'all');
        $search = $request->input('search');
        $showArchived = filter_var($request->input('archived', false), FILTER_VALIDATE_BOOLEAN);

        $query = User::query()
            ->withCount([
                'assignedJobs as total_jobs',
                'assignedJobs as active_jobs' => function ($query): void {
                    $query->whereIn('status', ['pending', 'in_progress']);
                },
                'assignedJobs as completed_jobs' => function ($query): void {
                    $query->where('status', 'completed');
                },
            ]);

        if ($showArchived) {
            $query->onlyTrashed();
        } else {
            $query->withoutTrashed();
        }

        if ($roleFilter !== 'all' && in_array($roleFilter, ['admin', 'staff'], true)) {
            $query->where('role', $roleFilter);
        }

        if (! empty($search)) {
            $term = '%'.$search.'%';
            $query->where(function ($q) use ($term): void {
                $q->where('name', 'like', $term)
                    ->orWhere('email', 'like', $term)
                    ->orWhere('department', 'like', $term)
                    ->orWhere('phone', 'like', $term);
            });
        }

        $staffMembers = $query->orderBy('name', 'asc')->paginate(12)->withQueryString();

        $counts = [
            'total' => User::count(),
            'admins' => User::where('role', 'admin')->count(),
            'staff' => User::where('role', 'staff')->count(),
            'active' => User::where('is_active', true)->count(),
            'archived' => User::onlyTrashed()->count(),
        ];

        $departmentPresets = Cache::get('hs_company_departments', SettingsController::DEFAULT_DEPARTMENTS);

        return Inertia::render('Staff/Index', [
            'staffMembers' => $staffMembers,
            'filters' => [
                'role' => $roleFilter,
                'search' => $search,
                'archived' => $showArchived,
            ],
            'counts' => $counts,
            'availablePermissions' => array_values(User::PERMISSIONS_LIST),
            'defaultPermissions' => User::DEFAULT_STAFF_PERMISSIONS,
            'departmentPresets' => $departmentPresets,
        ]);
    }

    /**
     * Store a new user (Admin only).
     */
    public function store(Request $request): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can create users.');
        }

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:'.User::class,
            'password' => ['required', 'string', Rules\Password::min(8)],
            'role' => 'nullable|in:admin,staff',
            'department' => 'nullable|string|max:255',
            'phone' => 'required|string|max:50',
            'permissions' => 'nullable|array',
            'permissions.*' => 'string',
        ], [
            'phone.required' => 'The phone number is compulsory.',
        ]);

        $role = $request->input('role', 'staff');
        $permissions = $role === 'admin'
            ? array_keys(User::PERMISSIONS_LIST)
            : ($request->input('permissions') ?? User::DEFAULT_STAFF_PERMISSIONS);

        User::create([
            'name' => trim($request->name),
            'email' => trim(strtolower($request->email)),
            'password' => Hash::make($request->password),
            'role' => $role,
            'department' => $request->department ? trim($request->department) : null,
            'permissions' => $permissions,
            'phone' => $request->phone ? trim($request->phone) : null,
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        $roleLabel = $role === 'admin' ? 'Administrator' : 'Staff Specialist';

        return redirect()->back()->with('success', "{$roleLabel} '{$request->name}' added successfully!");
    }

    /**
     * Display a specific staff member detail and management page (Admin only).
     */
    public function show(Request $request, User $user): Response
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can manage staff details.');
        }

        $user->loadCount([
            'assignedJobs as total_jobs',
            'assignedJobs as active_jobs' => function ($query): void {
                $query->whereIn('status', ['pending', 'in_progress']);
            },
            'assignedJobs as completed_jobs' => function ($query): void {
                $query->where('status', 'completed');
            },
        ]);

        $assignedJobs = $user->assignedJobs()
            ->with(['currentStage'])
            ->latest()
            ->take(20)
            ->get();

        $departmentPresets = Cache::get('hs_company_departments', SettingsController::DEFAULT_DEPARTMENTS);

        return Inertia::render('Staff/Show', [
            'staffMember' => $user,
            'assignedJobs' => $assignedJobs,
            'availablePermissions' => array_values(User::PERMISSIONS_LIST),
            'defaultPermissions' => User::DEFAULT_STAFF_PERMISSIONS,
            'departmentPresets' => $departmentPresets,
        ]);
    }

    /**
     * Update user details and role permissions (Admin only).
     */
    public function update(Request $request, User $user): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can modify users.');
        }

        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|lowercase|email|max:255|unique:users,email,'.$user->id,
            'role' => 'required|in:admin,staff',
            'department' => 'nullable|string|max:255',
            'phone' => 'required|string|max:50',
            'password' => ['nullable', 'string', Rules\Password::min(8)],
            'permissions' => 'nullable|array',
            'permissions.*' => 'string',
            'is_active' => 'nullable|boolean',
            'avatar' => 'nullable|image|mimes:jpeg,png,jpg,webp,gif|max:5120',
            'remove_avatar' => 'nullable|boolean',
        ], [
            'phone.required' => 'The phone number is compulsory.',
        ]);

        $data = [
            'name' => trim($request->name),
            'email' => trim(strtolower($request->email)),
            'role' => $request->role,
            'department' => $request->department ? trim($request->department) : null,
            'phone' => trim($request->phone),
        ];

        if ($request->hasFile('avatar')) {
            if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
                MediaStorageService::deletePublicFile(str_replace('/storage/', '', $user->avatar));
            }
            $path = MediaStorageService::storePublicFile($request->file('avatar'), 'avatars');
            $data['avatar'] = '/storage/'.ltrim($path, '/');
        } elseif ($request->boolean('remove_avatar')) {
            if ($user->avatar && str_starts_with($user->avatar, '/storage/')) {
                MediaStorageService::deletePublicFile(str_replace('/storage/', '', $user->avatar));
            }
            $data['avatar'] = null;
        }

        if ($request->has('permissions')) {
            $data['permissions'] = $request->input('permissions');
        } elseif ($request->role === 'admin') {
            $data['permissions'] = array_keys(User::PERMISSIONS_LIST);
        }

        // Do not allow self-deactivation or self-demotion if you're the only admin
        if ($request->has('is_active') && $request->user()->id !== $user->id) {
            $data['is_active'] = (bool) $request->is_active;
        }

        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->password);
        }

        $user->update($data);

        return redirect()->back()->with('success', "User '{$user->name}' updated successfully.");
    }

    /**
     * Toggle user active status.
     */
    public function toggleStatus(Request $request, User $user): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can change account status.');
        }

        if ($request->user()->id === $user->id) {
            return redirect()->back()->with('error', 'You cannot deactivate your own active account.');
        }

        $user->update(['is_active' => ! $user->is_active]);

        $statusStr = $user->is_active ? 'activated' : 'deactivated';

        return redirect()->back()->with('success', "Account for {$user->name} was {$statusStr}.");
    }

    /**
     * Archive a user account (Admin only - Zero Data Loss).
     */
    public function destroy(Request $request, User $user): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can archive staff accounts.');
        }

        if ($request->user()->id === $user->id) {
            return redirect()->back()->with('error', 'You cannot archive your own active administrator account.');
        }

        $name = $user->name;
        $user->delete();

        return redirect()->route('staff.index')->with('success', "Team member '{$name}' has been archived. All history and job records are safely preserved.");
    }

    /**
     * Restore an archived user account (Admin only).
     */
    public function restore(Request $request, User $user): RedirectResponse
    {
        if (! $request->user()->isAdmin()) {
            abort(403, 'Only administrators can unarchive staff accounts.');
        }

        $user->restore();

        return redirect()->back()->with('success', "Team member '{$user->name}' was unarchived and fully restored with all details and history.");
    }
}
