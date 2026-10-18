<?php

namespace Database\Seeders;

use App\Models\JobNote;
use App\Models\JobTicket;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // 1. Create System Administrator & Operations Admin
        $sysAdmin = User::firstOrCreate(
            ['email' => 'admin@hscreations.com.au'],
            [
                'name' => 'System Administrator',
                'password' => Hash::make('password'),
                'role' => 'admin',
                'phone' => '+61 400 000 001',
                'department' => 'System Administration',
                'is_active' => true,
                'email_verified_at' => now(),
            ]
        );

        $admin = User::firstOrCreate(
            ['email' => 'admin@jobpulse.com'],
            [
                'name' => 'Marcus Vance',
                'password' => Hash::make('password'),
                'role' => 'admin',
                'phone' => '+1 (555) 019-2834',
                'department' => 'Operations Management',
                'is_active' => true,
            ]
        );

        // 2. Create Staff & Admin members
        User::firstOrCreate(
            ['email' => 'shikhar@hscreations.com.au'],
            [
                'name' => 'Shikhar Poddyal',
                'password' => Hash::make('password'),
                'role' => 'admin',
                'phone' => '0449987411',
                'department' => 'Busincess Manager',
                'is_active' => true,
            ]
        );

        User::firstOrCreate(
            ['email' => 'santosh@hscreations.com.au'],
            [
                'name' => 'Santosh Bhandari',
                'password' => Hash::make('password'),
                'role' => 'admin',
                'phone' => '0432352798',
                'department' => 'Busincess Manager',
                'is_active' => true,
            ]
        );

        User::firstOrCreate(
            ['email' => 'rabin@hscreations.com.au'],
            [
                'name' => 'Rabin Poudel',
                'password' => Hash::make('password'),
                'role' => 'staff',
                'phone' => '0415 437 178',
                'department' => 'Signage Specialist',
                'is_active' => true,
            ]
        );

        User::firstOrCreate(
            ['email' => 'ujwal@hscreations.com.au'],
            [
                'name' => 'Ujwal Ghimire',
                'password' => Hash::make('password'),
                'role' => 'staff',
                'phone' => '0416 521 957',
                'department' => 'Designer / Client Support',
                'is_active' => true,
            ]
        );

        User::firstOrCreate(
            ['email' => 'simantpaudyal@gmail.com'],
            [
                'name' => 'System Administrator',
                'password' => Hash::make('password'),
                'role' => 'admin',
                'phone' => '+61 400 000 001',
                'department' => 'System Administration',
                'is_active' => true,
            ]
        );

        $staff1 = User::firstOrCreate(
            ['email' => 'staff@jobpulse.com'],
            [
                'name' => 'Sarah Jenkins',
                'password' => Hash::make('password'),
                'role' => 'staff',
                'phone' => '+1 (555) 014-9921',
                'department' => 'Senior Field Engineer',
                'is_active' => true,
            ]
        );

        $staff2 = User::firstOrCreate(
            ['email' => 'david@jobpulse.com'],
            [
                'name' => 'David Miller',
                'password' => Hash::make('password'),
                'role' => 'staff',
                'phone' => '+1 (555) 018-4729',
                'department' => 'Network Technician',
                'is_active' => true,
            ]
        );

        $staff3 = User::firstOrCreate(
            ['email' => 'elena@jobpulse.com'],
            [
                'name' => 'Elena Rostova',
                'password' => Hash::make('password'),
                'role' => 'staff',
                'phone' => '+1 (555) 012-6381',
                'department' => 'Systems Specialist',
                'is_active' => true,
            ]
        );

        // 3. Seed Realistic Job Tickets
        $jobs = [
            [
                'job_number' => 'JOB-1001',
                'title' => 'Core Infrastructure Cloud Migration',
                'description' => 'Migrate physical servers to isolated VPC instances with automated zero-downtime failover and SSL certificate re-provisioning.',
                'client_name' => 'Apex Financial Group',
                'client_email' => 'ops@apexfinancial.com',
                'client_phone' => '+1 (800) 555-1201',
                'location' => 'Data Center West, Suite 400',
                'priority' => 'high',
                'status' => 'in_progress',
                'assigned_to' => $staff1->id,
                'created_by' => $admin->id,
                'due_date' => now()->addDays(3)->format('Y-m-d'),
                'estimated_hours' => 16.0,
                'actual_hours' => 7.5,
                'notes' => [
                    ['user_id' => $admin->id, 'content' => 'Initial scope approved with Apex CTO. Priority SLA applies.', 'type' => 'note'],
                    ['user_id' => $staff1->id, 'content' => 'Backup snapshots taken. VPC staging gateway established without packet loss.', 'type' => 'time_log'],
                ],
            ],
            [
                'job_number' => 'JOB-1002',
                'title' => 'Emergency Fiber Uplink Restoration',
                'description' => 'Diagnose high latency and packet drop on primary 10Gbps fiber link. Splice verification and SFP+ transceiver replacement required.',
                'client_name' => 'St. Jude Regional Hospital',
                'client_email' => 'it-director@stjude-health.org',
                'client_phone' => '+1 (800) 555-9988',
                'location' => 'Building B, Basement Telecom Room',
                'priority' => 'urgent',
                'status' => 'pending',
                'assigned_to' => $staff2->id,
                'created_by' => $admin->id,
                'due_date' => now()->addDay()->format('Y-m-d'),
                'estimated_hours' => 6.0,
                'actual_hours' => 0.0,
                'notes' => [
                    ['user_id' => $admin->id, 'content' => 'Hospital operations are on backup copper line. Rush dispatch dispatched.', 'type' => 'note'],
                ],
            ],
            [
                'job_number' => 'JOB-1003',
                'title' => 'Annual ISO 27001 Security Audit',
                'description' => 'Comprehensive access review, firewall rule audit, credential rotation verification, and compliance report generation.',
                'client_name' => 'Veritas Capital Partners',
                'client_email' => 'compliance@veritascp.com',
                'client_phone' => '+1 (800) 555-3412',
                'location' => '742 Evergreen Terrace, Floor 18',
                'priority' => 'medium',
                'status' => 'completed',
                'assigned_to' => $staff3->id,
                'created_by' => $admin->id,
                'due_date' => now()->subDays(2)->format('Y-m-d'),
                'estimated_hours' => 12.0,
                'actual_hours' => 11.0,
                'notes' => [
                    ['user_id' => $staff3->id, 'content' => 'Completed audit checklist. All 42 control points passed. Executive summary PDF delivered to client.', 'type' => 'status_change'],
                ],
            ],
            [
                'job_number' => 'JOB-1004',
                'title' => 'Workstation Fleet Rollout & Provisioning',
                'description' => 'Deploy 25 pre-configured development workstations with encrypted NVMe drives, MDM enrollment, and dual-monitor docking stations.',
                'client_name' => 'Hyperion AI Labs',
                'client_email' => 'onboarding@hyperionlabs.ai',
                'client_phone' => '+1 (888) 555-7733',
                'location' => 'Tech Hub 5, Floor 3',
                'priority' => 'medium',
                'status' => 'in_progress',
                'assigned_to' => $staff2->id,
                'created_by' => $admin->id,
                'due_date' => now()->addDays(5)->format('Y-m-d'),
                'estimated_hours' => 20.0,
                'actual_hours' => 8.0,
                'notes' => [
                    ['user_id' => $staff2->id, 'content' => 'First 12 laptops configured and verified on domain network.', 'type' => 'time_log'],
                ],
            ],
            [
                'job_number' => 'JOB-1005',
                'title' => 'High-Availability Database Cluster Tuning',
                'description' => 'Optimize slow query bottlenecks on PostgreSQL 16 read replica, tune connection pooling, and configure automated wal-g backup verification.',
                'client_name' => 'Nexus Retail Commerce',
                'client_email' => 'dba@nexusstore.com',
                'client_phone' => '+1 (800) 555-8841',
                'location' => 'Remote / Cloud US-East',
                'priority' => 'high',
                'status' => 'pending',
                'assigned_to' => $staff1->id,
                'created_by' => $admin->id,
                'due_date' => now()->addDays(4)->format('Y-m-d'),
                'estimated_hours' => 8.0,
                'actual_hours' => 0.0,
                'notes' => [],
            ],
            [
                'job_number' => 'JOB-1006',
                'title' => 'Office Wi-Fi 7 Mesh Architecture Redesign',
                'description' => 'Survey RF interference in multi-story open office layout, install 8 new Wi-Fi 7 access points, and configure VLAN isolation for guest and IoT devices.',
                'client_name' => 'Cobalt Creative Agency',
                'client_email' => 'facilities@cobaltcreative.co',
                'client_phone' => '+1 (800) 555-9011',
                'location' => 'Warehouse District, Studio 2B',
                'priority' => 'low',
                'status' => 'on_hold',
                'assigned_to' => $staff2->id,
                'created_by' => $admin->id,
                'due_date' => now()->addDays(10)->format('Y-m-d'),
                'estimated_hours' => 14.0,
                'actual_hours' => 2.0,
                'notes' => [
                    ['user_id' => $staff2->id, 'content' => 'On hold pending arrival of ceiling bracket mounts from vendor.', 'type' => 'status_change'],
                ],
            ],
            [
                'job_number' => 'JOB-1007',
                'title' => 'Zero-Day Vulnerability Kernel Patching',
                'description' => 'Apply critical upstream Linux kernel security patches across 14 edge microservices nodes without breaking Kubernetes ingress.',
                'client_name' => 'Global Logistics Hub',
                'client_email' => 'security@globallogistics.io',
                'client_phone' => '+1 (800) 555-6677',
                'location' => 'Remote VPN Cluster',
                'priority' => 'urgent',
                'status' => 'in_progress',
                'assigned_to' => $staff3->id,
                'created_by' => $admin->id,
                'due_date' => now()->addDays(2)->format('Y-m-d'),
                'estimated_hours' => 10.0,
                'actual_hours' => 4.5,
                'notes' => [
                    ['user_id' => $staff3->id, 'content' => 'Nodes 1-6 patched and rebooted with zero drop in inbound routing.', 'type' => 'note'],
                ],
            ],
        ];

        foreach ($jobs as $jobData) {
            $notes = $jobData['notes'] ?? [];
            unset($jobData['notes']);

            $ticket = JobTicket::create($jobData);

            foreach ($notes as $noteData) {
                JobNote::create([
                    'job_ticket_id' => $ticket->id,
                    'user_id' => $noteData['user_id'],
                    'content' => $noteData['content'],
                    'type' => $noteData['type'] ?? 'note',
                ]);
            }
        }
    }
}
