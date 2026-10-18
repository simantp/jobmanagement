<?php

namespace App\Http\Controllers;

use App\Models\JobTicket;
use App\Models\Team;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class TeamController extends Controller
{
    /**
     * Display listing of Teams & Crews.
     */
    public function index(Request $request): Response
    {
        $typeFilter = $request->input('type', 'all');
        $search = $request->input('search');
        $showArchived = filter_var($request->input('archived', false), FILTER_VALIDATE_BOOLEAN);

        $query = Team::query()
            ->with(['leader', 'members', 'jobTicket'])
            ->withCount([
                'members',
                'assignedJobs as active_jobs' => function ($query): void {
                    $query->whereIn('status', ['pending', 'in_progress']);
                },
                'assignedJobs as total_jobs',
            ]);

        if ($showArchived) {
            $query->onlyTrashed();
        } else {
            $query->withoutTrashed();
        }

        if ($typeFilter !== 'all' && in_array($typeFilter, [Team::TYPE_JOB_SPECIFIC, Team::TYPE_TASK_SPECIFIC], true)) {
            $query->where('type', $typeFilter);
        }

        if (! empty($search)) {
            $term = '%'.$search.'%';
            $query->where(function ($q) use ($term): void {
                $q->where('name', 'like', $term)
                    ->orWhere('specialty', 'like', $term)
                    ->orWhere('description', 'like', $term)
                    ->orWhereHas('leader', function ($lq) use ($term): void {
                        $lq->where('name', 'like', $term);
                    })
                    ->orWhereHas('members', function ($mq) use ($term): void {
                        $mq->where('name', 'like', $term);
                    });
            });
        }

        $teams = $query->orderBy('name', 'asc')->paginate(12)->withQueryString();

        $counts = [
            'total' => Team::count(),
            'job_specific' => Team::where('type', Team::TYPE_JOB_SPECIFIC)->count(),
            'task_specific' => Team::where('type', Team::TYPE_TASK_SPECIFIC)->count(),
            'archived' => Team::onlyTrashed()->count(),
        ];

        $availableStaff = User::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'department']);

        $recentJobs = JobTicket::query()
            ->select(['id', 'job_number', 'title', 'client_name', 'status'])
            ->latest()
            ->take(50)
            ->get();

        return Inertia::render('Teams/Index', [
            'teams' => $teams,
            'filters' => [
                'type' => $typeFilter,
                'search' => $search,
                'archived' => $showArchived,
            ],
            'counts' => $counts,
            'teamTypes' => Team::TYPES,
            'defaultSpecialties' => Team::DEFAULT_SPECIALTIES,
            'availableStaff' => $availableStaff,
            'recentJobs' => $recentJobs,
        ]);
    }

    /**
     * Store a new Team.
     */
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|in:'.Team::TYPE_JOB_SPECIFIC.','.Team::TYPE_TASK_SPECIFIC,
            'specialty' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:1000',
            'leader_id' => 'nullable|exists:users,id',
            'job_ticket_id' => 'nullable|exists:job_tickets,id',
            'color' => 'nullable|string|max:30',
            'member_ids' => 'nullable|array',
            'member_ids.*' => 'exists:users,id',
        ]);

        $team = Team::create([
            'name' => $validated['name'],
            'type' => $validated['type'],
            'specialty' => $validated['specialty'] ?? null,
            'description' => $validated['description'] ?? null,
            'leader_id' => $validated['leader_id'] ?? null,
            'job_ticket_id' => ($validated['type'] === Team::TYPE_JOB_SPECIFIC) ? ($validated['job_ticket_id'] ?? null) : null,
            'color' => $validated['color'] ?? '#EA580C',
            'is_active' => true,
        ]);

        $memberIds = $validated['member_ids'] ?? [];
        if (! empty($validated['leader_id']) && ! in_array($validated['leader_id'], $memberIds)) {
            $memberIds[] = $validated['leader_id'];
        }

        if (! empty($memberIds)) {
            $team->members()->sync($memberIds);
        }

        // If created as a job-specific team with a target job ticket, assign it to that ticket directly
        if ($team->type === Team::TYPE_JOB_SPECIFIC && $team->job_ticket_id) {
            JobTicket::where('id', $team->job_ticket_id)->update(['team_id' => $team->id]);
        }

        return redirect()->back()->with('success', "Team '{$team->name}' created successfully.");
    }

    /**
     * Display a specific team and its members.
     */
    public function show(Request $request, Team $team): Response
    {
        $team->load([
            'leader',
            'members',
            'jobTicket',
        ]);

        $team->loadCount([
            'members',
            'assignedJobs as total_jobs',
            'assignedJobs as active_jobs' => function ($query): void {
                $query->whereIn('status', ['pending', 'in_progress']);
            },
            'assignedJobs as completed_jobs' => function ($query): void {
                $query->where('status', 'completed');
            },
        ]);

        $assignedJobs = $team->assignedJobs()
            ->with(['currentStage', 'assignedUser'])
            ->latest()
            ->take(30)
            ->get();

        $availableStaff = User::query()
            ->where('is_active', true)
            ->orderBy('name')
            ->get(['id', 'name', 'email', 'role', 'department']);

        $recentJobs = JobTicket::query()
            ->select(['id', 'job_number', 'title', 'client_name', 'status'])
            ->latest()
            ->take(50)
            ->get();

        return Inertia::render('Teams/Show', [
            'team' => $team,
            'assignedJobs' => $assignedJobs,
            'teamTypes' => Team::TYPES,
            'defaultSpecialties' => Team::DEFAULT_SPECIALTIES,
            'availableStaff' => $availableStaff,
            'recentJobs' => $recentJobs,
        ]);
    }

    /**
     * Update an existing team.
     */
    public function update(Request $request, Team $team): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'type' => 'required|string|in:'.Team::TYPE_JOB_SPECIFIC.','.Team::TYPE_TASK_SPECIFIC,
            'specialty' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:1000',
            'leader_id' => 'nullable|exists:users,id',
            'job_ticket_id' => 'nullable|exists:job_tickets,id',
            'color' => 'nullable|string|max:30',
            'is_active' => 'boolean',
            'member_ids' => 'nullable|array',
            'member_ids.*' => 'exists:users,id',
        ]);

        $team->update([
            'name' => $validated['name'],
            'type' => $validated['type'],
            'specialty' => $validated['specialty'] ?? null,
            'description' => $validated['description'] ?? null,
            'leader_id' => $validated['leader_id'] ?? null,
            'job_ticket_id' => ($validated['type'] === Team::TYPE_JOB_SPECIFIC) ? ($validated['job_ticket_id'] ?? null) : null,
            'color' => $validated['color'] ?? $team->color,
            'is_active' => $request->has('is_active') ? $validated['is_active'] : $team->is_active,
        ]);

        $memberIds = $validated['member_ids'] ?? [];
        if (! empty($validated['leader_id']) && ! in_array($validated['leader_id'], $memberIds)) {
            $memberIds[] = $validated['leader_id'];
        }

        $team->members()->sync($memberIds);

        return redirect()->back()->with('success', "Team '{$team->name}' was updated successfully.");
    }

    /**
     * Archive a team (Zero Data Loss).
     */
    public function destroy(Request $request, Team $team): RedirectResponse
    {
        $name = $team->name;
        $team->delete();

        return redirect()->route('teams.index')->with('success', "Team '{$name}' has been safely archived. All assigned jobs and member histories are preserved.");
    }

    /**
     * Restore an archived team.
     */
    public function restore(Request $request, Team $team): RedirectResponse
    {
        $team->restore();

        return redirect()->back()->with('success', "Team '{$team->name}' was unarchived and fully restored.");
    }

    /**
     * Quick action to assign or remove a team on a job ticket.
     */
    public function assignToJob(Request $request, JobTicket $job): RedirectResponse
    {
        $user = $request->user();
        abort_unless(
            $user->isAdmin() || $user->hasPermission('jobs.edit_schedule'),
            403,
            'You do not have permission to edit assignment, schedule, or teams.'
        );

        $validated = $request->validate([
            'team_id' => 'nullable|exists:teams,id',
        ]);

        $job->update(['team_id' => $validated['team_id'] ?? null]);

        $teamName = $job->team ? $job->team->name : 'None';

        return redirect()->back()->with('success', "Assigned team updated to '{$teamName}' for {$job->job_number}.");
    }
}
