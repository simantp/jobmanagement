<?php

namespace App\Http\Controllers;

use App\Models\JobTicket;
use App\Models\User;
use App\Models\WorkflowStage;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $completedStage = WorkflowStage::where('slug', 'job-completed')->orWhere('name', 'Job Completed')->first();
        $completedStageId = $completedStage?->id;

        $staffMembers = User::where('role', 'staff')
            ->where('is_active', true)
            ->select('id', 'name', 'email', 'department')
            ->get();

        if ($user->isAdmin()) {
            $stageClause = $completedStageId ? "AND (current_stage_id != {$completedStageId} OR current_stage_id IS NULL)" : '';
            $compClause = $completedStageId ? "OR current_stage_id = {$completedStageId}" : '';

            $jobCounts = JobTicket::query()
                ->selectRaw("
                    COUNT(*) as total,
                    SUM(CASE WHEN status NOT IN ('lead', 'completed', 'cancelled') {$stageClause} THEN 1 ELSE 0 END) as active,
                    SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) as leads,
                    SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                    SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
                    SUM(CASE WHEN (status = 'completed' {$compClause}) AND status != 'lead' THEN 1 ELSE 0 END) as completed,
                    SUM(CASE WHEN status = 'on_hold' THEN 1 ELSE 0 END) as on_hold,
                    SUM(CASE WHEN priority = 'urgent' AND status != 'completed' {$stageClause} THEN 1 ELSE 0 END) as urgent
                ")
                ->first();

            $recentJobs = JobTicket::with(['assignedUser:id,name,email,department'])
                ->latest()
                ->take(6)
                ->get();

            $staffWorkload = User::where('role', 'staff')
                ->where('is_active', true)
                ->withCount([
                    'assignedJobs as total_assigned',
                    'assignedJobs as active_assigned' => function ($query): void {
                        $query->whereIn('status', ['lead', 'pending', 'in_progress']);
                    },
                    'assignedJobs as completed_assigned' => function ($query): void {
                        $query->where('status', 'completed');
                    },
                ])
                ->get();

            $workflowStages = WorkflowStage::query()
                ->withCount([
                    'jobs' => function ($query) use ($completedStageId): void {
                        $query->where('status', '!=', 'lead')
                            ->where('status', '!=', 'cancelled')
                            ->where(function ($q) use ($completedStageId): void {
                                $q->where('status', '!=', 'completed');
                                if ($completedStageId) {
                                    $q->orWhere('current_stage_id', $completedStageId);
                                }
                            });
                    },
                ])
                ->where(function ($query): void {
                    $query->where('is_active', true)
                        ->orWhereHas('jobs', function ($q): void {
                            $q->where('status', '!=', 'lead')
                                ->where('status', '!=', 'cancelled');
                        });
                })
                ->orderBy('sort_order', 'asc')
                ->get();

            $stats = [
                'total' => (int) ($jobCounts->total ?? 0),
                'active' => (int) ($jobCounts->active ?? 0),
                'leads' => (int) ($jobCounts->leads ?? 0),
                'pending' => (int) ($jobCounts->pending ?? 0),
                'in_progress' => (int) ($jobCounts->in_progress ?? 0),
                'completed' => (int) ($jobCounts->completed ?? 0),
                'on_hold' => (int) ($jobCounts->on_hold ?? 0),
                'urgent' => (int) ($jobCounts->urgent ?? 0),
            ];

            return Inertia::render('Dashboard/AdminDashboard', [
                'stats' => $stats,
                'recentJobs' => $recentJobs,
                'staffWorkload' => $staffWorkload,
                'staffMembers' => $staffMembers,
                'workflowStages' => $workflowStages,
            ]);
        }

        // Staff Dashboard
        $stageClause = $completedStageId ? "AND (current_stage_id != {$completedStageId} OR current_stage_id IS NULL)" : '';
        $compClause = $completedStageId ? "OR current_stage_id = {$completedStageId}" : '';

        $myJobCounts = JobTicket::where('assigned_to', $user->id)
            ->selectRaw("
                COUNT(*) as total,
                SUM(CASE WHEN status NOT IN ('lead', 'completed', 'cancelled') {$stageClause} THEN 1 ELSE 0 END) as active,
                SUM(CASE WHEN status = 'lead' THEN 1 ELSE 0 END) as leads,
                SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending,
                SUM(CASE WHEN status = 'in_progress' THEN 1 ELSE 0 END) as in_progress,
                SUM(CASE WHEN (status = 'completed' {$compClause}) AND status != 'lead' THEN 1 ELSE 0 END) as completed,
                SUM(CASE WHEN priority = 'urgent' AND status != 'completed' {$stageClause} THEN 1 ELSE 0 END) as urgent
            ")
            ->first();

        $myRecentJobs = JobTicket::where('assigned_to', $user->id)
            ->with(['assignedUser:id,name,email,department', 'currentStage'])
            ->latest('updated_at')
            ->take(8)
            ->get();

        // Jobs available for this staff member to claim for design
        $userTeamIds = $user->teams()->pluck('teams.id')->all();
        $claimableDesignJobs = JobTicket::query()
            ->whereNull('design_claimed_by')
            ->whereNotNull('design_assigned_at')
            ->where(function ($q) use ($user, $userTeamIds): void {
                $q->whereJsonContains('design_staff_ids', $user->id)
                    ->orWhere(function ($teamQ) use ($userTeamIds): void {
                        if (! empty($userTeamIds)) {
                            $teamQ->whereIn('design_team_id', $userTeamIds);
                        } else {
                            $teamQ->whereRaw('0 = 1');
                        }
                    });
            })
            ->with([
                'currentStage',
                'designTeam:id,name,color',
                'designAssignedBy:id,name',
            ])
            ->latest('design_assigned_at')
            ->get();

        $stats = [
            'total' => (int) ($myJobCounts->total ?? 0),
            'active' => (int) ($myJobCounts->active ?? 0),
            'leads' => (int) ($myJobCounts->leads ?? 0),
            'pending' => (int) ($myJobCounts->pending ?? 0),
            'in_progress' => (int) ($myJobCounts->in_progress ?? 0),
            'completed' => (int) ($myJobCounts->completed ?? 0),
            'urgent' => (int) ($myJobCounts->urgent ?? 0),
            'claimable_design' => $claimableDesignJobs->count(),
        ];

        return Inertia::render('Dashboard/StaffDashboard', [
            'stats' => $stats,
            'myRecentJobs' => $myRecentJobs,
            'claimableDesignJobs' => $claimableDesignJobs,
            'staffMembers' => $staffMembers,
        ]);
    }
}
