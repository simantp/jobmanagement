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

        $staffMembers = User::where('role', 'staff')
            ->where('is_active', true)
            ->select('id', 'name', 'email', 'department')
            ->get();

        if ($user->isAdmin()) {
            $totalJobs = JobTicket::count();
            $leadCount = JobTicket::where('status', 'lead')->count();
            $pendingJobs = JobTicket::where('status', 'pending')->count();
            $inProgressJobs = JobTicket::where('status', 'in_progress')->count();
            $completedJobs = JobTicket::where('status', 'completed')->count();
            $onHoldJobs = JobTicket::where('status', 'on_hold')->count();
            $urgentJobs = JobTicket::where('priority', 'urgent')->where('status', '!=', 'completed')->count();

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
                ->withCount('jobs')
                ->where(function ($query): void {
                    $query->where('is_active', true)
                        ->orWhereHas('jobs');
                })
                ->orderBy('sort_order', 'asc')
                ->get();

            $stats = [
                'total' => $totalJobs,
                'leads' => $leadCount,
                'pending' => $pendingJobs,
                'in_progress' => $inProgressJobs,
                'completed' => $completedJobs,
                'on_hold' => $onHoldJobs,
                'urgent' => $urgentJobs,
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
        $myTotalJobs = JobTicket::where('assigned_to', $user->id)->count();
        $myLeads = JobTicket::where('assigned_to', $user->id)->where('status', 'lead')->count();
        $myPending = JobTicket::where('assigned_to', $user->id)->where('status', 'pending')->count();
        $myInProgress = JobTicket::where('assigned_to', $user->id)->where('status', 'in_progress')->count();
        $myCompleted = JobTicket::where('assigned_to', $user->id)->where('status', 'completed')->count();
        $myUrgent = JobTicket::where('assigned_to', $user->id)->where('priority', 'urgent')->where('status', '!=', 'completed')->count();

        $myRecentJobs = JobTicket::where('assigned_to', $user->id)
            ->with(['assignedUser:id,name,email,department'])
            ->latest('updated_at')
            ->take(8)
            ->get();

        $stats = [
            'total' => $myTotalJobs,
            'leads' => $myLeads,
            'pending' => $myPending,
            'in_progress' => $myInProgress,
            'completed' => $myCompleted,
            'urgent' => $myUrgent,
        ];

        return Inertia::render('Dashboard/StaffDashboard', [
            'stats' => $stats,
            'myRecentJobs' => $myRecentJobs,
            'staffMembers' => $staffMembers,
        ]);
    }
}
