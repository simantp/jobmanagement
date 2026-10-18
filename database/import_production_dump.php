<?php

require __DIR__.'/vendor/autoload.php';
$app = require_once __DIR__.'/bootstrap/app.php';
$kernel = $app->make(Kernel::class);
$kernel->bootstrap();

use App\Models\AppNotification;
use App\Models\ChatChannel;
use App\Models\Client;
use App\Models\JobNote;
use App\Models\JobStageHistory;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

echo "=== STARTING PRODUCTION DATA IMPORT FROM hscreati_jobs.sql ===\n\n";

DB::beginTransaction();

try {
    // -------------------------------------------------------------
    // 1. IMPORT / SYNC USERS
    // -------------------------------------------------------------
    echo "1. Syncing Users...\n";
    $usersData = [
        [
            'name' => 'Shikhar Poddyal',
            'email' => 'shikhar@hscreations.com.au',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'phone' => '0449987411',
            'department' => 'Busincess Manager',
            'permissions' => json_decode('["jobs.view_all","jobs.create","jobs.edit","leads.manage","workflow.change_stage","photos.upload","materials.manage","notes.create","jobs.archive","quotes.manage","quotes.approve"]', true),
            'is_active' => true,
        ],
        [
            'name' => 'System Administrator',
            'email' => 'simantpaudyal@gmail.com',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'phone' => '+61 400 000 001',
            'department' => 'System Administration',
            'avatar' => '/storage/avatars/hhOjSYFkSvcyuEp79L4z1T92mSLf2KoGR4s6FzQP.jpg',
            'permissions' => json_decode('["jobs.view_all","jobs.create","jobs.edit","jobs.archive","leads.manage","workflow.change_stage","quotes.manage","quotes.approve","photos.upload","materials.manage","notes.create"]', true),
            'is_active' => true,
        ],
        [
            'name' => 'Santosh Bhandari',
            'email' => 'santosh@hscreations.com.au',
            'password' => Hash::make('password'),
            'role' => 'admin',
            'phone' => '0432352798',
            'department' => 'Busincess Manager',
            'permissions' => json_decode('["jobs.view_all","jobs.create","jobs.edit","jobs.archive","leads.manage","workflow.change_stage","quotes.manage","quotes.approve","photos.upload","materials.manage","notes.create"]', true),
            'is_active' => true,
        ],
        [
            'name' => 'Rabin Poudel',
            'email' => 'rabin@hscreations.com.au',
            'password' => Hash::make('password'),
            'role' => 'staff',
            'phone' => '0415 437 178',
            'department' => 'Signage Specialist',
            'permissions' => json_decode('["jobs.view_all","jobs.create","leads.manage","workflow.change_stage","photos.upload","materials.manage","notes.create","jobs.edit"]', true),
            'is_active' => true,
        ],
        [
            'name' => 'Ujwal Ghimire',
            'email' => 'ujwal@hscreations.com.au',
            'password' => Hash::make('password'),
            'role' => 'staff',
            'phone' => '0416 521 957',
            'department' => 'Designer / Client Support',
            'permissions' => json_decode('["jobs.view_all","jobs.create","jobs.edit","leads.manage","workflow.change_stage","photos.upload","materials.manage","notes.create"]', true),
            'is_active' => true,
        ],
    ];

    $userMap = [];
    foreach ($usersData as $ud) {
        $user = User::updateOrCreate(
            ['email' => $ud['email']],
            $ud
        );
        $userMap[$ud['email']] = $user;
        echo "   -> Synced user: {$user->name} ({$user->email}, ID: {$user->id})\n";
    }

    // Also link system admin email admin@hscreations.com.au if existing
    $localAdmin = User::where('email', 'admin@hscreations.com.au')->first();
    if ($localAdmin) {
        $localAdmin->avatar = '/storage/avatars/hhOjSYFkSvcyuEp79L4z1T92mSLf2KoGR4s6FzQP.jpg';
        $localAdmin->phone = '+61 400 000 001';
        $localAdmin->department = 'System Administration';
        $localAdmin->save();
        echo "   -> Updated local admin@hscreations.com.au avatar and details (ID: {$localAdmin->id})\n";
    }

    $primaryAdmin = $userMap['simantpaudyal@gmail.com'] ?? $localAdmin ?? User::first();
    $shikharUser = $userMap['shikhar@hscreations.com.au'];

    // -------------------------------------------------------------
    // 2. IMPORT / SYNC CLIENTS
    // -------------------------------------------------------------
    echo "\n2. Syncing Clients...\n";
    $clientsData = [
        [
            'name' => 'Dynamic Access',
            'company_name' => 'Dynamic Access',
            'contact_person' => 'Darcy',
            'email' => 'da@hscreations.com.cu',
            'phone' => '0415664101',
            'address' => 'marrickville nsw',
            'is_active' => true,
        ],
        [
            'name' => 'Ashlar Project',
            'company_name' => 'Ashlar Project',
            'contact_person' => 'Erol Djemal',
            'email' => 'admin@hscreations.com.au',
            'phone' => '0414745443',
            'address' => '414 illawara road Marrickville NSW 2204',
            'is_active' => true,
        ],
    ];

    $clientMap = [];
    foreach ($clientsData as $cd) {
        $client = Client::updateOrCreate(
            ['name' => $cd['name']],
            $cd
        );
        $clientMap[$cd['name']] = $client;
        echo "   -> Synced client: {$client->name} (ID: {$client->id})\n";
    }

    // -------------------------------------------------------------
    // 3. IMPORT / SYNC JOB TICKETS
    // -------------------------------------------------------------
    echo "\n3. Syncing Job Tickets...\n";
    $jobsData = [
        [
            'job_number' => 'JOB-01001',
            'title' => 'Custom Signage - Dynamic Access',
            'description' => 'Customer have supplied the sizes and specified the items required',
            'client_name' => 'Dynamic Access',
            'client_email' => 'da@hscreations.com.cu',
            'client_phone' => '0415664101',
            'location' => 'marrickville nsw',
            'priority' => 'high',
            'status' => 'in_progress',
            'assigned_to' => null,
            'created_by' => $primaryAdmin->id,
            'contact_person' => 'Darcy',
            'service_type' => 'Custom Signage',
            'current_stage_id' => 2, // Measurement Required
            'tracking_token' => '1q4eBIn9vDBuQ3Xx14TdyTDA3Mu674Bp0OB9rPLS',
            'client_id' => $clientMap['Dynamic Access']->id,
            'created_at' => '2026-10-10 21:13:08',
            'updated_at' => '2026-10-13 04:43:41',
        ],
        [
            'job_number' => 'JOB-01013',
            'title' => 'Window Frosting & Vinyl Graphics - Ashlar Project',
            'description' => null,
            'client_name' => 'Ashlar Project',
            'client_email' => 'admin@hscreations.com.au',
            'client_phone' => '0414745443',
            'location' => '414 illawara road Marrickville NSW 2204',
            'priority' => 'medium',
            'status' => 'pending',
            'assigned_to' => $shikharUser->id,
            'created_by' => $primaryAdmin->id,
            'contact_person' => 'Erol Djemal',
            'service_type' => 'Window Frosting & Vinyl Graphics',
            'current_stage_id' => 2, // Measurement Required
            'tracking_token' => 'NYkiSZe12EzGiebeYiq2nP3UGLVTp0XSkbwifA51',
            'client_id' => $clientMap['Ashlar Project']->id,
            'created_at' => '2026-10-14 15:49:47',
            'updated_at' => '2026-10-16 19:53:16',
        ],
    ];

    $jobMap = [];
    foreach ($jobsData as $jd) {
        $job = JobTicket::updateOrCreate(
            ['job_number' => $jd['job_number']],
            $jd
        );
        $jobMap[$jd['job_number']] = $job;
        echo "   -> Synced job: {$job->job_number} - {$job->title} (ID: {$job->id}, Stage: {$job->current_stage_id})\n";
    }

    // -------------------------------------------------------------
    // 4. IMPORT / SYNC JOB NOTES
    // -------------------------------------------------------------
    echo "\n4. Syncing Job Notes...\n";
    $notesData = [
        // Notes for JOB-01001
        [
            'job_number' => 'JOB-01001',
            'user_id' => $primaryAdmin->id,
            'content' => 'Lead captured on site by System Administrator.',
            'type' => 'note',
            'created_at' => '2026-10-10 21:13:08',
            'updated_at' => '2026-10-10 21:13:08',
        ],
        [
            'job_number' => 'JOB-01001',
            'user_id' => $primaryAdmin->id,
            'content' => "Lead converted to confirmed job order by System Administrator. Status set to 'in_progress'.\nConfirmation notes: order required stock of 25mm pvc White",
            'type' => 'status_change',
            'created_at' => '2026-10-10 21:13:55',
            'updated_at' => '2026-10-10 21:13:55',
        ],
        [
            'job_number' => 'JOB-01001',
            'user_id' => $primaryAdmin->id,
            'content' => "Workflow stage changed from 'Active Jobs' to 'Measurement Required'.\nAuthenticated & confirmed by System Administrator.",
            'type' => 'status_change',
            'created_at' => '2026-10-13 04:43:41',
            'updated_at' => '2026-10-13 04:43:41',
        ],
        // Notes for JOB-01013
        [
            'job_number' => 'JOB-01013',
            'user_id' => $primaryAdmin->id,
            'content' => 'Lead captured on site by System Administrator.',
            'type' => 'note',
            'created_at' => '2026-10-14 15:49:47',
            'updated_at' => '2026-10-14 15:49:47',
        ],
        [
            'job_number' => 'JOB-01013',
            'user_id' => $primaryAdmin->id,
            'content' => "Lead converted to confirmed job order by System Administrator. Status set to 'pending'.",
            'type' => 'status_change',
            'created_at' => '2026-10-14 15:50:01',
            'updated_at' => '2026-10-14 15:50:01',
        ],
        [
            'job_number' => 'JOB-01013',
            'user_id' => $primaryAdmin->id,
            'content' => "Workflow stage changed from 'Active Jobs' to 'Measurement Required'.\nAuthenticated & confirmed by System Administrator.",
            'type' => 'status_change',
            'created_at' => '2026-10-16 19:53:16',
            'updated_at' => '2026-10-16 19:53:16',
        ],
    ];

    foreach ($notesData as $nd) {
        $job = $jobMap[$nd['job_number']] ?? null;
        if (! $job) {
            continue;
        }

        $note = JobNote::firstOrCreate(
            [
                'job_ticket_id' => $job->id,
                'content' => $nd['content'],
            ],
            [
                'user_id' => $nd['user_id'],
                'type' => $nd['type'],
                'created_at' => $nd['created_at'],
                'updated_at' => $nd['updated_at'],
            ]
        );
        echo "   -> Synced note on {$nd['job_number']} (Type: {$note->type})\n";
    }

    // -------------------------------------------------------------
    // 5. IMPORT / SYNC JOB STAGE HISTORIES
    // -------------------------------------------------------------
    echo "\n5. Syncing Job Stage Histories...\n";
    $historiesData = [
        // Histories for JOB-01001
        [
            'job_number' => 'JOB-01001',
            'workflow_stage_id' => 1,
            'stage_name' => 'Active Jobs',
            'user_id' => $primaryAdmin->id,
            'entered_at' => '2026-10-10 21:13:08',
            'exited_at' => '2026-10-13 04:43:41',
            'duration_seconds' => 199834,
            'duration_hours' => 55.51,
            'notes' => 'Initial stage upon ticket creation.',
            'created_at' => '2026-10-10 21:13:08',
            'updated_at' => '2026-10-13 04:43:41',
        ],
        [
            'job_number' => 'JOB-01001',
            'workflow_stage_id' => 2,
            'stage_name' => 'Measurement Required',
            'user_id' => $primaryAdmin->id,
            'entered_at' => '2026-10-13 04:43:41',
            'exited_at' => null,
            'duration_seconds' => null,
            'duration_hours' => null,
            'notes' => null,
            'created_at' => '2026-10-13 04:43:41',
            'updated_at' => '2026-10-13 04:43:41',
        ],
        // Histories for JOB-01013
        [
            'job_number' => 'JOB-01013',
            'workflow_stage_id' => 1,
            'stage_name' => 'Active Jobs',
            'user_id' => $primaryAdmin->id,
            'entered_at' => '2026-10-14 15:49:47',
            'exited_at' => '2026-10-16 19:53:16',
            'duration_seconds' => 187409,
            'duration_hours' => 52.06,
            'notes' => 'Initial stage upon ticket creation.',
            'created_at' => '2026-10-14 15:49:47',
            'updated_at' => '2026-10-16 19:53:16',
        ],
        [
            'job_number' => 'JOB-01013',
            'workflow_stage_id' => 2,
            'stage_name' => 'Measurement Required',
            'user_id' => $primaryAdmin->id,
            'entered_at' => '2026-10-16 19:53:16',
            'exited_at' => null,
            'duration_seconds' => null,
            'duration_hours' => null,
            'notes' => null,
            'created_at' => '2026-10-16 19:53:16',
            'updated_at' => '2026-10-16 19:53:16',
        ],
    ];

    foreach ($historiesData as $hd) {
        $job = $jobMap[$hd['job_number']] ?? null;
        if (! $job) {
            continue;
        }

        $hist = JobStageHistory::firstOrCreate(
            [
                'job_ticket_id' => $job->id,
                'workflow_stage_id' => $hd['workflow_stage_id'],
                'entered_at' => $hd['entered_at'],
            ],
            [
                'stage_name' => $hd['stage_name'],
                'user_id' => $hd['user_id'],
                'exited_at' => $hd['exited_at'],
                'duration_seconds' => $hd['duration_seconds'],
                'duration_hours' => $hd['duration_hours'],
                'notes' => $hd['notes'],
                'created_at' => $hd['created_at'],
                'updated_at' => $hd['updated_at'],
            ]
        );
        echo "   -> Synced stage history on {$hd['job_number']} for stage {$hd['stage_name']}\n";
    }

    // -------------------------------------------------------------
    // 6. SYNC CHAT CHANNELS & MEMBERS
    // -------------------------------------------------------------
    echo "\n6. Syncing Chat Channel #1 to HSCreations...\n";
    $channel = ChatChannel::find(1);
    if ($channel) {
        $channel->name = 'HSCreations';
        $channel->description = 'Company-wide updates, discussions, and notices for all team members.';
        $channel->save();
        echo "   -> Updated Channel #1 to 'HSCreations'\n";

        // Ensure all production users are members of Channel 1
        foreach ($userMap as $u) {
            $channel->members()->syncWithoutDetaching([$u->id]);
        }
        echo "   -> Ensured all staff and admins are members of HSCreations chat\n";
    }

    // -------------------------------------------------------------
    // 7. SYNC NOTIFICATIONS FOR JOB-01013
    // -------------------------------------------------------------
    echo "\n7. Syncing App Notifications...\n";
    $job13 = $jobMap['JOB-01013'] ?? null;
    if ($job13) {
        $notifications = [
            [
                'user_id' => $shikharUser->id,
                'job_ticket_id' => $job13->id,
                'actor_id' => $primaryAdmin->id,
                'type' => 'job_assigned',
                'title' => 'Assigned to Lead #JOB-01013',
                'message' => 'System Administrator assigned you to Lead #JOB-01013 (Ashlar Project).',
                'action_url' => "/jobs/{$job13->id}",
                'data' => ['job_number' => 'JOB-01013', 'client_name' => 'Ashlar Project'],
                'read_at' => '2026-10-14 18:14:24',
                'created_at' => '2026-10-14 15:49:47',
            ],
            [
                'user_id' => $shikharUser->id,
                'job_ticket_id' => $job13->id,
                'actor_id' => $primaryAdmin->id,
                'type' => 'lead_converted',
                'title' => 'Lead Converted to Job #JOB-01013',
                'message' => 'System Administrator converted lead for Ashlar Project into an active work order.',
                'action_url' => "/jobs/{$job13->id}",
                'data' => ['job_number' => 'JOB-01013', 'client_name' => 'Ashlar Project'],
                'read_at' => '2026-10-14 18:14:24',
                'created_at' => '2026-10-14 15:50:01',
            ],
            [
                'user_id' => $shikharUser->id,
                'job_ticket_id' => $job13->id,
                'actor_id' => $primaryAdmin->id,
                'type' => 'stage_changed',
                'title' => 'Workflow Stage Updated: Measurement Required',
                'message' => 'System Administrator transitioned Job #JOB-01013 (Ashlar Project) to Measurement Required.',
                'action_url' => "/jobs/{$job13->id}",
                'data' => ['old_stage' => 'Active Jobs', 'new_stage' => 'Measurement Required', 'job_number' => 'JOB-01013'],
                'read_at' => null,
                'created_at' => '2026-10-16 19:53:16',
            ],
        ];

        foreach ($notifications as $notif) {
            AppNotification::firstOrCreate(
                [
                    'user_id' => $notif['user_id'],
                    'job_ticket_id' => $notif['job_ticket_id'],
                    'type' => $notif['type'],
                ],
                $notif
            );
        }
        echo "   -> Synced notifications for Job #JOB-01013\n";
    }

    DB::commit();
    echo "\n=== PRODUCTION DATA IMPORT SUCCESSFULLY COMPLETED ===\n";

} catch (Throwable $e) {
    DB::rollBack();
    echo "\nERROR: ".$e->getMessage()."\n";
    echo $e->getTraceAsString()."\n";
    exit(1);
}
