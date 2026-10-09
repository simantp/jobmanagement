<?php

use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\WorkflowStage;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('job_stage_histories', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('job_ticket_id')->constrained('job_tickets')->cascadeOnDelete();
            $table->foreignId('workflow_stage_id')->nullable()->constrained('workflow_stages')->nullOnDelete();
            $table->string('stage_name');
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('entered_at');
            $table->timestamp('exited_at')->nullable();
            $table->unsignedInteger('duration_seconds')->nullable();
            $table->decimal('duration_hours', 8, 2)->nullable();
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->index(['job_ticket_id', 'entered_at']);
        });

        // Backfill stage histories for existing jobs
        $this->backfillExistingJobs();
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('job_stage_histories');
    }

    /**
     * Populate historical stage logs for existing jobs from tickets and stage audit notes.
     */
    protected function backfillExistingJobs(): void
    {
        $allStages = WorkflowStage::all()->keyBy('name');

        $jobs = JobTicket::withTrashed()->get();

        foreach ($jobs as $job) {
            $notes = JobNote::where('job_ticket_id', $job->id)
                ->where('type', 'status_change')
                ->where(function ($q): void {
                    $q->where('content', 'like', '%Workflow stage changed from%')
                        ->orWhere('content', 'like', '%Workflow stage moved from%');
                })
                ->orderBy('created_at', 'asc')
                ->get();

            $currentTime = $job->created_at ?: now();
            $currentStageId = null;
            $currentStageName = 'Lead';

            if ($notes->isEmpty()) {
                // Single current stage from job creation until now
                $stage = $job->currentStage ?: WorkflowStage::orderBy('sort_order')->first();
                $stageName = $stage ? $stage->name : 'Lead';
                $stageId = $stage ? $stage->id : null;

                DB::table('job_stage_histories')->insert([
                    'job_ticket_id' => $job->id,
                    'workflow_stage_id' => $stageId,
                    'stage_name' => $stageName,
                    'user_id' => $job->created_by,
                    'entered_at' => $currentTime,
                    'exited_at' => null,
                    'duration_seconds' => null,
                    'duration_hours' => null,
                    'notes' => 'Initial stage upon ticket creation.',
                    'created_at' => $currentTime,
                    'updated_at' => $currentTime,
                ]);

                continue;
            }

            // Process stage transition notes
            foreach ($notes as $note) {
                // Regex matches: "Workflow stage changed from 'Old Stage' to 'New Stage'"
                if (preg_match("/Workflow stage (?:changed|moved) from '(.*?)' to '(.*?)'/i", $note->content, $matches)) {
                    $oldStageName = trim($matches[1]);
                    $newStageName = trim($matches[2]);
                    $transitionTime = $note->created_at;

                    // Close previous stage if we have one
                    $diffSec = Carbon::parse($currentTime)->diffInSeconds(Carbon::parse($transitionTime));
                    $diffHours = round($diffSec / 3600, 2);

                    $oldStageModel = $allStages->get($oldStageName);

                    DB::table('job_stage_histories')->insert([
                        'job_ticket_id' => $job->id,
                        'workflow_stage_id' => $oldStageModel?->id,
                        'stage_name' => $oldStageName,
                        'user_id' => $note->user_id ?: $job->created_by,
                        'entered_at' => $currentTime,
                        'exited_at' => $transitionTime,
                        'duration_seconds' => $diffSec,
                        'duration_hours' => $diffHours,
                        'notes' => $note->content,
                        'created_at' => $currentTime,
                        'updated_at' => $transitionTime,
                    ]);

                    $currentTime = $transitionTime;
                    $currentStageName = $newStageName;
                    $currentStageId = $allStages->get($newStageName)?->id;
                }
            }

            // The latest stage is currently active
            DB::table('job_stage_histories')->insert([
                'job_ticket_id' => $job->id,
                'workflow_stage_id' => $currentStageId ?: $job->current_stage_id,
                'stage_name' => $currentStageName,
                'user_id' => $notes->last()->user_id ?: $job->assigned_to,
                'entered_at' => $currentTime,
                'exited_at' => null,
                'duration_seconds' => null,
                'duration_hours' => null,
                'notes' => 'Current active workflow stage.',
                'created_at' => $currentTime,
                'updated_at' => $currentTime,
            ]);
        }
    }
};
