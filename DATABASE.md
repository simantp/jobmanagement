# Database Schema & Entity Blueprints (DATABASE.md)

## 1. Schema Conventions & Standards

- **Table Names**: Plural snake_case (e.g. `users`, `job_tickets`, `job_notes`, `job_attachments`).
- **Primary Keys**: Auto-incrementing unsigned big integer (`id`).
- **Foreign Keys**: Prefixed with referenced singular table name followed by `_id` with foreign key constraints and cascade/null-on-delete handlers.
- **Timestamps**: Every table contains `created_at` and `updated_at`.
- **Media Attachments**: Stored in `job_attachments` with file paths mapped to Laravel's public storage disk.

---

## 2. Entity-Relationship Diagram (ERD)

```mermaid
erDiagram
    users ||--o{ job_tickets : "assigned to (assigned_to)"
    users ||--o{ job_tickets : "created by (created_by)"
    users ||--o{ job_notes : "writes"
    users ||--o{ job_attachments : "uploads"
    workflow_stages ||--o{ job_tickets : "current stage (current_stage_id)"
    job_tickets ||--o{ job_notes : "contains"
    job_tickets ||--o{ job_attachments : "has photos"
    job_tickets ||--o{ job_materials : "requires"
    job_tickets ||--o{ job_quotes : "has quotes"
    job_tickets ||--o{ job_design_proofs : "has design proofs"
    job_design_proofs ||--o{ job_design_proof_files : "contains files"
    job_tickets ||--o{ job_measurement_logs : "tracks site measurement time"
    users ||--o{ job_measurement_logs : "performed by (staff_id)"
    job_tickets ||--o{ job_stage_emails : "logs sent status emails"
    job_tickets ||--o{ job_stage_histories : "tracks stage transitions"
    workflow_stages ||--o{ job_stage_histories : "categorizes"
    users ||--o{ job_stage_histories : "transitioned by"
    workflow_stages ||--o{ job_stage_emails : "targets"
    job_quotes ||--o{ job_quote_items : "itemizes"
    job_quotes ||--o{ job_quote_emails : "transmits"
    job_notes ||--o{ job_attachments : "attaches"
    users ||--o{ job_materials : "logs"
    users ||--o{ job_quotes : "generates / sends"
    users ||--o{ job_stage_emails : "confirms & sends"
    users ||--o{ app_notifications : "receives"
    job_tickets ||--o{ app_notifications : "subject of"
    users ||--o{ app_notifications : "actor of"
    job_tickets ||--o{ job_sms_logs : "tracks sent SMS alerts"
    users ||--o{ job_sms_logs : "dispatched by (user_id)"

    job_quotes {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        string quote_number "index, e.g. QT-1001-V1"
        integer version "default 1"
        string title "nullable"
        string status "draft | sent | approved | changes_requested | rejected"
        decimal subtotal "default 0.00"
        decimal tax_rate "default 10.00"
        decimal tax_amount "default 0.00"
        decimal discount_amount "default 0.00"
        decimal grand_total "default 0.00"
        text notes "nullable"
        date valid_until "nullable"
        string public_token "UK, secure client portal"
        timestamp sent_at "nullable"
        bigint sent_by FK "nullable -> users.id"
        timestamp approved_at "nullable"
        string approved_by_name "nullable"
        string approved_by_email "nullable"
        text client_notes "nullable"
        bigint created_by FK "nullable -> users.id"
        timestamps timestamps
    }

    job_quote_items {
        bigint id PK
        bigint job_quote_id FK "-> job_quotes.id"
        text description
        decimal quantity "default 1.00"
        string unit "default item"
        decimal unit_price "default 0.00"
        decimal total "default 0.00"
        integer sort_order "default 0"
        timestamps timestamps
    }

    job_quote_emails {
        bigint id PK
        bigint job_quote_id FK "-> job_quotes.id"
        bigint sent_by FK "nullable -> users.id"
        string recipient_email
        string recipient_name "nullable"
        string subject
        text body_content
        timestamp sent_at
        string status "default sent"
        timestamps timestamps
    }

    job_stage_emails {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        bigint workflow_stage_id FK "nullable -> workflow_stages.id"
        string email_type "default stage_update | order_confirmation"
        bigint sent_by FK "nullable -> users.id"
        string recipient_email
        string recipient_name "nullable"
        string subject
        text body_content
        timestamp sent_at
        string status "default sent"
        timestamps timestamps
    }

    job_materials {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        bigint created_by FK "nullable -> users.id"
        string name
        string category "nullable"
        decimal quantity "default 1.00"
        string unit "default pcs"
        decimal unit_cost "default 0.00"
        decimal total_cost "default 0.00"
        string supplier "nullable"
        string status "allocated | in_stock | ordered | used"
        text notes "nullable"
        timestamps timestamps
    }

    job_design_proofs {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        string proof_number "index, e.g. DP-1001-V1"
        integer version "default 1"
        string title "nullable"
        string status "pending | sent | approved | changes_requested | rejected"
        text notes "nullable"
        string public_token "UK, secure client portal"
        timestamp sent_at "nullable"
        bigint sent_by FK "nullable -> users.id"
        timestamp approved_at "nullable"
        string approved_by_name "nullable"
        string approved_by_email "nullable"
        text client_notes "nullable"
        bigint created_by FK "nullable -> users.id"
        timestamps timestamps
    }

    job_design_proof_files {
        bigint id PK
        bigint job_design_proof_id FK "-> job_design_proofs.id"
        string file_path
        string file_name
        string file_type "nullable"
        bigint file_size "nullable"
        boolean is_image "default true"
        string caption "nullable"
        timestamps timestamps
    }

    job_measurement_logs {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        bigint user_id FK "-> users.id"
        bigint staff_id FK "nullable -> users.id"
        decimal hours_spent "DECIMAL(6,2)"
        date measurement_date
        text notes "nullable"
        bigint stage_from_id FK "nullable -> workflow_stages.id"
        bigint stage_to_id FK "nullable -> workflow_stages.id"
        timestamps timestamps
    }

    workflow_stages {
        bigint id PK
        string name
        string slug UK
        string color "hex color token"
        text description "nullable"
        integer sort_order "default 0"
        boolean is_active "default true"
        boolean is_default "default false"
        timestamps timestamps
    }

    users {
        bigint id PK
        string name
        string email UK
        string password "hashed (Bcrypt 12 rounds)"
        string role "admin | staff"
        string phone "nullable"
        string department "nullable"
        json permissions "nullable, duty keys array e.g. ['jobs.view', 'photos.upload']. Admins receive all permissions; staff default excludes 'quotes.manage' and 'quotes.approve'."
        string avatar "nullable"
        boolean is_active "default true"
        timestamp email_verified_at "nullable"
        timestamp deleted_at "nullable, SoftDeletes non-destructive archival vault"
        timestamps timestamps
    }

    teams {
        bigint id PK
        string name
        string slug UK
        string type "task_specific | job_specific"
        string specialty "nullable, e.g. Site Installation & Rigging, Vinyl Wrapping"
        text description "nullable"
        bigint leader_id FK "nullable -> users.id"
        bigint job_ticket_id FK "nullable -> job_tickets.id (for job squads)"
        string color "default #EA580C"
        boolean is_active "default true"
        timestamp deleted_at "nullable, SoftDeletes"
        timestamps timestamps
    }

    team_user {
        bigint id PK
        bigint team_id FK "-> teams.id, cascade"
        bigint user_id FK "-> users.id, cascade"
        string role_in_team "default member"
        timestamps timestamps
    }

    job_tickets {
        bigint id PK
        string job_number UK "JOB-1001"
        string title
        string service_type "nullable"
        text description "nullable"
        string client_name
        string contact_person "nullable"
        string client_email "nullable"
        string client_phone "nullable"
        string location "nullable"
        string priority "low, medium, high, urgent"
        string status "lead, pending, in_progress, completed, on_hold, cancelled"
        bigint current_stage_id FK "nullable -> workflow_stages.id"
        bigint assigned_to FK "nullable -> users.id"
        bigint team_id FK "nullable -> teams.id, null on delete"
        string measurement_assigned_type "nullable, 'staff' | 'group' | 'team'"
        json measurement_staff_ids "nullable, array of user IDs"
        bigint measurement_team_id FK "nullable -> teams.id"
        timestamp measurement_assigned_at "nullable"
        bigint measurement_assigned_by FK "nullable -> users.id"
        text measurement_instructions "nullable"
        string design_assigned_type "nullable, 'staff' | 'group' | 'team'"
        json design_staff_ids "nullable, array of user IDs"
        bigint design_team_id FK "nullable -> teams.id"
        timestamp design_assigned_at "nullable"
        bigint design_assigned_by FK "nullable -> users.id"
        text design_instructions "nullable"
        bigint design_claimed_by FK "nullable -> users.id"
        timestamp design_claimed_at "nullable"
        string installation_assigned_type "nullable, 'staff' | 'group' | 'team'"
        json installation_staff_ids "nullable, array of user IDs"
        bigint installation_team_id FK "nullable -> teams.id"
        timestamp installation_assigned_at "nullable"
        bigint installation_assigned_by FK "nullable -> users.id"
        text installation_instructions "nullable"
        bigint installation_claimed_by FK "nullable -> users.id"
        timestamp installation_claimed_at "nullable"
        date installation_scheduled_date "nullable"
        bigint created_by FK "-> users.id"
        date due_date "nullable"
        decimal estimated_hours "default 0.00"
        decimal actual_hours "default 0.00"
        timestamp deleted_at "nullable (SoftDeletes / Archive)"
        timestamps timestamps
    }

    job_notes {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        bigint user_id FK "-> users.id"
        text content
        string type "note | status_change | time_log"
        timestamps timestamps
    }

    job_attachments {
        bigint id PK
        bigint job_ticket_id FK "-> job_tickets.id"
        bigint job_note_id FK "nullable -> job_notes.id"
        bigint user_id FK "-> users.id"
        integer photo_index "nullable, sequential 1, 2, 3..."
        string photo_number "nullable, index, e.g. 1050.1, 1050.2"
        string file_path
        string file_name
        string file_type "photo | document"
        bigint file_size
        string caption "nullable"
        timestamps timestamps
    }
```

---

## 3. Entity Details

### Table: `job_tickets`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `job_number` | `VARCHAR(255)` | No | - | Unique formatted code (`JOB-1001`) |
| `title` | `VARCHAR(255)` | No | - | Short descriptive title of the lead/job |
| `service_type` | `VARCHAR(255)` | Yes | `NULL` | Service category (e.g. "Custom Signage", "Banners") |
| `description` | `TEXT` | Yes | `NULL` | Scope, measurements, customer specifications |
| `client_name` | `VARCHAR(255)` | No | - | Customer / Company name |
| `contact_person`| `VARCHAR(255)` | Yes | `NULL` | On-site contact person name |
| `client_phone` | `VARCHAR(255)` | Yes | `NULL` | Contact phone number |
| `client_email` | `VARCHAR(255)` | Yes | `NULL` | Notification email |
| `location` | `VARCHAR(255)` | Yes | `NULL` | Service address / Installation site |
| `priority` | `VARCHAR(255)` | No | `'medium'` | `'low'`, `'medium'`, `'high'`, `'urgent'` |
| `status` | `VARCHAR(255)` | No | `'lead'` | `'lead'`, `'pending'`, `'in_progress'`, `'completed'`, `'on_hold'`, `'cancelled'` |
| `current_stage_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key referencing `workflow_stages.id` (null on delete) |
| `assigned_to` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key referencing `users.id` |
| `created_by` | `BIGINT UNSIGNED` | No | - | Foreign key referencing `users.id` (creator) |
| `due_date` | `DATE` | Yes | `NULL` | Target deadline date |
| `estimated_hours`| `DECIMAL(5,2)` | No | `0.00` | Estimated task hours |
| `measurement_assigned_type` | `VARCHAR(50)` | Yes | `NULL` | Assignment mode: `'individual'`, `'multiple'`, or `'team'` |
| `measurement_staff_ids` | `JSON` | Yes | `NULL` | Array of assigned staff user IDs for measurement survey |
| `measurement_team_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key referencing assigned crew `teams.id` |
| `measurement_assigned_at` | `TIMESTAMP` | Yes | `NULL` | Timestamp when site measurement task was assigned |
| `measurement_assigned_by` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key referencing assigner `users.id` |
| `measurement_instructions` | `TEXT` | Yes | `NULL` | Special field survey or site instructions |
| `deleted_at` | `TIMESTAMP` | Yes | `NULL` | Soft delete timestamp used for non-destructive archival & instant restoration |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `workflow_stages`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `name` | `VARCHAR(255)` | No | - | Stage display name (e.g. "Quote Sent", "In Design Desk") |
| `slug` | `VARCHAR(255)` | No | - | URL-friendly unique identifier |
| `color` | `VARCHAR(30)` | No | `'#EA580C'` | Hex color token for badges and pipeline stepper |
| `description` | `TEXT` | Yes | `NULL` | Operational instructions for what happens in this stage |
| `sort_order` | `INTEGER` | No | `0` | Sequence ordering index for default workflow pipeline |
| `is_active` | `BOOLEAN` | No | `true` | Whether this stage is currently available for selection |
| `is_default` | `BOOLEAN` | No | `false` | Marks the default entry stage (`lead`) |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

> **Workflow Sequence**: `lead` (10) &rarr; `measurement-required` (20) &rarr; `on-site` (22) &rarr; `measurement-completed` (25) &rarr; `quote-draft` (30) &rarr; `quote-sent` (40) &rarr; `deposit-received` (50) &rarr; `in-design-desk` (60) &rarr; `design-completed` (65) &rarr; `design-sent-for-approval` (70) &rarr; `design-approved` (80) &rarr; `production-prep` (90) &rarr; `in-production` (100) &rarr; `qa-testing` (110) &rarr; `ready-for-dispatch-install` (120) &rarr; `installed-delivered` (130) &rarr; `final-invoice-sent` (140) &rarr; `completed` (150).

### Table: `job_stage_histories`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `job_ticket_id` | `BIGINT UNSIGNED` | No | - | Foreign key referencing `job_tickets.id` (cascade delete) |
| `workflow_stage_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key referencing `workflow_stages.id` (null on delete) |
| `stage_name` | `VARCHAR(255)` | No | - | Snapshot name of the stage entered |
| `user_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Actor who triggered or authorized the stage change (null on delete) |
| `entered_at` | `TIMESTAMP` | No | - | Exact timestamp when job entered this workflow stage |
| `exited_at` | `TIMESTAMP` | Yes | `NULL` | Exact timestamp when job left this stage (`NULL` while active) |
| `duration_seconds` | `BIGINT UNSIGNED` | Yes | `NULL` | Stage duration in seconds |
| `duration_hours` | `DECIMAL(8,2)` | Yes | `NULL` | Stage duration calculated in hours |
| `notes` | `TEXT` | Yes | `NULL` | Audit or handover notes logged during stage transition |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `job_attachments`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `job_ticket_id` | `BIGINT UNSIGNED` | No | - | Foreign key to `job_tickets.id` (cascade delete) |
| `job_note_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key to `job_notes.id` (cascade delete) |
| `user_id` | `BIGINT UNSIGNED` | No | - | Uploader foreign key to `users.id` |
| `file_path` | `VARCHAR(255)` | No | - | Relative path in storage disk (`job_photos/...`) |
| `file_name` | `VARCHAR(255)` | No | - | Original uploaded file name |
| `file_type` | `VARCHAR(255)` | No | `'photo'` | `'photo'` or `'document'` |
| `file_size` | `BIGINT UNSIGNED` | No | `0` | File size in bytes |
| `caption` | `VARCHAR(255)` | Yes | `NULL` | Short descriptive caption or camera note |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `app_notifications`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `user_id` | `BIGINT UNSIGNED` | No | - | Recipient foreign key to `users.id` (cascade delete) |
| `job_ticket_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Related work order foreign key to `job_tickets.id` (cascade delete) |
| `actor_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Acting user foreign key to `users.id` (null on delete) |
| `type` | `VARCHAR(255)` | No | - | Event type (`note_added`, `photo_uploaded`, `stage_changed`, `status_changed`, `quote_approved`, `quote_changes_requested`, `lead_converted`, `job_assigned`, `general`) |
| `title` | `VARCHAR(255)` | No | - | Notification title headline |
| `message` | `TEXT` | No | - | Notification body description |
| `action_url` | `VARCHAR(255)` | Yes | `NULL` | Target destination link (e.g. `/jobs/1050#note-4` or `/jobs/1050?focus_photo=12`) |
| `data` | `JSON` | Yes | `NULL` | Structured contextual metadata payload |
| `read_at` | `TIMESTAMP` | Yes | `NULL` | Timestamp when recipient marked as read |
### Table: `users`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `name` | `VARCHAR(255)` | No | - | User full name |
| `email` | `VARCHAR(255)` | No | - | Login email (unique) |
| `password` | `VARCHAR(255)` | No | - | Hashed password (Bcrypt 12 rounds) |
| `role` | `VARCHAR(255)` | No | `'staff'` | `'admin'` or `'staff'` |
| `phone` | `VARCHAR(255)` | Yes | `NULL` | Contact phone number |
| `department` | `VARCHAR(255)` | Yes | `NULL` | Assigned department |
| `permissions` | `JSON` | Yes | `NULL` | Array of granted operational duties |
| `avatar` | `VARCHAR(255)` | Yes | `NULL` | Profile picture URL/path |
| `is_active` | `BOOLEAN` | No | `true` | Account active status toggle |
| `last_active_at` | `TIMESTAMP` | Yes | `NULL` | Heartbeat timestamp for real-time WhatsApp online presence |
| `email_verified_at` | `TIMESTAMP` | Yes | `NULL` | Email verification timestamp |
| `deleted_at` | `TIMESTAMP` | Yes | `NULL` | SoftDeletes archival timestamp (Zero Data Loss vault) |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `chat_channels`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `name` | `VARCHAR(255)` | No | - | Channel or room title |
| `slug` | `VARCHAR(255)` | No | - | Unique slug (`general`, `team-X`, `job-X`, `direct-X-Y`) |
| `type` | `VARCHAR(50)` | No | `'general'` | Channel classification: `'general' | 'team' | 'job' | 'direct'` |
| `description` | `TEXT` | Yes | `NULL` | Room purpose or briefing notes |
| `team_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key to `teams.id` (null on delete) |
| `job_ticket_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key to `job_tickets.id` (null on delete) |
| `created_by` | `BIGINT UNSIGNED` | No | - | Foreign key to `users.id` |
| `is_customer_accessible` | `BOOLEAN` | No | `false` | When true, job chat comments/proofs are viewable by customer |
| `active_call_room` | `VARCHAR(120)` | Yes | `NULL` | Collision-resistant room ID for active Jitsi Meet conference |
| `active_call_type` | `VARCHAR(20)` | Yes | `NULL` | `'audio'` or `'video'` |
| `active_call_user_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key referencing `users.id` (call starter, null on delete) |
| `active_call_started_at` | `TIMESTAMP` | Yes | `NULL` | Timestamp when the current call conference was initiated |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `chat_channel_members`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `channel_id` | `BIGINT UNSIGNED` | No | - | Foreign key to `chat_channels.id` (cascade delete) |
| `user_id` | `BIGINT UNSIGNED` | No | - | Foreign key to `users.id` (cascade delete) |
| `last_read_at` | `TIMESTAMP` | Yes | `NULL` | Timestamp of latest message viewed by user |
| `is_muted` | `BOOLEAN` | No | `false` | When true, suppress sound notifications for user |
| `is_archived` | `BOOLEAN` | No | `false` | When true, channel is archived for this user; auto-reactivates on new unread message |
| `archived_at` | `TIMESTAMP` | Yes | `NULL` | Timestamp when user archived the channel |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `chat_messages`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `channel_id` | `BIGINT UNSIGNED` | No | - | Foreign key to `chat_channels.id` (cascade delete) |
| `user_id` | `BIGINT UNSIGNED` | No | - | Foreign key to `users.id` |
| `message` | `TEXT` | Yes | `NULL` | Message content text |
| `attachment_url` | `VARCHAR(1000)` | Yes | `NULL` | Storage path or CDN URL for attached photo, audio, or document |
| `attachment_name` | `VARCHAR(255)` | Yes | `NULL` | Original upload file name |
| `attachment_type` | `VARCHAR(50)` | Yes | `NULL` | `'image' | 'document' | 'audio' | 'location' | 'call'` |
| `voice_duration` | `SMALLINT UNSIGNED` | Yes | `NULL` | Duration in seconds for recorded voice notes |
| `location_data` | `JSON` | Yes | `NULL` | Structured GPS coordinates (`lat`, `lng`, `label`, `address`) |
| `delivered_at` | `TIMESTAMP` | Yes | `NULL` | Timestamp when first delivered to any active recipient |
| `mentions` | `JSON` | Yes | `NULL` | User IDs tagged with `@` |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

### Table: `job_sms_logs`
| Column | Type | Nullable | Default | Description |
|---|---|---|---|---|
| `id` | `BIGINT UNSIGNED` | No | Auto | Primary Key |
| `job_ticket_id` | `BIGINT UNSIGNED` | No | - | Foreign key to `job_tickets.id` (cascade delete) |
| `user_id` | `BIGINT UNSIGNED` | Yes | `NULL` | Foreign key to `users.id` (sender technician, null on delete) |
| `recipient_phone` | `VARCHAR(50)` | No | - | Formatted AU mobile phone number (`04...` or `+614...`) |
| `recipient_name` | `VARCHAR(255)` | Yes | `NULL` | Contact person or client full name |
| `message` | `TEXT` | No | - | Sent SMS message content |
| `sms_type` | `VARCHAR(50)` | No | `'measurement_on_the_way'` | SMS notification classification |
| `travel_duration_text` | `VARCHAR(100)` | Yes | `NULL` | Estimated driving duration (e.g. `25 mins`) |
| `travel_distance_text` | `VARCHAR(100)` | Yes | `NULL` | Estimated driving route distance (e.g. `14.2 km`) |
| `status` | `VARCHAR(50)` | No | `'sent'` | Dispatch status: `'sent' | 'failed'` |
| `gateway_ref` | `VARCHAR(255)` | Yes | `NULL` | Unique reference ID passed to SMSBroadcast API |
| `gateway_response` | `TEXT` | Yes | `NULL` | Raw response payload or tracking ID from SMSBroadcast |
| `error_message` | `TEXT` | Yes | `NULL` | Failure details or API error explanation if delivery failed |
| `created_at` / `updated_at` | `TIMESTAMP` | Yes | - | Timestamps |

---

## 3. Performance Indexes

To ensure sub-second response times on shared hosting environments with large ticket histories, the following composite indexes are deployed via migration `2026_10_08_080000_add_performance_indexes_to_key_tables`:

- **`job_tickets`**:
  - `idx_job_tickets_status_assigned_to` (`status`, `assigned_to`)
  - `idx_job_tickets_status_created_at` (`status`, `created_at`)
  - `idx_job_tickets_stage_status` (`current_stage_id`, `status`)
  - `idx_job_tickets_priority_status` (`priority`, `status`)
- **`app_notifications`**:
  - `idx_notifications_user_read_type` (`user_id`, `read_at`, `type`)
  - `idx_notifications_user_created` (`user_id`, `created_at`)
- **`chat_messages`**:
  - `idx_chat_messages_channel_created` (`channel_id`, `created_at`)
  - `idx_chat_messages_user_created` (`user_id`, `created_at`)
- **`job_notes`**:
  - `idx_job_notes_ticket_created` (`job_ticket_id`, `created_at`)
- **`job_attachments`**:
  - `idx_job_attachments_ticket_type` (`job_ticket_id`, `file_type`)

---

## 4. Master Schema Update Script (`update_schema_latest.sql`)

> [!IMPORTANT]
> **Canonical Database Migration Rule**: Moving forward, [`database/update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql) (mirrored to [`deploy_shared_hosting/update_schema_latest.sql`](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql)) is the **sole canonical script** for all future database schema migrations, column updates, and index additions.
>
> All statements from `apply_performance_indexes.sql` and `fix_missing_tables.sql` have been permanently consolidated into `update_schema_latest.sql`. When modifying the database in future tasks, ALWAYS update `database/update_schema_latest.sql`.

