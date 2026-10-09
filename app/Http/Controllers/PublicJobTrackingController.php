<?php

namespace App\Http\Controllers;

use App\Models\JobTicket;
use App\Models\WorkflowStage;
use Inertia\Inertia;
use Inertia\Response;

class PublicJobTrackingController extends Controller
{
    /**
     * Display live public job tracking dashboard for the client (no login required).
     */
    public function show(string $token): Response
    {
        $job = JobTicket::where('tracking_token', $token)
            ->with([
                'currentStage',
                'assignedUser:id,name,department',
                'team:id,name,color',
                'attachments' => function ($q): void {
                    $q->where('file_type', 'photo')->latest()->limit(16);
                },
            ])
            ->firstOrFail();

        $workflowStages = WorkflowStage::query()
            ->where('is_active', true)
            ->orderBy('sort_order', 'asc')
            ->get(['id', 'name', 'color', 'sort_order', 'description']);

        $isCompleted = in_array($job->status, ['completed', 'cancelled'], true);

        return Inertia::render('Jobs/PublicTracking', [
            'job' => $job,
            'workflowStages' => $workflowStages,
            'isCompleted' => $isCompleted,
        ]);
    }
}
