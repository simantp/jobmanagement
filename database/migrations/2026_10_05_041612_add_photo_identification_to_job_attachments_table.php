<?php

use App\Models\JobTicket;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('job_attachments', function (Blueprint $table) {
            $table->unsignedInteger('photo_index')->nullable()->after('job_note_id');
            $table->string('photo_number')->nullable()->index()->after('photo_index');
        });

        // Backfill existing attachments
        $jobs = JobTicket::withTrashed()->with(['attachments' => function ($query) {
            $query->orderBy('created_at')->orderBy('id');
        }])->get();

        foreach ($jobs as $job) {
            $rawNumber = preg_replace('/^JOB-/i', '', $job->job_number);
            $cleanJobNumber = ctype_digit($rawNumber) ? (string) (int) $rawNumber : $rawNumber;
            $index = 1;
            foreach ($job->attachments as $attachment) {
                $attachment->update([
                    'photo_index' => $index,
                    'photo_number' => $cleanJobNumber.'.'.$index,
                ]);
                $index++;
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('job_attachments', function (Blueprint $table) {
            $table->dropIndex(['photo_number']);
            $table->dropColumn(['photo_number', 'photo_index']);
        });
    }
};
