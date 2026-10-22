-- =================================================================================
-- HS Creations Job Management - Master Unified Schema & Incremental Migration
-- File: database/update_schema_latest.sql
--
-- CANONICAL RULE: This is the ONLY SQL script to be updated for all database
-- schema migrations, index optimizations, and shared hosting updates moving forward.
-- All contents from fix_missing_tables.sql and apply_performance_indexes.sql are consolidated here.
--
-- Instructions for Shared Hosting (cPanel / phpMyAdmin):
-- 1. Log in to cPanel -> phpMyAdmin.
-- 2. Select database `hscreati_jobs` (or your configured application database).
-- 3. Click the "SQL" tab.
-- 4. Paste the entire content of this script and click "Go".
-- =================================================================================

SET FOREIGN_KEY_CHECKS = 0;
SET SQL_MODE = "NO_AUTO_VALUE_ON_ZERO";

-- =================================================================================
-- SECTION 1: CORE TABLES CREATION (IF NOT EXISTS)
-- =================================================================================

-- 1. Ensure job_tickets table exists
CREATE TABLE IF NOT EXISTS `job_tickets` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `job_number` varchar(255) not null,
  `title` varchar(255) not null,
  `description` longtext,
  `client_name` varchar(255) not null,
  `client_email` varchar(255),
  `client_phone` varchar(255),
  `location` varchar(255),
  `priority` varchar(255) not null default 'medium',
  `status` varchar(255) not null default 'lead',
  `assigned_to` bigint(20) unsigned DEFAULT NULL,
  `created_by` bigint(20) unsigned not null,
  `due_date` date DEFAULT NULL,
  `estimated_hours` decimal(8,2) not null default '0.00',
  `actual_hours` decimal(8,2) not null default '0.00',
  `contact_person` varchar(255) DEFAULT NULL,
  `service_type` varchar(255) DEFAULT NULL,
  `current_stage_id` bigint(20) unsigned DEFAULT NULL,
  `tracking_token` varchar(64) UNIQUE DEFAULT NULL,
  `team_id` bigint(20) unsigned DEFAULT NULL,
  `client_id` bigint(20) unsigned DEFAULT NULL,
  `measurement_assigned_type` varchar(50) DEFAULT NULL,
  `measurement_staff_ids` json DEFAULT NULL,
  `measurement_team_id` bigint(20) unsigned DEFAULT NULL,
  `measurement_assigned_at` timestamp NULL DEFAULT NULL,
  `measurement_assigned_by` bigint(20) unsigned DEFAULT NULL,
  `measurement_instructions` text DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Ensure job_attachments table exists with photo identification columns
CREATE TABLE IF NOT EXISTS `job_attachments` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `job_ticket_id` bigint(20) unsigned not null,
  `job_note_id` bigint(20) unsigned DEFAULT NULL,
  `user_id` bigint(20) unsigned not null,
  `file_path` varchar(255) not null,
  `file_name` varchar(255) not null,
  `file_type` varchar(255) not null default 'photo',
  `file_size` bigint(20) unsigned not null default '0',
  `caption` varchar(255) DEFAULT NULL,
  `photo_index` int(11) DEFAULT NULL,
  `photo_number` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Teams table & Team members
CREATE TABLE IF NOT EXISTS `teams` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `name` varchar(255) not null,
  `slug` varchar(255) DEFAULT NULL,
  `description` longtext DEFAULT NULL,
  `type` varchar(255) not null default 'task_specific',
  `specialty` varchar(255) DEFAULT NULL,
  `leader_id` bigint(20) unsigned DEFAULT NULL,
  `job_ticket_id` bigint(20) unsigned DEFAULT NULL,
  `color` varchar(255) not null default '#EA580C',
  `is_active` tinyint(1) not null default '1',
  `deleted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `team_user` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `team_id` bigint(20) unsigned not null,
  `user_id` bigint(20) unsigned not null,
  `role_in_team` varchar(255) default 'member',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Clients table
CREATE TABLE IF NOT EXISTS `clients` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `name` varchar(255) not null,
  `company_name` varchar(255) DEFAULT NULL,
  `contact_person` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `notes` longtext DEFAULT NULL,
  `is_active` tinyint(1) not null default '1',
  `deleted_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Quotation tables
CREATE TABLE IF NOT EXISTS `job_quotes` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `job_ticket_id` bigint(20) unsigned not null,
  `quote_number` varchar(255) not null,
  `version` int(11) not null default '1',
  `title` varchar(255) DEFAULT NULL,
  `status` varchar(255) not null default 'draft',
  `subtotal` decimal(10,2) not null default '0.00',
  `tax_rate` decimal(5,2) not null default '10.00',
  `tax_amount` decimal(10,2) not null default '0.00',
  `discount_amount` decimal(10,2) not null default '0.00',
  `grand_total` decimal(10,2) not null default '0.00',
  `notes` longtext DEFAULT NULL,
  `valid_until` date DEFAULT NULL,
  `public_token` varchar(255) not null,
  `sent_at` timestamp NULL DEFAULT NULL,
  `sent_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `approved_by_name` varchar(255) DEFAULT NULL,
  `approved_by_email` varchar(255) DEFAULT NULL,
  `client_notes` longtext DEFAULT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_quote_items` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `job_quote_id` bigint(20) unsigned not null,
  `description` longtext not null,
  `quantity` decimal(8,2) not null default '1.00',
  `unit` varchar(255) not null default 'item',
  `unit_price` decimal(10,2) not null default '0.00',
  `total` decimal(10,2) not null default '0.00',
  `sort_order` int(11) not null default '0',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Email & Notification tables
CREATE TABLE IF NOT EXISTS `job_quote_emails` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `job_quote_id` bigint(20) unsigned not null,
  `sent_by` bigint(20) unsigned DEFAULT NULL,
  `recipient_email` varchar(255) not null,
  `recipient_name` varchar(255) DEFAULT NULL,
  `subject` varchar(255) not null,
  `body_content` longtext not null,
  `sent_at` timestamp NOT NULL,
  `status` varchar(255) not null default 'sent',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_stage_emails` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `job_ticket_id` bigint(20) unsigned not null,
  `workflow_stage_id` bigint(20) unsigned not null,
  `email_type` varchar(50) not null default 'stage_update',
  `sent_by` bigint(20) unsigned DEFAULT NULL,
  `recipient_email` varchar(255) not null,
  `recipient_name` varchar(255) DEFAULT NULL,
  `subject` varchar(255) not null,
  `body_content` longtext not null,
  `sent_at` timestamp NOT NULL,
  `status` varchar(255) not null default 'sent',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `app_notifications` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `user_id` bigint(20) unsigned not null,
  `job_ticket_id` bigint(20) unsigned DEFAULT NULL,
  `actor_id` bigint(20) unsigned DEFAULT NULL,
  `type` varchar(255) not null,
  `title` varchar(255) not null,
  `message` longtext not null,
  `action_url` varchar(255) not null,
  `data` longtext DEFAULT NULL,
  `read_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Group & Real-Time Chat tables
CREATE TABLE IF NOT EXISTS `chat_channels` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `name` varchar(255) not null,
  `slug` varchar(255) not null,
  `type` varchar(255) not null default 'general',
  `description` longtext DEFAULT NULL,
  `team_id` bigint(20) unsigned DEFAULT NULL,
  `job_ticket_id` bigint(20) unsigned DEFAULT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `is_customer_accessible` tinyint(1) not null default '0',
  `active_call_room` varchar(120) DEFAULT NULL,
  `active_call_type` varchar(20) DEFAULT NULL,
  `active_call_user_id` bigint(20) unsigned DEFAULT NULL,
  `active_call_started_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_channel_members` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `channel_id` bigint(20) unsigned not null,
  `user_id` bigint(20) unsigned not null,
  `last_read_at` timestamp NULL DEFAULT NULL,
  `is_muted` tinyint(1) not null default '0',
  `is_archived` tinyint(1) not null default '0',
  `archived_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `chat_messages` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `channel_id` bigint(20) unsigned not null,
  `user_id` bigint(20) unsigned not null,
  `message` longtext not null,
  `attachment_url` varchar(255) DEFAULT NULL,
  `attachment_name` varchar(255) DEFAULT NULL,
  `attachment_type` varchar(255) DEFAULT NULL,
  `voice_duration` smallint unsigned DEFAULT NULL,
  `location_data` json DEFAULT NULL,
  `delivered_at` timestamp NULL DEFAULT NULL,
  `mentions` longtext DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Push Subscriptions table for Real-Time Mobile PWA Alerts
CREATE TABLE IF NOT EXISTS `push_subscriptions` (
  `id` bigint(20) unsigned primary key AUTO_INCREMENT not null,
  `user_id` bigint(20) unsigned not null,
  `endpoint` text not null,
  `endpoint_hash` varchar(64) not null,
  `public_key` text not null,
  `auth_token` text not null,
  `content_encoding` varchar(255) not null default 'aesgcm',
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  INDEX `push_subscriptions_endpoint_hash_index` (`endpoint_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Job Design Proofs & Artwork Approval tables
CREATE TABLE IF NOT EXISTS `job_design_proofs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT primary key,
  `job_ticket_id` bigint(20) unsigned NOT NULL,
  `proof_number` varchar(50) NOT NULL,
  `version` int unsigned NOT NULL DEFAULT '1',
  `title` varchar(255) DEFAULT NULL,
  `status` varchar(50) NOT NULL DEFAULT 'pending',
  `notes` text DEFAULT NULL,
  `public_token` varchar(64) NOT NULL,
  `sent_at` timestamp NULL DEFAULT NULL,
  `sent_by` bigint(20) unsigned DEFAULT NULL,
  `approved_at` timestamp NULL DEFAULT NULL,
  `approved_by_name` varchar(255) DEFAULT NULL,
  `approved_by_email` varchar(255) DEFAULT NULL,
  `client_notes` text DEFAULT NULL,
  `created_by` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `deleted_at` timestamp NULL DEFAULT NULL,
  UNIQUE KEY `job_design_proofs_public_token_unique` (`public_token`),
  KEY `job_design_proofs_job_ticket_id_foreign` (`job_ticket_id`),
  KEY `job_design_proofs_sent_by_foreign` (`sent_by`),
  KEY `job_design_proofs_created_by_foreign` (`created_by`),
  KEY `job_design_proofs_job_ticket_id_status_index` (`job_ticket_id`,`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `job_design_proof_files` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT primary key,
  `job_design_proof_id` bigint(20) unsigned NOT NULL,
  `file_path` varchar(255) NOT NULL,
  `file_name` varchar(255) NOT NULL,
  `file_type` varchar(100) DEFAULT NULL,
  `file_size` bigint(20) unsigned NOT NULL DEFAULT '0',
  `caption` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  KEY `job_design_proof_files_job_design_proof_id_foreign` (`job_design_proof_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Job Measurement Logs table
CREATE TABLE IF NOT EXISTS `job_measurement_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT primary key,
  `job_ticket_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned NOT NULL,
  `staff_id` bigint(20) unsigned DEFAULT NULL,
  `hours_spent` decimal(6,2) NOT NULL DEFAULT '0.00',
  `measurement_date` date NOT NULL,
  `notes` text DEFAULT NULL,
  `stage_from_id` bigint(20) unsigned DEFAULT NULL,
  `stage_to_id` bigint(20) unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  KEY `job_measurement_logs_job_ticket_id_foreign` (`job_ticket_id`),
  KEY `job_measurement_logs_user_id_foreign` (`user_id`),
  KEY `job_measurement_logs_staff_id_foreign` (`staff_id`),
  KEY `job_measurement_logs_stage_from_id_foreign` (`stage_from_id`),
  KEY `job_measurement_logs_stage_to_id_foreign` (`stage_to_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Job Stage Histories table
CREATE TABLE IF NOT EXISTS `job_stage_histories` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT primary key,
  `job_ticket_id` bigint(20) unsigned NOT NULL,
  `workflow_stage_id` bigint(20) unsigned DEFAULT NULL,
  `stage_name` varchar(255) NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `entered_at` timestamp NOT NULL,
  `exited_at` timestamp NULL DEFAULT NULL,
  `duration_seconds` bigint(20) unsigned DEFAULT NULL,
  `duration_hours` decimal(8,2) DEFAULT NULL,
  `notes` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  KEY `job_stage_histories_job_ticket_id_foreign` (`job_ticket_id`),
  KEY `job_stage_histories_workflow_stage_id_foreign` (`workflow_stage_id`),
  KEY `job_stage_histories_user_id_foreign` (`user_id`),
  KEY `job_stage_histories_job_entered_index` (`job_ticket_id`,`entered_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Job SMS Logs table (SMSBroadcast notifications)
CREATE TABLE IF NOT EXISTS `job_sms_logs` (
  `id` bigint(20) unsigned NOT NULL AUTO_INCREMENT primary key,
  `job_ticket_id` bigint(20) unsigned NOT NULL,
  `user_id` bigint(20) unsigned DEFAULT NULL,
  `recipient_phone` varchar(50) NOT NULL,
  `recipient_name` varchar(255) DEFAULT NULL,
  `message` text NOT NULL,
  `sms_type` varchar(50) NOT NULL DEFAULT 'measurement_on_the_way',
  `travel_duration_text` varchar(100) DEFAULT NULL,
  `travel_distance_text` varchar(100) DEFAULT NULL,
  `status` varchar(50) NOT NULL DEFAULT 'sent',
  `gateway_ref` varchar(255) DEFAULT NULL,
  `gateway_response` text DEFAULT NULL,
  `error_message` text DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  KEY `job_sms_logs_job_ticket_id_foreign` (`job_ticket_id`),
  KEY `job_sms_logs_user_id_foreign` (`user_id`),
  KEY `job_sms_logs_job_ticket_id_created_at_index` (`job_ticket_id`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;


-- =================================================================================
-- SECTION 2: INCREMENTAL COLUMN UPGRADES (IF MISSING)
-- =================================================================================

-- 1. Users table columns
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `role` VARCHAR(255) NOT NULL DEFAULT 'staff' AFTER `email`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `phone` VARCHAR(255) NULL AFTER `role`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `department` VARCHAR(255) NULL AFTER `phone`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `permissions` JSON NULL AFTER `department`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `avatar` VARCHAR(255) NULL AFTER `permissions`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `is_active` TINYINT(1) NOT NULL DEFAULT 1 AFTER `avatar`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `last_active_at` TIMESTAMP NULL AFTER `is_active`;
ALTER TABLE `users` ADD COLUMN IF NOT EXISTS `deleted_at` TIMESTAMP NULL DEFAULT NULL AFTER `updated_at`;

-- 2. Job tickets columns
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `contact_person` VARCHAR(255) NULL AFTER `actual_hours`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `service_type` VARCHAR(255) NULL AFTER `contact_person`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `current_stage_id` BIGINT(20) UNSIGNED NULL AFTER `service_type`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `tracking_token` VARCHAR(64) UNIQUE NULL AFTER `current_stage_id`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `team_id` BIGINT(20) UNSIGNED NULL AFTER `tracking_token`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `client_id` BIGINT(20) UNSIGNED NULL AFTER `team_id`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `measurement_assigned_type` VARCHAR(50) NULL AFTER `client_id`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `measurement_staff_ids` JSON NULL AFTER `measurement_assigned_type`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `measurement_team_id` BIGINT(20) UNSIGNED NULL AFTER `measurement_staff_ids`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `measurement_assigned_at` TIMESTAMP NULL AFTER `measurement_team_id`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `measurement_assigned_by` BIGINT(20) UNSIGNED NULL AFTER `measurement_assigned_at`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `measurement_instructions` TEXT NULL AFTER `measurement_assigned_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_assigned_type` VARCHAR(20) NULL AFTER `measurement_instructions`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_staff_ids` JSON NULL AFTER `design_assigned_type`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_team_id` BIGINT(20) UNSIGNED NULL AFTER `design_staff_ids`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_assigned_at` TIMESTAMP NULL AFTER `design_team_id`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_assigned_by` BIGINT(20) UNSIGNED NULL AFTER `design_assigned_at`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_instructions` TEXT NULL AFTER `design_assigned_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_claimed_by` BIGINT(20) UNSIGNED NULL AFTER `design_instructions`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `design_claimed_at` TIMESTAMP NULL AFTER `design_claimed_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_assigned_type` VARCHAR(20) NULL AFTER `design_claimed_at`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_staff_ids` JSON NULL AFTER `installation_assigned_type`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_team_id` BIGINT(20) UNSIGNED NULL AFTER `installation_staff_ids`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_assigned_at` TIMESTAMP NULL AFTER `installation_team_id`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_assigned_by` BIGINT(20) UNSIGNED NULL AFTER `installation_assigned_at`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_instructions` TEXT NULL AFTER `installation_assigned_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_claimed_by` BIGINT(20) UNSIGNED NULL AFTER `installation_instructions`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_claimed_at` TIMESTAMP NULL AFTER `installation_claimed_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_scheduled_date` DATE NULL AFTER `installation_claimed_at`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_call_date` DATETIME NULL AFTER `installation_scheduled_date`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_called_by` BIGINT(20) UNSIGNED NULL AFTER `installation_call_date`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_client_confirmed` VARCHAR(50) NULL AFTER `installation_called_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_client_notes` TEXT NULL AFTER `installation_client_confirmed`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_team_status` VARCHAR(50) NOT NULL DEFAULT 'pending' AFTER `installation_client_notes`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_approved_by` BIGINT(20) UNSIGNED NULL AFTER `installation_team_status`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_approved_at` DATETIME NULL AFTER `installation_approved_by`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `installation_reschedule_reason` TEXT NULL AFTER `installation_approved_at`;
ALTER TABLE `job_tickets` ADD COLUMN IF NOT EXISTS `deleted_at` TIMESTAMP NULL DEFAULT NULL AFTER `updated_at`;

-- 3. Job attachments columns
ALTER TABLE `job_attachments` ADD COLUMN IF NOT EXISTS `caption` VARCHAR(255) NULL AFTER `file_size`;
ALTER TABLE `job_attachments` ADD COLUMN IF NOT EXISTS `photo_index` INT(11) NULL AFTER `caption`;
ALTER TABLE `job_attachments` ADD COLUMN IF NOT EXISTS `photo_number` VARCHAR(255) NULL AFTER `photo_index`;

-- 4. Job stage emails columns
ALTER TABLE `job_stage_emails` ADD COLUMN IF NOT EXISTS `email_type` VARCHAR(50) NOT NULL DEFAULT 'stage_update' AFTER `workflow_stage_id`;

-- 5. Job design proofs columns
ALTER TABLE `job_design_proofs` ADD COLUMN IF NOT EXISTS `approved_by_email` VARCHAR(255) NULL AFTER `approved_by_name`;
ALTER TABLE `job_design_proofs` ADD COLUMN IF NOT EXISTS `client_notes` TEXT NULL AFTER `approved_by_email`;
ALTER TABLE `job_design_proofs` ADD COLUMN IF NOT EXISTS `deleted_at` TIMESTAMP NULL DEFAULT NULL AFTER `updated_at`;

-- 6. Job design proof files columns
ALTER TABLE `job_design_proof_files` ADD COLUMN IF NOT EXISTS `caption` VARCHAR(255) NULL AFTER `file_size`;

-- 7. Chat channels columns
ALTER TABLE `chat_channels` ADD COLUMN IF NOT EXISTS `is_customer_accessible` TINYINT(1) NOT NULL DEFAULT 0 AFTER `created_by`;
ALTER TABLE `chat_channels` ADD COLUMN IF NOT EXISTS `active_call_room` VARCHAR(120) NULL AFTER `is_customer_accessible`;
ALTER TABLE `chat_channels` ADD COLUMN IF NOT EXISTS `active_call_type` VARCHAR(20) NULL AFTER `active_call_room`;
ALTER TABLE `chat_channels` ADD COLUMN IF NOT EXISTS `active_call_user_id` BIGINT(20) UNSIGNED NULL AFTER `active_call_type`;
ALTER TABLE `chat_channels` ADD COLUMN IF NOT EXISTS `active_call_started_at` TIMESTAMP NULL AFTER `active_call_user_id`;

-- 8. Chat messages columns
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `attachment_url` VARCHAR(255) NULL AFTER `message`;
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `attachment_name` VARCHAR(255) NULL AFTER `attachment_url`;
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `attachment_type` VARCHAR(255) NULL AFTER `attachment_name`;
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `voice_duration` SMALLINT UNSIGNED NULL AFTER `attachment_type`;
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `location_data` JSON NULL AFTER `voice_duration`;
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `delivered_at` TIMESTAMP NULL AFTER `location_data`;
ALTER TABLE `chat_messages` ADD COLUMN IF NOT EXISTS `mentions` LONGTEXT NULL AFTER `delivered_at`;

-- 9. Chat channel members archiving & read status
ALTER TABLE `chat_channel_members` ADD COLUMN IF NOT EXISTS `is_muted` TINYINT(1) NOT NULL DEFAULT 0 AFTER `last_read_at`;
ALTER TABLE `chat_channel_members` ADD COLUMN IF NOT EXISTS `is_archived` TINYINT(1) NOT NULL DEFAULT 0 AFTER `is_muted`;
ALTER TABLE `chat_channel_members` ADD COLUMN IF NOT EXISTS `archived_at` TIMESTAMP NULL AFTER `is_archived`;

-- 10. Job Notes author attributes for customer inquiries
ALTER TABLE `job_notes` ADD COLUMN IF NOT EXISTS `author_name` VARCHAR(255) NULL AFTER `user_id`;
ALTER TABLE `job_notes` ADD COLUMN IF NOT EXISTS `author_role` VARCHAR(50) NULL AFTER `author_name`;


-- =================================================================================
-- SECTION 3: COMPOSITE PERFORMANCE INDEXES
-- =================================================================================

-- Indexes for job_tickets
ALTER TABLE `job_tickets` ADD INDEX IF NOT EXISTS `idx_jobs_status_assigned` (`status`, `assigned_to`);
ALTER TABLE `job_tickets` ADD INDEX IF NOT EXISTS `idx_jobs_status_created` (`status`, `created_at`);
ALTER TABLE `job_tickets` ADD INDEX IF NOT EXISTS `idx_jobs_stage_status` (`current_stage_id`, `status`);
ALTER TABLE `job_tickets` ADD INDEX IF NOT EXISTS `idx_jobs_priority_status` (`priority`, `status`);

-- Indexes for app_notifications
ALTER TABLE `app_notifications` ADD INDEX IF NOT EXISTS `idx_notif_user_read_type` (`user_id`, `read_at`, `type`);
ALTER TABLE `app_notifications` ADD INDEX IF NOT EXISTS `idx_notif_user_created` (`user_id`, `created_at`);

-- Indexes for chat_messages
ALTER TABLE `chat_messages` ADD INDEX IF NOT EXISTS `idx_chat_channel_created` (`channel_id`, `created_at`);
ALTER TABLE `chat_messages` ADD INDEX IF NOT EXISTS `idx_chat_user_created` (`user_id`, `created_at`);

-- Index for job_notes
ALTER TABLE `job_notes` ADD INDEX IF NOT EXISTS `idx_notes_job_created` (`job_ticket_id`, `created_at`);

-- Index for job_attachments
ALTER TABLE `job_attachments` ADD INDEX IF NOT EXISTS `idx_attachments_job_type` (`job_ticket_id`, `file_type`);


-- =================================================================================
-- SECTION 4: DEFAULT DATA & SYSTEM SEEDS
-- =================================================================================

-- Ensure default HSCreations channel exists
INSERT IGNORE INTO `chat_channels` (`id`, `name`, `slug`, `type`, `description`, `created_by`, `created_at`, `updated_at`) 
VALUES (1, 'HSCreations', 'general', 'general', 'Company-wide updates, discussions, and notices for all team members.', 1, NOW(), NOW());

-- Ensure On Site workflow stage exists after Measurement Required
INSERT IGNORE INTO `workflow_stages` (`name`, `slug`, `color`, `description`, `sort_order`, `is_active`, `is_default`, `created_at`, `updated_at`)
VALUES ('On Site', 'on-site', '#0284C7', 'Technician or crew actively present on customer site conducting surveys, taking measurements and photos.', 25, 1, 0, NOW(), NOW());

-- Ensure Design Completed workflow stage exists between In Design Desk and Design Sent for Approval
INSERT IGNORE INTO `workflow_stages` (`name`, `slug`, `color`, `description`, `sort_order`, `is_active`, `is_default`, `created_at`, `updated_at`)
VALUES ('Design Completed', 'design-completed', '#0D9488', 'Graphic design and artwork completed by assigned designer. Production mockups and drawings uploaded and verified.', 65, 1, 0, NOW(), NOW());

-- Update Job in Production color to green (#16A34A)
UPDATE `workflow_stages` SET `color` = '#16A34A', `updated_at` = NOW() WHERE `slug` = 'job-in-production' OR `name` = 'Job in Production';

-- Ensure final Job Completed workflow stage exists
INSERT IGNORE INTO `workflow_stages` (`name`, `slug`, `color`, `description`, `sort_order`, `is_active`, `is_default`, `created_at`, `updated_at`)
VALUES ('Job Completed', 'job-completed', '#059669', 'Project completed and signed off. All installations, handovers, and documentation finalized.', 180, 1, 0, NOW(), NOW());

-- Sync existing completed jobs with Job Completed workflow stage
UPDATE `job_tickets` 
SET `current_stage_id` = (SELECT id FROM `workflow_stages` WHERE `slug` = 'job-completed' OR `name` = 'Job Completed' LIMIT 1)
WHERE `status` = 'completed' AND `deleted_at` IS NULL;

SET FOREIGN_KEY_CHECKS = 1;
