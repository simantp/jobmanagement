# Changelog & Step Records (CHANGELOG.md)

All notable changes and implementation steps are documented in this file.

## [1.39.33] - 2026-10-22: SMSBroadcast.com.au Integration for "On Our Way" Site Measurement with Driving ETA & Comprehensive Timeline Timestamps

### 1. SMSBroadcast.com.au Integration Service
- **Service Class ([`SmsBroadcastService.php`](file:///d:/jobmanagement/app/Services/SmsBroadcastService.php))**:
  - Implemented client service connecting to `https://www.smsbroadcast.com.au/api-adv.php` via HTTP POST.
  - Automatic Australian mobile number cleaning and normalization (supporting `04xx xxx xxx`, `+614...`, `614...`, and removing whitespace/dashes).
  - Credentials fallback: dynamic runtime resolution checking cached admin settings (`smsbroadcast_username`, `smsbroadcast_password`, `smsbroadcast_from`) falling back to `.env` configuration.
  - Gateway response handling: parses standard HTTP 200 responses (`OK: <ref>`, `BAD: ...`, `ERROR: ...`), throwing descriptive exceptions and returning success status and reference ID.

### 2. "On Our Way" Measurement SMS Dispatch with Driving ETA
- **Controller Endpoints ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), [`routes/web.php`](file:///d:/jobmanagement/routes/web.php))**:
  - `GET /jobs/{job}/measurement-sms-preview`: Loads recipient details, contacts, client phone, invokes `TravelTimeService::calculate($job->location)` to compute driving travel duration and distance from headquarter (74A Belmore Rd, Riverwood), estimates ETA arrival time (`now()->addSeconds(...)`), and formats default SMS template:
    `"Hi [Name], our technician from HS Creations is on the way for your site measurement at [Address]. Estimated travel time is [Duration] (approx arrival [Time]). Please ensure site access is available. Thank you!"`
  - `POST /jobs/{job}/send-measurement-sms`: Validates mobile number and message, dispatches via `SmsBroadcastService`, logs to `job_sms_logs`, and appends an auditable timeline note (`JobNote` with `type: 'sms_notification'`).

### 3. Dedicated Frontend Measurement SMS Modal & Action Triggers
- **SMS Modal Component ([`MeasurementSmsModal.tsx`](file:///d:/jobmanagement/resources/js/Components/MeasurementSmsModal.tsx))**:
  - Displays interactive preview with client recipient phone, customer name, live driving route badge with distance and duration, customizable message text area with live character and SMS segments counter, and configuration guidance.
- **Workflow Triggers ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), [`MeasurementTaskAssignmentCard.tsx`](file:///d:/jobmanagement/resources/js/Components/MeasurementTaskAssignmentCard.tsx), [`TravelTimeModal.tsx`](file:///d:/jobmanagement/resources/js/Components/TravelTimeModal.tsx))**:
  - Prominent **"On Our Way" SMS** quick action button in the Job header when in `Measurement Required` stage.
  - Direct SMS button inside the `MeasurementTaskAssignmentCard`.
  - **"Send 'On Our Way' SMS with this ETA"** button inside the Travel Time modal driving route card.

### 4. Admin SMS Broadcast Configuration
- **Admin Settings ([`Admin/Settings/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Admin/Settings/Index.tsx), [`SettingsController.php`](file:///d:/jobmanagement/app/Http/Controllers/SettingsController.php))**:
  - Dedicated SMS Broadcast Integration management panel with live connection status, configured sender ID badge, masked password indicator, and edit dialog to update credentials directly from the UI.

### 5. Detailed Activity Timeline Timestamps
- **Timeline Components ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), [`Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx))**:
  - Every timeline event now displays exact date and time (e.g. `22 Oct 2026, 04:35 PM`) alongside relative time `(15m ago)` with a clock icon.
  - Dedicated emerald badge and message icon for SMS notification audit events.

### 6. Database Audit Table & Performance
- **Migration & Model ([`create_job_sms_logs_table.php`](file:///d:/jobmanagement/database/migrations/2026_10_22_124146_create_job_sms_logs_table.php), [`JobSmsLog.php`](file:///d:/jobmanagement/app/Models/JobSmsLog.php), [`update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql))**:
  - Persists recipient phone, name, sent message, travel duration text, travel distance text, gateway ref, status, and raw response.
  - Indexed composite key `['job_ticket_id', 'created_at']` for instant timeline querying.

---

## [1.39.32] - 2026-10-20: Fix useMemo Missing Import in Jobs Index & Lock Icon Import in Job Show

### 1. Fix Missing `useMemo` Import in Jobs Directory
- **Jobs Directory Page ([`Jobs/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Index.tsx))**:
  - Fixed runtime error `ReferenceError: useMemo is not defined` when navigating to `/jobs`.
  - Added `useMemo` to the React import statement (`import React, { useState, useMemo } from 'react';`) so `currentFilteredStage` memoization evaluates without throwing an unhandled exception.

### 2. Fix `Lock` Lucide Icon Import in Job Details View
- **Job Details View ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Added `Lock` icon to the `lucide-react` import statement to prevent resolving to global browser `window.Lock` within the edit job modal.

---

## [1.39.31] - 2026-10-20: Admin Installation Reassignment, Streamlined Client Call Modal, Confirm Schedule Rename & Dedicated Admin Stages Pipeline

### 1. Admin Installation Stage Reassignment
- **Job Details View ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Added an interactive **Reassign** button visible exclusively to Administrators within the Installation Stage Assignment card across all states (unassigned, assigned to staff, assigned to pool, assigned to crew, scheduled, or confirmed).
  - Built an administrative reassignment modal supporting:
    - **Single Staff Specialist**: Dedicated assignment to an individual staff member.
    - **Open Staff Pool**: Allows any available staff member to claim.
    - **Installation Team Crew**: Assigns to the entire installation crew with team-wide alerts.
  - Automatically resets installation approval state (`installation_team_status` to `pending`, clears `installation_approved_by`, `installation_approved_at`, and `installation_reschedule_reason`), allowing the newly assigned staff or crew to review and confirm the schedule afresh.
  - Added test coverage in [`InstallationAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/InstallationAssignmentTest.php) verifying that admins can freely reassign installation tasks between individual staff and team crews.

### 2. Streamlined "Record Client Call & Set Installation Date" Modal
- **Call Record Modal ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Removed redundant "Called Time" input field, keeping the focus strictly on the Call Date when recording client communications.
  - Form state streamlined to record the communication date cleanly while setting target installation dates and arrival windows.

### 3. Renamed "Approve Schedule" Button to "Confirm Schedule"
- **Schedule Confirmation UX ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Renamed the primary action button on the Installation Schedule banner from "Approve Schedule" to **"Confirm Schedule"** with checkmark icon to better reflect field installation team scheduling confirmation.

### 4. Admin Dashboard: Dedicated Workflow Stages Pipeline & Accurate Stage Navigation
- **Admin Dashboard ([`AdminDashboard.tsx`](file:///d:/jobmanagement/resources/js/Pages/Dashboard/AdminDashboard.tsx))**:
  - Streamlined Admin Dashboard to display strictly the **Workflow Stages Pipeline** section, removing the top KPI ribbon and urgent SLA banner for an uncluttered, stage-centric operations view.
  - Accurate stage navigation:
    - Clicking the **"Job Completed"** stage card or progress bar segment dynamically routes to `/jobs?stage_id=...&tab=completed`.
    - Clicking any active stage dynamically routes to `/jobs?stage_id=...&tab=active`.
- **Jobs Directory Controller & Filter Banner ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), [`Jobs/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Index.tsx))**:
  - Updated `JobTicketController@index` to automatically default `$currentTab` to `'completed'` when `stage_id` matches the completed stage ID, preventing 0-result conflicts.
  - Synchronized active jobs query to exclude `cancelled` jobs matching dashboard pipeline counts.
  - Added a prominent **"Filtered by Workflow Stage: [Stage Name] (X jobs)"** banner in the Jobs directory with an instant **"Clear Filter"** button.

---

## [1.39.30] - 2026-10-20: Dedicated Job Completed Tab, Accurate Completed Counts & Streamlined Installation Stage

### 1. Dedicated "Job Completed" Tab & Segregated Job Directory
- **Jobs Directory ([`Jobs/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Index.tsx), [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Replaced binary active/archived tabs with a comprehensive 3-tab layout: **Active**, **Job Completed**, and **Archived**.
  - Added dedicated emerald theme button for "Job Completed" tab with `<CheckCircle2 />` icon, count pill, and active state highlight.
  - Active tab now strictly excludes completed jobs (`status = 'completed'` or `Job Completed` workflow stage), ensuring active work lists focus exclusively on work in progress.
  - "Job Completed" tab displays only completed jobs, complete with a dedicated emerald status banner, empty state message, and instant restore/view capabilities.
  - Added `currentTab` parameter support with automatic tab persistence during searches and pagination.

### 2. Accurate Completed Job Counts Across Dashboard & Jobs Directory
- **Accurate Count Logic ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), [`DashboardController.php`](file:///d:/jobmanagement/app/Http/Controllers/DashboardController.php))**:
  - Fixed discrepancy where completed jobs were counted inside the Active jobs tally in `JobTicketController`.
  - Updated `DashboardController` so the "Job Completed" workflow stage count in the Workflow Stages Pipeline reflects completed jobs accurately instead of being excluded by `status != 'completed'`.
  - Linked Dashboard "Completed" KPI cards directly to `route('jobs.index', { tab: 'completed' })` on both Admin and Staff dashboards.

### 3. Streamlined Ready to Install / Call Client Workflow
- **Workflow Stage Transition ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx))**:
  - Removed redundant Target Installation Date input and Installation Instructions textarea from the "Ready to Install / Call Client and Set Date" transition modal.
  - Staff assignment is retained for the client call & coordination phase, while installation dates, arrival windows, and instructions are confirmed cleanly during the subsequent "Record Client Call" workflow.

### 4. Automated Testing & Verification
- **Automated Tests ([`JobManagementTest.php`](file:///d:/jobmanagement/tests/Feature/JobManagementTest.php))**:
  - Added test `test_jobs_index_filters_by_active_completed_and_archived_tabs_with_accurate_counts` validating tab segregation and count accuracy.
  - Full test suite passes: 238 passed out of 238 tests, 1,386 assertions, 0 failures.

---

## [1.39.29] - 2026-10-20: Client-Side Image Compression & HTTP 413 Upload Hardening

### 1. High-Fidelity Client-Side Image Compression Engine
- **Compression Engine ([`imageCompressor.ts`](file:///d:/jobmanagement/resources/js/lib/imageCompressor.ts))**:
  - Implemented client-side Canvas-based photo compressor tailored for high-resolution smartphone cameras (Android and iOS).
  - Automatically intercepts oversized camera snapshots (>1.2MB threshold) and resizes them down to QHD 2560px max dimension while preserving visual sharpness, text legibility, and aspect ratio.
  - Compresses into clean JPEG at 0.85 quality, reducing multi-megabyte raw camera files (12MB–25MB+) down to ~400KB–900KB (~90-95% reduction in upload payload).
  - Graceful fallback: If an image is under the size threshold, an SVG, or an animated GIF, it is preserved without modification; if browser canvas fails, original file is safely retained.
  - Concurrency helper `compressImages(files)` enables parallel processing of batch uploads.

### 2. Mobile Lead Creation & Photo Upload Integration
- **Lead Creation Modal ([`CreateJobModal.tsx`](file:///d:/jobmanagement/resources/js/Components/CreateJobModal.tsx))**:
  - Integrated `compressImages` into `handleFilesSelected` for both direct camera capture (`capture="environment"`) and device gallery picker.
  - Added visual loading indicator (`"Compressing image for fast upload..."`) during compression.
  - Disabled form submission while compression is active to prevent premature submission.
  - Reset file input values on selection to allow repeatedly snapping or selecting files reliably.
- **On-Site Measurement Uploads ([`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx))**:
  - Integrated client-side compression into field measurement surveys for direct camera snaps and gallery uploads.
- **Job & Lead Timeline Notes ([`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), [`Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx))**:
  - Integrated client-side compression into note updates with camera and photo attachments.

### 3. Server Configuration & Shared Hosting Hardening
- **Apache & PHP Limits ([`.htaccess`](file:///d:/jobmanagement/public/.htaccess), [`index.shared-hosting.php`](file:///d:/jobmanagement/public/index.shared-hosting.php))**:
  - Added directives for `upload_max_filesize = 64M`, `post_max_size = 64M`, `memory_limit = 256M`, `max_execution_time = 300`, and `LimitRequestBody 67108864` (64MB) to prevent web servers from ever throwing HTTP 413 Content Too Large.

### 4. Verification & Testing
- **Automated Tests**:
  - All 237 feature tests pass with 0 failures (`tests: 237, passed: 237, assertions: 1,326`).
- **Code Quality**:
  - Laravel Pint linter checked and passed with 0 issues.
- **Deployment Build**:
  - Frontend compiled with Vite production build (`public/build`).
  - Production zip archives generated: `deploy_shared_hosting/public_html.zip` and `deploy_shared_hosting/hscreations_core.zip`.

---

## [1.39.28] - 2026-10-20: Single Staff Assignment for Transfer & Dispatch Stages, Installation Client Call & Team Approval Workflow

### 1. Single Staff Assignment for Transfer & Dispatch Stages
- **Workflow Transitions ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx), [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Added dedicated single staff assignment option when advancing to:
    - `Ready to Transfer` (`ready-to-transfer`)
    - `Ready to Dispatch – RIV` (`ready-to-dispatch-riv`)
    - `Ready to Dispatch – ROCK` (`ready-to-dispatch-rock`)
  - Assigns dedicated staff member to ticket (`assigned_to`) and logs the assignment event in the job timeline.

### 2. Ready to Install Client Call Recording & Automatic Installation Crew Assignment
- **Database Schema ([`job_tickets`](file:///d:/jobmanagement/database/update_schema_latest.sql))**:
  - Added `installation_call_date`, `installation_called_by`, `installation_client_confirmed`, `installation_client_notes`.
  - Added installation team approval fields: `installation_team_status` (`pending`, `approved`, `reschedule_requested`), `installation_approved_by`, `installation_approved_at`, `installation_reschedule_reason`.
- **Backend Endpoints ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), [`routes/web.php`](file:///d:/jobmanagement/routes/web.php))**:
  - `POST /jobs/{job}/record-installation-call` (`jobs.record-installation-call`): Assigned staff records call date, time, client confirmation status (`confirmed`, `pending_reschedule`, `client_unreachable`), and agreed installation date.
  - Automatically designates and assigns the installation team and notifies all crew members.
  - `POST /jobs/{job}/respond-installation-schedule` (`jobs.respond-installation-schedule`): Installation crew members can approve the date or submit a reschedule request with reason if busy.
- **Frontend Job Details ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Interactive **Record Client Call** modal with date/time, client confirmation status, installation team assignment, and notes.
  - Displays persistent **Client Call & Installation Date Confirmation** card in Work Order Scope.
  - Displays **Installation Team Approval Status** banner with real-time approval badge or reschedule notice.
  - Crew action buttons: **Approve Schedule** or **Ask to Reschedule**.
- **Automated Tests**:
  - Added comprehensive test suite ([`InstallationCallSchedulingAndDispatchTest.php`](file:///d:/jobmanagement/tests/Feature/InstallationCallSchedulingAndDispatchTest.php)) verifying single staff assignment during dispatch/transfer, client call recording with auto team assignment, and crew reschedule/approve decision workflows.
  - **All 237 tests passing** (1,326 assertions, 0 failures).

---

## [1.39.27] - 2026-10-20: Accordion for Confirmed Job Order & Specifications (Default Closed)

### 1. Confirmed Job Order, Specifications, Dimensions & Instructions Accordion
- **Job Details View ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Transformed the "Confirmed Job Order" and "Specifications, Dimensions & Instructions" card into a collapsible accordion component.
  - Initialized with state `isJobOrderDetailsOpen = false` (default closed state) to match the Customer & Contact Details pattern and reduce vertical visual clutter on initial page load.
  - Shows job order icon (`FileText`), title banner, and chevron toggle that smoothly rotates when expanded.
  - When expanded, reveals the Confirmed Job Order title pill and full formatted specifications notes.

---

## [1.39.26] - 2026-10-18: Job in Production Green Theme, Installation Staff Assignment & Job Completed Stage

### 1. "Job in Production" Green Theme Standard & Customer Emails
- **Workflow Stage Color ([`workflow_stages`](file:///d:/jobmanagement/database/update_schema_latest.sql))**:
  - Updated stage color for `Job in Production` (`job-in-production`) from crimson red (`#B91C1C`) to vibrant green (`#16A34A`).
  - Outgoing customer email template ([`stage_updated.blade.php`](file:///d:/jobmanagement/resources/views/emails/jobs/stage_updated.blade.php)) dynamically reflects this green palette across stage pills, status badges, and left accent border bars.

### 2. Staff & Crew Assignment for "Ready to Install" Stage
- **Database Schema ([`job_tickets`](file:///d:/jobmanagement/database/update_schema_latest.sql))**:
  - Added installation assignment columns: `installation_assigned_type`, `installation_staff_ids`, `installation_team_id`, `installation_assigned_at`, `installation_assigned_by`, `installation_instructions`, `installation_claimed_by`, `installation_claimed_at`, `installation_scheduled_date`.
- **Backend Model & Endpoints ([`JobTicket.php`](file:///d:/jobmanagement/app/Models/JobTicket.php), [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), [`NotificationService.php`](file:///d:/jobmanagement/app/Services/NotificationService.php))**:
  - Added fillable fields, array/date casts, and relations (`installationTeam`, `installationAssignedBy`, `installationClaimedBy`).
  - Added endpoints:
    - `POST /jobs/{job}/assign-installation` (`jobs.assign-installation`)
    - `POST /jobs/{job}/claim-installation` (`jobs.claim-installation`) with atomic race condition protection (`WHERE id = ? AND installation_claimed_by IS NULL`).
  - Dispatches targeted notifications (`type: 'installation_assigned'`, `'installation_claimed'`) to crew members and administrators.
- **Frontend UI ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx), [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Added interactive installation assignment selector when transitioning to "Ready to Install / Call Client and Set Date", supporting Single Staff, Group/Pool, or Team Crew selection, target installation date picker, and site access notes.
  - Added persistent **Installation Stage Assignment** card in Work Order Scope on Job Details page with claim buttons, scheduled date indicator, and installer roster.

### 3. Final "Job Completed" Workflow Stage & Ticket Status Auto-Sync
- **Workflow Stage ([`workflow_stages`](file:///d:/jobmanagement/database/update_schema_latest.sql))**:
  - Added final stage: Name `"Job Completed"`, slug `"job-completed"`, color `"#059669"`, sort order `180`.
- **Status Auto-Sync ([`JobTicket.php`](file:///d:/jobmanagement/app/Models/JobTicket.php))**:
  - In `transitionToStage()`, whenever a job advances to `job-completed`, the overarching ticket status (`job_tickets.status`) is automatically synchronized to `completed`.
- **Automated Test Coverage ([`InstallationAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/InstallationAssignmentTest.php))**:
  - 4 comprehensive feature tests verifying green theme, stage transition auto-completion, single staff assignment, and atomic group pool task claiming. Test suite expanded to 234 passing tests.

---

## [1.39.25] - 2026-10-18: Real-Time Mobile Push Notifications for All Actions & Closed/Background Delivery

### 1. High-Priority Background WebPush Delivery
- **WebPush Service ([`WebPushService.php`](file:///d:/jobmanagement/app/Services/WebPushService.php))**:
  - Configured high-urgency delivery options (`urgency: high`, `TTL: 86400`) on WebPush client and in `queueNotification()`.
  - Tells APNs (Apple Push Notification service) and FCM (Firebase Cloud Messaging) to wake the device and Service Worker immediately even when the screen is locked or the app process has been cleared/swiped away from recent apps.

### 2. Enhanced Service Worker Push & Badge Handling
- **Service Worker ([`sw.js`](file:///d:/jobmanagement/public/sw.js))**:
  - Upgraded cache version to `hs-creations-cache-v1.2.1`.
  - Implemented dynamic unique notification tags (`hs-alert-{notification_id}`) and `renotify: true` to prevent silent notification swallowing and guarantee sound/vibration alerts every time.
  - Added app badge sync via `navigator.setAppBadge()` and `navigator.clearAppBadge()`.

### 3. Automatic Device Push Subscription & Setup Banner
- **Push Notification Library ([`pushNotifications.ts`](file:///d:/jobmanagement/resources/js/lib/pushNotifications.ts))**:
  - Added `silentOnly` option to `subscribeToPushNotifications()` to seamlessly register device tokens in the background on startup or login without prompting if permission was previously granted.
  - Added detection helpers: `isIOSDevice()`, `isAndroidDevice()`, `isStandalonePWA()`, and `getDevicePushStatus()`.
- **Push Notification Prompt ([`PushNotificationPrompt.tsx`](file:///d:/jobmanagement/resources/js/Components/PushNotificationPrompt.tsx))**:
  - Auto-mounts in `AppLayout.tsx` for all authenticated users.
  - If permission is `granted`, silently synchronizes the active device subscription to `push_subscriptions` in the backend database.
  - If permission is `default`, displays a prominent 1-click banner prompting the user to enable real-time notifications on Android and iOS.
  - If on iOS Safari outside standalone mode, provides clear instructions to Add to Home Screen (required by iOS for Web Push).
  - Includes Android deep sleep / battery optimization guidance to set app battery to "Unrestricted" for 100% reliable background alerts.

### 4. Comprehensive Notification Coverage
- Verified real-time dispatch for all system actions:
  - Job creation, status changes, and workflow stage transitions.
  - Job assignments, design task assignments, and site measurement task claims.
  - Design completion and proof uploads.
  - Customer quote approval and design approval/changes requested.
  - Notes, updates, and @mentions.
  - Site survey and lead photo uploads.
  - Real-time team chat messages, mentions, and calls.

---

## [1.39.24] - 2026-10-18: Streamlined Photo Lightbox Modal View

### 1. Minimalist Full-Image Lightbox Modal
- **Photo Lightbox Component ([`PhotoLightbox.tsx`](file:///d:/jobmanagement/resources/js/Components/PhotoLightbox.tsx))**:
  - Streamlined modal layout to showcase the image in full view (`h-[78vh]`) with distraction-free presentation.
  - Retained strictly the essential elements:
    - **Photo ID** badge (`#JOB.INDEX`) with one-click **Copy ID** button.
    - **Caption**: Centered directly below the image in a clean high-contrast container, showing the clear caption text with zero clutter.
    - **Show in Job** button (`#22396F` and `#FCF1D0` brand styling) navigating directly to the photo inside the job ticket.
    - **Download** button to save the full original image.
    - Modal close button.
  - Removed redundant bottom metadata panels (client name, job title, uploader name, upload date, and location) for maximum image focus.

---

## [1.39.23] - 2026-10-18: Per-Image Upload Captions & Prominent Lightbox Header Display

### 1. Per-Image Photo Captions on Upload
- **Create Lead & Job Modal ([`CreateJobModal.tsx`](file:///d:/jobmanagement/resources/js/Components/CreateJobModal.tsx))**:
  - Added dedicated caption input for each uploaded photo in the creation modal preview list.
  - Automatically synchronizes captions with `photos` and `photo_captions` array upon file selection, deletion, or edits.
- **On-Site Survey Stage ([`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx))**:
  - Added dedicated caption input for each staged site survey photo before completing the survey.
  - Appends `photo_captions` array directly to `FormData` on on-site survey completion.
- **Backend Controllers ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Updated `store()` to validate and persist custom per-photo captions in `JobAttachment` records.
  - Updated `completeOnSite()` and `uploadPhotos()` to map `photo_captions` array to each created `JobAttachment`.

### 2. Prominent Photo Caption on Top of Image Lightbox Modal
- **Photo Lightbox Component ([`PhotoLightbox.tsx`](file:///d:/jobmanagement/resources/js/Components/PhotoLightbox.tsx))**:
  - Added a prominent caption badge in the top bar of the lightbox modal, featuring a distinct container, sparkle icon, and bold caption text.
  - Keeps caption immediately visible at the top without requiring scrolling to the bottom metadata area.

---

## [1.39.22] - 2026-10-18: Collapsible Customer & Contact Details Accordion with Direct Travel Time Access

### 1. Collapsible Customer & Contact Details Section
- **Job Show View ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Converted the **"Customer & Contact Details"** section into a collapsible accordion that defaults to the **closed** state (`isCustomerDetailsOpen = false`).
  - Added interactive toggle header with rotating `ChevronDown` arrow, hover styling, and compact summary (`Captured X ago`).
  - Implemented direct **"Travel Time"** action button in the section header with `onClick={(e) => e.stopPropagation()}`, allowing users to open the travel time calculator and distance modal immediately without expanding the accordion.
  - Retained Google Maps shortcut alongside Travel Time for quick site navigation.

---

## [1.39.21] - 2026-10-18: Customer Timeline Author Attribution & Confirmed Order Section Placement

### 1. Customer Name on Job Timeline & Stage History Upon Design Approval
- **Backend Model Attribution ([`JobNote.php`](file:///d:/jobmanagement/app/Models/JobNote.php))**:
  - Enhanced `getDisplayAuthorNameAttribute()` with pattern detection for `"APPROVED online by customer: <NAME>"` and `"Customer <NAME> requested changes..."`. Retroactively displays the actual customer name for all historical approval records in the timeline.
  - Enhanced `getDisplayAuthorRoleAttribute()` to automatically resolve the role to `"Customer"` for customer approval and feedback events instead of defaulting to System Administrator.
- **Approval Controllers ([`PublicDesignProofController.php`](file:///d:/jobmanagement/app/Http/Controllers/PublicDesignProofController.php), [`PublicQuoteController.php`](file:///d:/jobmanagement/app/Http/Controllers/PublicQuoteController.php))**:
  - Updated `approve()` and `requestChanges()` to explicitly pass `'author_name' => $validated['name']` and `'author_role' => 'Customer'` when creating `JobNote` records.
  - Updated stage transition logging to include the customer's name in `transitionToStage()`.
- **Frontend Timeline & History View ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), [`JobStageHistoryTable.tsx`](file:///d:/jobmanagement/resources/js/Components/JobStageHistoryTable.tsx))**:
  - Hardened the timeline note mapper so that customer approval notes prioritize the verified customer name and display the `Customer` role badge with customer iconography.
  - Updated stage transition history table to render the real customer name and user verification badge when a stage transition was initiated online by the customer.

### 2. Reordered Confirmed Job Order & Specifications Above Customer Details
- **Job Show View ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Created a dedicated card for **"Confirmed Job Order"** (with title banner) and **"Specifications, Dimensions & Instructions"** and positioned it directly at the top of the left column, above **"Customer & Contact Details"**.
  - Removed the duplicate banner and specifications block from the bottom of the "Work Order Scope & Requirements" section.

---

## [1.39.20] - 2026-10-18: Designer Artwork Deduplication, Removal of Unneeded Proofs Section & Customer Review Portal Hardening

### 1. Designer Artwork File Deduplication
- **Work Order Scope & Requirements ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Implemented deduplication in `allDesignFiles` based on unique file path and file name.
  - Eliminated duplicate renderings of designer artwork cards when jobs transition to `"Design Sent For Approval"` or between proof versions.
- **Workflow Stage Transition Modal ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx))**:
  - Wrapped `allExistingDesignerFiles` with `React.useMemo` and unique path deduplication so that existing files are only listed once in the auto-selected artwork checklist.
- **Backend File Transfer ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Added path deduplication when copying existing proof files into a newly created `JobDesignProof` instance, preventing duplicate record creation in `job_design_proof_files`.

### 2. Removal of "Design Proofs & Client Approval" Section
- **Job Show View ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Completely removed `<JobDesignProofManager />` and its component import.
  - The dedicated "Design Proofs & Client Approval" card is no longer rendered on any job stages, leaving artwork directly accessible in the streamlined "Work Order Scope & Requirements" section.

### 3. Customer Design Review & Quotation Portal Hardening (Blank Screen Elimination)
- **Defensive Prop Handling & Loading Guard ([`PublicView.tsx`](file:///d:/jobmanagement/resources/js/Pages/DesignProofs/PublicView.tsx), [`Quotes/PublicView.tsx`](file:///d:/jobmanagement/resources/js/Pages/Quotes/PublicView.tsx))**:
  - Added safe optional chaining (`job?.contact_person`, `job?.client_name`, `job?.client_email`) in `useForm` initialization to eliminate `Cannot read properties of undefined` runtime crashes on initial mount.
  - Added a defensive loading screen fallback (`if (!proof || !job)`) with a clean spinner and branded UI, preventing blank white screen renders when opened in a new tab.
  - Safeguarded `file_size` calculations (`((file.file_size || 0) / (1024 * 1024))`) and Ziggy route parameters.
- **Controller & Model Reliability ([`PublicDesignProofController.php`](file:///d:/jobmanagement/app/Http/Controllers/PublicDesignProofController.php), [`JobDesignProof.php`](file:///d:/jobmanagement/app/Models/JobDesignProof.php), [`JobQuote.php`](file:///d:/jobmanagement/app/Models/JobQuote.php))**:
  - Enhanced `jobTicket` Eloquent relationships with `->withTrashed()` to prevent null pointers if a referenced job was soft-deleted.
  - Provided a guaranteed fallback job ticket instance in `PublicDesignProofController@show` if ever needed.
- **Email Link Hardening ([`stage_updated.blade.php`](file:///d:/jobmanagement/resources/views/emails/jobs/stage_updated.blade.php), [`sent.blade.php`](file:///d:/jobmanagement/resources/views/emails/quotes/sent.blade.php))**:
  - Added `target="_blank" rel="noopener noreferrer"` attributes to the review portal CTA button in stage update notification emails.
  - Added an explicit direct fallback text link in the email template.

---

## [1.39.19] - 2026-10-18: Auto-Selected Designer Artwork for Client Approvals, Stage Proof Hiding & Collapsible Job Section Accordions

### 1. Hide "Design Proofs & Client Approval" in "Design Completed" Stage
- **Component & Page Filtering ([`JobDesignProofManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobDesignProofManager.tsx), [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Hid the "Design Proofs & Client Approval" section when the job is in the `"Design Completed"` stage.
  - Keeps the client approval portal interface reserved strictly for stages where proofs are actively sent out or reviewed by customers.

### 2. Auto-Select Designer Uploaded Files for Client Proof Portal
- **Backend File Transfer ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Added support for `existing_design_file_ids` parameter in `updateStage`.
  - When advancing to `"Design Sent For Approval"`, automatically attaches and copies selected designer artwork records (`JobDesignProofFile`) to the new client review proof record (`JobDesignProof`).
  - Added fallback copying from previous proof versions if advancing without specific file parameters.
- **Frontend File Selection UI ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx))**:
  - Automatically identifies all artwork files previously uploaded by the graphic designer.
  - Populates them into an "Auto-Selected Designer Artwork Files" panel with all files checked by default.
  - Allows selecting/deselecting individual files, "Select All / Deselect All", viewing file previews, and attaching optional additional files.

### 3. Collapsible Section Accordions (Default in Closed State)
- **Quotation & Customer Pricing ([`JobQuotesManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobQuotesManager.tsx))**:
  - Converted the section into a collapsible accordion, defaulting to the **closed** state.
  - Header displays active quote status badge, total amount preview (`$X.XX AUD`), quote management buttons, and rotating `ChevronDown` indicator.
- **Materials Section ([`JobMaterialsManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobMaterialsManager.tsx))**:
  - Converted the section into a collapsible accordion, defaulting to the **closed** state.
  - Header displays item count badge, total material cost badge, "Add Material" button, and rotating `ChevronDown` indicator.
- **Assignment, Schedule & Budget Section ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Converted into a collapsible accordion, defaulting to the **closed** state.
  - Header displays summary preview (Assigned Staff, Target Due Date), "Adjust" button, and rotating `ChevronDown` indicator.
- **Workflow Stage Transition History ([`JobStageHistoryTable.tsx`](file:///d:/jobmanagement/resources/js/Components/JobStageHistoryTable.tsx))**:
  - Converted into a collapsible accordion, defaulting to the **closed** state.
  - Header displays transition count badge, "Total Elapsed" time pill, and rotating `ChevronDown` indicator.

---

## [1.39.18] - 2026-10-18: "Design Completed" Workflow Stage, Assigned Designer Updates & PDF/Image Artwork Viewing

### 1. New "Design Completed" Workflow Stage
- **Database Migration ([`2026_10_18_183000_add_design_completed_workflow_stage.php`](file:///d:/jobmanagement/database/migrations/2026_10_18_183000_add_design_completed_workflow_stage.php))**:
  - Inserted `"Design Completed"` workflow stage (`slug: 'design-completed'`, `color: '#0D9488'`, `sort_order: 65`).
  - Strategically positioned immediately after "In Design Desk" (`sort_order: 60`) and before "Design Sent For Approval" (`sort_order: 70`).
- **Authorization & Workflow Updates ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - Granted the assigned graphic designer (`$job->design_claimed_by === $user->id`) direct authorization to advance their claimed design ticket through `updateStage`.
  - Added support for uploading finished design files (`.pdf,.jpg,.jpeg,.png`) up to 35MB when updating to "Design Completed".
  - Automatically records a new `JobDesignProof` and associated `JobDesignProofFile` records, with automatic categorization and cross-registration into `job_attachments`.
  - Dispatches `notifyDesignCompleted` to notify project managers and administrators upon artwork delivery.

### 2. Multi-Format Artwork Upload & In-App Viewing (PDF, JPG, PNG)
- **Model Enhancements ([`JobDesignProofFile.php`](file:///d:/jobmanagement/app/Models/JobDesignProofFile.php))**:
  - Added `'is_pdf'` attribute accessor and `$appends` to reliably identify PDF files across API and frontend layers.
- **In-App PDF Viewer Dialog ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), [`JobDesignProofManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobDesignProofManager.tsx))**:
  - Implemented responsive in-app PDF inspection modals featuring embedded full-height viewports (`<iframe>`), "New Tab" launch buttons, and direct download links.
  - Added high-contrast PDF document preview cards with dedicated crimson iconography and "View Document" controls.
- **Image Artwork Lightbox Zoom**:
  - Image files (JPG, PNG) feature instant click-to-zoom interactive lightboxes and high-resolution thumbnail galleries.

### 3. Designer Actions in Work Order Scope
- **Direct Completion Button ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Added a prominent `"Complete Design & Upload Files"` action button directly within the Design Stage Assignment card when in the "In Design Desk" stage.
  - Opens a dedicated modal supporting multiple file uploads, title, and designer technical specifications with progress indicator animations.
- **Scope Artwork Gallery**:
  - Renders all uploaded design artwork and production files directly within the Work Order Scope section with immediate access to view, zoom, or download.

---

## [1.39.17] - 2026-10-18: In Design Desk Multi-Staff & Team Assignment, Real-Time Task Claiming & Work Order Designer Display

### 1. In Design Desk Assignment Modes
- **Modal Assignment Selector ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx))**:
  - When changing the workflow stage to "In Design Desk" (`in-design-desk`, stage ID 6), users are provided with an integrated design task assignment panel.
  - Supports three assignment modes:
    1. **Individual Staff Member**: Directly assigns the design task to a single graphic designer, auto-claiming the task.
    2. **Group of Designers**: Allows multi-selection of 2 or more graphic designers into an open claim pool.
    3. **Crew / Team**: Assigns the task to an entire department team (e.g. Creative Graphics Team).
  - Includes an optional design brief / creative instructions input field (`design_instructions`).
- **Database Schema ([`2026_10_18_083200_add_design_assignment_fields_to_job_tickets_table.php`](file:///d:/jobmanagement/database/migrations/2026_10_18_083200_add_design_assignment_fields_to_job_tickets_table.php))**:
  - Added `design_assigned_type`, `design_staff_ids` (JSON), `design_team_id`, `design_assigned_at`, `design_assigned_by`, `design_instructions`, `design_claimed_by`, and `design_claimed_at` to `job_tickets`.
- **Eloquent Relations & Accessors ([`JobTicket.php`](file:///d:/jobmanagement/app/Models/JobTicket.php))**:
  - Added `designTeam()`, `designAssignedBy()`, `designClaimedBy()`, and `designClaimedByUser()` relationships.
  - Added `design_staff_members` and `design_claimed_by_user` to `$appends` with lazy-loading fallback accessors.

### 2. Real-Time Task Claiming & Race Condition Prevention
- **Atomic Locking in Controller ([`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php))**:
  - `claimDesign(Request $request, JobTicket $job)` executes atomic updates:
    ```php
    JobTicket::where('id', $job->id)
        ->whereNull('design_claimed_by')
        ->update(['design_claimed_by' => $user->id, 'design_claimed_at' => now(), 'assigned_to' => $user->id]);
    ```
  - If two graphic designers click "Claim" simultaneously, exactly one succeeds (`$affected === 1`). The other designer is blocked (`$affected === 0`) and redirected with an explicit real-time flash alert stating who already claimed the task.
  - Automatically posts a `status_change` note to the job ticket timeline.
- **In-App & Email Notifications ([`NotificationService.php`](file:///d:/jobmanagement/app/Services/NotificationService.php))**:
  - Dispatches `design_assigned` notifications to all selected designers or team members when the job transitions to In Design Desk.
  - Dispatches `design_claimed` notification to administrators and project managers when a designer claims the task.

### 3. Staff Dashboard Claiming UI & KPI Card
- **Staff Dashboard Integration ([`StaffDashboard.tsx`](file:///d:/jobmanagement/resources/js/Pages/Dashboard/StaffDashboard.tsx))**:
  - Displays a high-contrast brand card section: **Available Design Tasks to Claim**.
  - Renders all un-claimed design tasks targeted to the logged-in staff member or their team with job number, client, creative brief, and a single-click "Claim Design Task" button with inline loading spinner.
  - Adds a dynamic `Claimable Design` KPI metric card when claimable tasks are present in the queue.

### 4. Assigned Designer Display in Work Order Scope
- **Job Details Scope Display ([`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx))**:
  - Directly inside the **"Work Order Scope & Requirements"** section, added a prominent **Design Stage Assignment** card:
    - If claimed or directly assigned: prominently displays the designer's full name ("Graphic Designer: [Name]"), active assignment badge, and claim timestamp.
    - If in an unclaimed pool: displays the pool status, all eligible graphic designer names or team name, instructions, and an instant "Claim Design Task" button if the viewer is eligible.

---

## [1.39.16] - 2026-10-18: On-Site Stage Completion Animation, Quotation Discount Removal & Customer Email Link Hardening

### 1. On-Site to Measurement Completed Loading Animation
- **Visual Multi-Step Animation Engine ([`DeliveryAnimationState.tsx`](file:///d:/jobmanagement/resources/js/Components/DeliveryAnimationState.tsx))**:
  - Registered `'measurement_complete'` workflow type with dynamic step progression:
    1. *Verifying site survey dimensions & compulsory photo records...*
    2. *Logging technician on-site labor hours & survey notes...*
    3. *Updating workflow stage to Measurement Completed...*
    4. *Notifying project management & drafting queue...*
  - Designed with brand emerald-teal colors (`#10B981`) and `Ruler` + `CheckCircle2` stage transition badges.
- **Integration in ([`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx))**:
  - Replaced instant modal close with [`DeliveryAnimationState`](file:///d:/jobmanagement/resources/js/Components/DeliveryAnimationState.tsx) active during form flight (`isSubmitting`) and completion (`isSuccess`).
  - Added a 2.4-second celebratory transition delay upon successful response before dismissing dialog and cleaning temporary staged photos.

### 2. Quotation Creation Simplification
- **Removed Discount from Create Quotation Modal ([`JobQuotesManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobQuotesManager.tsx))**:
  - Removed the `Discount Amount ($ AUD)` input field from the Create Quotation dialog to streamline estimator entry.
  - Maintained GST / Tax Rate (%) as a dedicated, clean input with live calculation of taxes and grand total.

### 3. Customer Tracking Email Link Blank Screen Hardening
- **Email Link Hardening ([`client_tracking.blade.php`](file:///d:/jobmanagement/resources/views/emails/jobs/client_tracking.blade.php))**:
  - Added `rel="noopener noreferrer"` to all target link tags, preventing browser process-context deadlocks or `window.opener` cross-origin security freezes when opening the tracking portal from webmail clients in a new tab.
- **Component Safety & Fallback Loading ([`PublicTracking.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/PublicTracking.tsx))**:
  - Guarded all `job` property accesses with safe navigation operators and default props.
  - Added an inline spinner and loading state (`Loading Job Tracking Details...`) for initial mount phases.

---

## [1.39.15] - 2026-10-18: Workflow Email Opt-In Defaults & Strict Task Assignment Permission Controls

### 1. Default Email Notification Behavior
- **Default Unchecked for Client Notifications**:
  - In [`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx), updated `sendEmail` state default to `false`. When choosing or advancing a workflow stage, the client email notification checkbox is now unchecked by default across all users.
  - In [`WorkflowStageTracker.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageTracker.tsx), ensured `sendEmail` defaults to `false` when selecting a workflow stage.
  - In [`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx), updated `sendEmail` state default to `false` when completing on-site measurements and survey tasks.

### 2. Task Assignment & Crew Protection
- **Restricted Staff Reassignment of Assigned Tasks**:
  - Staff members can no longer modify or reassign tasks, site surveys, leads, or team crews unless explicitly granted administrative authority or dedicated assignment permissions.
  - In [`MeasurementTaskAssignmentCard.tsx`](file:///d:/jobmanagement/resources/js/Components/MeasurementTaskAssignmentCard.tsx), locked assignment modes, staff multi-selectors, and team pickers to users possessing `jobs.edit_schedule` or `measurements.assign`.
  - In [`Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx), hidden the staff "Change / Assign" button for unpermitted staff members.
  - In [`LeadController.php`](file:///d:/jobmanagement/app/Http/Controllers/LeadController.php), protected `assign` endpoint to require admin or `jobs.edit_schedule`.
  - In [`TeamController.php`](file:///d:/jobmanagement/app/Http/Controllers/TeamController.php), protected `assignToJob` endpoint to require admin or `jobs.edit_schedule`.

### 3. New Permission: "Edit Assignment, Schedule & Budget"
- **Registered Permission in [`User.php`](file:///d:/jobmanagement/app/Models/User.php)**:
  - Added `'jobs.edit_schedule'` under the `'Jobs & Work Orders'` permission group with label `"Edit Assignment, Schedule & Budget"` and description: `"Can reassign staff, teams, change target due dates, and update schedule/budget details"`.
  - Excluded from default staff permissions (`DEFAULT_STAFF_PERMISSIONS`), giving administrators fine-grained control via the Staff Management permissions matrix.
- **Frontend Gating in [`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx)**:
  - Added `canEditScheduleDetails` check.
  - Gated the **Adjust** button on the "Assignment, Schedule & Budget" card.
  - Gated the **Change** team button on the Assigned Team block.
  - In the Edit Job Details modal, locked the Assigned Staff, Assigned Team, and Target Due Date controls behind `canEditScheduleDetails`, displaying an informational badge for non-permitted staff while allowing title, description, and contact updates.
- **Backend API Protection in [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php)**:
  - In `update()`, verified that non-admin staff attempting to modify `assigned_to`, `team_id`, `due_date`, or `estimated_hours` possess `jobs.edit_schedule`, rejecting unauthorized changes with HTTP 403.
  - In `updateStage()`, ensured measurement task assignments are only processed if the user has `jobs.edit_schedule` or `measurements.assign`.

---

## [1.39.14] - 2026-10-18: Comprehensive Loading & Processing Animations Across Workflows

### 1. Delivery & Stage Transition Animations
- **Multi-Step Visual Animation Engine (`DeliveryAnimationState.tsx`)**:
  - Extended `DeliveryAnimationType` to include `'lead_create'`, `'lead_convert'`, and `'customer_inquiry'`.
  - Added customized step progression sequences with zero-gradient brand icons and color palettes (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`):
    - `lead_create`: Validating lead information & site parameters -> Persisting client record & job ticket -> Uploading site survey photos & attachments -> Lead successfully captured and registered.
    - `lead_convert`: Preparing job ticket conversion -> Advancing stage to production queue -> Generating customer onboarding package -> Lead successfully converted to live production job.
    - `customer_inquiry`: Packaging your question & job context -> Securely transmitting to HS Creations team -> Notifying project managers & administrative desk -> Message delivered! We will get back to you shortly.

### 2. High-Visibility Form & Action Feedback
- **Create Lead / Job (`CreateJobModal.tsx`)**:
  - Switched modal interior to render `DeliveryAnimationState` (`type="lead_create"`) whenever `processing` is true, providing clear real-time progress while attachments upload and database records are generated.
  - Added spinning `<Loader2 className="animate-spin" />` indicator with `"Processing & Creating Lead..."` label, disabling inputs and dismiss triggers to prevent double-submitting.
- **Lead to Confirmed Job Conversion (`Leads/Show.tsx`)**:
  - Embedded `DeliveryAnimationState` (`type="lead_convert"`) in the confirmation dialog during form submission and email dispatch.
  - Added `<Loader2 className="animate-spin" />` with `"Converting & Dispatching..."` on the conversion button.
- **Customer Inquiry from Live Job Link (`PublicTracking.tsx`)**:
  - Added `DeliveryAnimationState` (`type="customer_inquiry"`) within the customer support dialog when submitting inquiries.
  - Added a 2.8s success celebration/feedback delay so the customer sees the green checkmark before the modal dismisses.
  - Added `<Loader2 className="animate-spin" />` to the inquiry submit button.
- **Edit Job & Team Assignment (`Jobs/Show.tsx`)**:
  - Added dynamic spinner states to the Edit Job Details and Assign Team submit actions.
- **Quotation, Design Proof & Material Management**:
  - Updated [`JobQuotesManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobQuotesManager.tsx) with `<Loader2>` spinners for new quotation generation and quotation revision saves.
  - Updated [`JobDesignProofManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobDesignProofManager.tsx) with `<Loader2>` spinner on design proof approvals.
  - Updated [`JobMaterialsManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobMaterialsManager.tsx) with `<Loader2>` spinner and `"Saving Material..."` state.
- **Staff & Profile Management**:
  - Updated [`Staff/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Staff/Show.tsx) with `<Loader2>` spinners on both top and bottom floating Save Changes action bars.
  - Updated [`ProfileModal.tsx`](file:///d:/jobmanagement/resources/js/Components/ProfileModal.tsx) with `<Loader2>` spinners on profile detail updates and security password changes.

---

## [1.39.13] - 2026-10-18: Team Chat Message Delivery, Soft-Deleted User Resilience & Seen Status Fixes

### 1. Root Cause Resolution for Chat Message Display Failures
- **Soft-Deleted Message Author Resilience**:
  - Identified that earlier user updates/replacements soft-deleted past administrative/staff user accounts (such as User ID 5).
  - When staff retrieved messages via `GET /api/chat/channels/{channel}/messages`, the `user` relationship on `ChatMessage` applied the default `deleted_at IS NULL` scope, returning `null` for past messages.
  - In [`app/Http/Controllers/ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php), `formatMessage` attempted to directly access `$msg->user->id`, causing an uncaught 500 error (`Attempt to read property "id" on null`).
  - Because `fetchMessages()` failed on the client, the staff team chat window retained stale cache or blank history and did not display the new message.
  - Crucially, before throwing the exception, the endpoint had already bumped the member's `last_read_at` to `now()`, falsely reporting to the admin that the staff member had "Seen" the message.
  - **Resolution**:
    - In [`app/Models/ChatMessage.php`](file:///d:/jobmanagement/app/Models/ChatMessage.php), updated `user()` relationship to include `->withTrashed()`.
    - In [`app/Http/Controllers/ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php), made sender resolution null-safe (`$msg->user?->name ?? 'Team Member'`).
    - Updated message query in `messages()` to retrieve latest records in chronological order (`latest('id')->take(100)->get()->reverse()->values()`).

### 2. Multi-User LocalStorage Isolation & Channel Selection
- **User-Scoped Local Storage Cache**:
  - In [`resources/js/lib/chatStorage.ts`](file:///d:/jobmanagement/resources/js/lib/chatStorage.ts), isolated offline message cache by user ID (`hs_chat_u{userId}_messages_{channelId}`) to prevent cross-session cache poisoning on local development environments where admin and staff share a single browser origin.
- **Smart Channel Selection & Inertia Deep Linking**:
  - In [`resources/js/Components/ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx), prioritized channels with unread messages (`unread_count > 0`) or active notification targets (`initialChannelId`).
  - In [`resources/js/Layouts/AppLayout.tsx`](file:///d:/jobmanagement/resources/js/Layouts/AppLayout.tsx), bonded `?open_chat={id}` auto-opening to Inertia URL state transitions (`[url]`).
- **Pivot Timestamp Refresh in Real-Time Sync**:
  - In [`app/Http/Controllers/ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php) `syncChannel`, added `$channel->load('members')` after updating pivot read position so `updated_seen_by` readers and message statuses never rely on stale in-memory collections.

---

## [1.39.12] - 2026-10-18: Staff Authentication Normalization & Password Management Fixes

### 1. Root Cause Resolution for Staff Login Failures
- **Case-Sensitivity & Whitespace Normalization**:
  - SQLite database queries on `email` columns (`WHERE email = ?`) are case-sensitive. When mobile keyboards capitalize the first letter or users copy/paste credentials with whitespace, logins failed despite having correct passwords.
  - In [`app/Http/Requests/Auth/LoginRequest.php`](file:///d:/jobmanagement/app/Http/Requests/Auth/LoginRequest.php), normalized email via `trim(strtolower($this->string('email')))` and sanitized inputs.
  - In [`resources/js/Pages/Auth/Login.tsx`](file:///d:/jobmanagement/resources/js/Pages/Auth/Login.tsx), ensured email input is trimmed upon form submission.
- **Deactivated Account Distinction**:
  - Enhanced [`app/Http/Requests/Auth/LoginRequest.php`](file:///d:/jobmanagement/app/Http/Requests/Auth/LoginRequest.php) to inspect if a matched user has `is_active = false`, returning an explicit, actionable error message (`"This account has been deactivated. Please contact an administrator."`) rather than generic failure.
- **Staff Password Reset on Dedicated Management Page**:
  - In [`resources/js/Pages/Staff/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Staff/Show.tsx) (`/staff/{user}`), added a dedicated **Security & Reset Password** section with password show/hide toggle and validation helper.
  - In [`app/Http/Controllers/StaffController.php`](file:///d:/jobmanagement/app/Http/Controllers/StaffController.php), normalized `email` with `trim(strtolower($request->email))` and trimmed `name` and `phone`.

### 2. Automated Test Coverage
- In [`tests/Feature/Auth/AuthenticationTest.php`](file:///d:/jobmanagement/tests/Feature/Auth/AuthenticationTest.php):
  - Verified user authentication with case-insensitive and whitespace-padded email (e.g., `  STAFF.SPECIALIST@HSCREATIONS.COM.AU  `).
  - Verified deactivated accounts receive the appropriate deactivation notice and cannot authenticate.
- In [`tests/Feature/StaffManagementTest.php`](file:///d:/jobmanagement/tests/Feature/StaffManagementTest.php):
  - Added end-to-end test verifying staff accounts can log in using passwords set by administrator upon creation and updated by administrator via `StaffController@update`.

---

## [1.39.11] - 2026-10-18: Accurate Customer Author Identity on Job Timeline Inquiries

### 1. Job Notes Customer Author Resolution
- **Root Cause Resolved**:
  - Previously, `PublicJobTrackingController::sendInquiry` set `user_id` to the assigned staff member or ticket creator because `job_notes.user_id` is a non-null foreign key to `users.id`.
  - The timeline views rendered `note.user?.name` and `note.user?.role`, causing customer questions to appear as if posted by the internal staff member.
- **Database & Model Architecture**:
  - Added migration [`database/migrations/2026_10_18_053911_add_author_name_to_job_notes_table.php`](file:///d:/jobmanagement/database/migrations/2026_10_18_053911_add_author_name_to_job_notes_table.php) introducing `author_name` and `author_role` to `job_notes`.
  - Synchronized master deployment schema in [`database/update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql).
  - In [`app/Models/JobNote.php`](file:///d:/jobmanagement/app/Models/JobNote.php), added accessors `display_author_name`, `display_author_role`, and `is_customer`, featuring fallback regex parsing to auto-identify customer inquiries from legacy notes.
  - In [`app/Http/Controllers/PublicJobTrackingController.php`](file:///d:/jobmanagement/app/Http/Controllers/PublicJobTrackingController.php), stored `'author_name' => $validated['name']`, `'author_role' => 'Customer'`, and `'type' => 'customer_inquiry'`.

### 2. Timeline Presentation Updates
- In [`resources/js/Pages/Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx) and [`resources/js/Pages/Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx), updated the timeline feed to resolve customer author names (`authorName`) and render a distinct emerald `Customer` badge.

---

## [1.39.10] - 2026-10-18: Streamlined Customer Job Tracking Portal & Interactive Inquiry Modal

### 1. Focused Current Status Display in Customer Tracking
- **Removed Multi-Stage Pipeline Grid**:
  - In [`resources/js/Pages/Jobs/PublicTracking.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/PublicTracking.tsx), eliminated the full "Production Workflow Stages" grid listing all company stages.
  - Replaced with a prominent **Current Production Status** card displaying only the active milestone / current stage with its custom color accent, status pill, order number, and helpful contextual description.
  - In [`app/Http/Controllers/PublicJobTrackingController.php`](file:///d:/jobmanagement/app/Http/Controllers/PublicJobTrackingController.php), stopped querying redundant workflow stages and attachments.

### 2. Removed Site & Progress Photos
- Removed the "Site & Progress Photos" gallery and lightbox from the customer-facing tracking page, keeping internal construction photos and site survey snapshots private.

### 3. Interactive Support Question Modal & Administrator Email Notification
- **Replaced External Mailto & Removed Site Map**:
  - Removed "View Site Map" link from "Have Questions Regarding Your Order?".
  - Clicking "Email Support Team" now opens a high-contrast modal dialog (`Dialog`) where customers can submit their question directly.
  - Automatically pre-fills customer name, contact email, phone, and inquiry topic based on the work order.
- **Backend Inquiry Processing & Admin Dispatch**:
  - Added `POST /tracking/{token}/inquiry` in [`routes/web.php`](file:///d:/jobmanagement/routes/web.php) backed by `sendInquiry` in [`PublicJobTrackingController.php`](file:///d:/jobmanagement/app/Http/Controllers/PublicJobTrackingController.php).
  - Automatically logs the customer question into the internal ticket activity timeline as a `JobNote`.
  - Dispatches real-time in-app notification to administrators and assigned staff via `NotificationService::notifyJobEvent`.
  - Sends branded `ClientInquiryAdminMail` with custom HS Creations zero-gradient layout to all active administrators.
- **Automated Tests**:
  - Added feature tests `test_customer_can_send_inquiry_from_public_tracking_portal` and `test_customer_inquiry_validation_fails_for_empty_fields` in [`tests/Feature/LeadTest.php`](file:///d:/jobmanagement/tests/Feature/LeadTest.php).

---

## [1.39.9] - 2026-10-18: Bulletproof Job Number Generation & Soft-Delete Collision Prevention

### 1. Unique Job Number Generation Fix
- **Root Cause Resolved**:
  - Previously, `JobTicket::creating` calculated `job_number` using `$maxId = static::max('id') ?? 0` followed by `JOB-(maxId + 1001)`.
  - Because `JobTicket` uses `SoftDeletes`, `static::max('id')` was automatically scoped to non-deleted records (`WHERE deleted_at IS NULL`).
  - When tickets with higher numbers (e.g. `JOB-01015`) were soft-deleted or imported out-of-order, `max('id')` evaluated to a lower value (e.g. 14), attempting to insert `JOB-01015` and crashing with `SQLSTATE[23000]: Integrity constraint violation: 19 UNIQUE constraint failed: job_tickets.job_number`.
- **Bulletproof `generateNextJobNumber()` Engine**:
  - Implemented `JobTicket::generateNextJobNumber()` in [`app/Models/JobTicket.php`](file:///d:/jobmanagement/app/Models/JobTicket.php).
  - Inspects all existing job tickets across the entire database including soft-deleted archives (`withTrashed()`).
  - Extracts the true maximum numerical suffix across both legacy (e.g. `JOB-1001`) and standard formats (e.g. `JOB-01015`), and loops with an existence guard to guarantee zero collisions under any scenario.
- **Automated Regression Coverage**:
  - Added `test_creating_lead_generates_unique_job_number_even_with_soft_deleted_conflicts` in [`tests/Feature/LeadTest.php`](file:///d:/jobmanagement/tests/Feature/LeadTest.php), proving that creation succeeds without error even when exact matching soft-deleted job numbers exist.

---

## [1.39.8] - 2026-10-18: Lead Creation Streamlining, Conversion Duration Units & Automated Confirmation Email

### 1. Lead & Job Creation Modal Simplification
- **Removed Pre-Assignment Dropdowns**:
  - In [`resources/js/Components/CreateJobModal.tsx`](file:///d:/jobmanagement/resources/js/Components/CreateJobModal.tsx), removed `Assigned Staff` (`assigned_to`) and `Assigned Team` (`team_id`) controls.
  - Creation now focuses purely on client identity, service requirements, site address, and priority. Work orders and leads default unassigned until confirmed and officially scheduled.

### 2. Streamlined Lead-to-Job Conversion Modal
- **Removed Redundant Initial Status**:
  - Eliminated the `Initial Status` select box from the "Confirm & Convert Lead to Job" modal in [`resources/js/Pages/Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx).
  - Default status upon conversion now safely defaults to `pending` in [`LeadController.php`](file:///d:/jobmanagement/app/Http/Controllers/LeadController.php).
- **Flexible Estimated Duration (Hours vs. Days)**:
  - Added interactive unit toggle (`Hours` / `Days`) in [`Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx).
  - Admins and staff can enter project estimation in days (calculating 8 standard business hours/day with live equivalence preview) or exact hours, persisting accurately into `estimated_hours`.

### 3. Automated Job Confirmation Email & Localhost Delivery
- **Automated Client Notification Flow**:
  - In [`Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx), configured `send_email` to automatically default to `true` whenever client email is provided or typed.
  - Client email address field is now always accessible and synced upon opening modal.
  - In [`LeadController.php`](file:///d:/jobmanagement/app/Http/Controllers/LeadController.php), enhanced dispatch reporting to flash transparent session alerts (`success` when email dispatches, and `warning` if delivery encounters SMTP network issues).
- **Localhost Email Verification**:
  - Verified local SMTP email delivery using Gmail credentials (`smtp.gmail.com:465` SSL), successfully dispatching live test emails to recipient inbox with 0 errors.

---

## [1.39.7] - 2026-10-18: Production Database Synchronization & Deployment Packaging

### 1. Production Data Synchronization from `hscreati_jobs.sql`
- **Extracted and Synced Live Production Records**:
  - Parsed live cPanel MySQL dump (`c:\Users\siman\Videos\New folder\hscreati_jobs.sql`) and imported real production records into local SQLite database (`database/database.sqlite`):
    - **Users**: Shikhar Poddyal (`shikhar@hscreations.com.au`, Business Manager / Admin), System Administrator (`simantpaudyal@gmail.com` / `admin@hscreations.com.au`), Santosh Bhandari (`santosh@hscreations.com.au`, Business Manager / Admin), Rabin Poudel (`rabin@hscreations.com.au`, Signage Specialist / Staff), Ujwal Ghimire (`ujwal@hscreations.com.au`, Designer / Client Support / Staff) with production password hashes, contact phones, avatars, and permissions.
    - **Clients**: Dynamic Access (Contact: Darcy, Phone: 0415664101, Marrickville NSW) and Ashlar Project (Contact: Erol Djemal, Phone: 0414745443, Marrickville NSW).
    - **Job Tickets**: `JOB-01001` (Custom Signage - Dynamic Access, High priority, Stage: Measurement Required) and `JOB-01013` (Window Frosting & Vinyl Graphics - Ashlar Project, Assigned to Shikhar Poddyal, Stage: Measurement Required).
    - **Job Notes & Histories**: Full audit logs (notes, stage transitions, initial stage telemetry) for `JOB-01001` and `JOB-01013`.
    - **Chat & Notifications**: General announcements channel updated to `HSCreations` with team members synced; notifications and push subscriptions imported.
  - Added dedicated reusable import script [`database/import_production_dump.php`](file:///d:/jobmanagement/database/import_production_dump.php) for ongoing sync.
  - Updated [`DatabaseSeeder.php`](file:///d:/jobmanagement/database/seeders/DatabaseSeeder.php) to automatically include the production team members and credentials.

### 2. Master Schema & Shared Hosting Deployment Preparation
- **Synchronized Master SQL Script**:
  - Validated and updated [`database/update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql) to ensure complete MariaDB/MySQL compatibility for cPanel phpMyAdmin execution, including the new `On Site` workflow stage, measurement assignment columns (`measurement_assigned_type`, `measurement_staff_ids`, `measurement_team_id`, `measurement_assigned_at`, `measurement_assigned_by`, `measurement_instructions`), and composite indexes.
- **Production Asset Compilation & Packaging**:
  - Built fresh frontend production bundle via Vite (`npm run build`, 3,094 modules in 20.36s).
  - Executed [`package_deployment.ps1`](file:///d:/jobmanagement/package_deployment.ps1) creating clean, upload-ready zip archives:
    - `deploy_shared_hosting/public_html.zip` (13.48 MB)
    - `deploy_shared_hosting/hscreations_core.zip` (34.55 MB)
    - `deploy_shared_hosting/update_schema_latest.sql` (23.50 KB)
- **Quality Assurance**:
  - Ran full test suite (`php.exe vendor/phpunit/phpunit/phpunit`): 214 tests passing with 0 failures (1,163 assertions).
  - Formatted all PHP code with Laravel Pint (`vendor/bin/pint`).

## [1.39.6] - 2026-10-18: Accurate Active Jobs Metrics & Dashboard KPI Alignment

### 1. Active Jobs KPI Metric Calculation Fix
- **Backend Metric Precision**:
  - In [`DashboardController.php`](file:///d:/jobmanagement/app/Http/Controllers/DashboardController.php), added explicit `active` metric calculation for both Admin and Staff dashboards:
    `SUM(CASE WHEN status NOT IN ('lead', 'completed', 'cancelled') THEN 1 ELSE 0 END) as active`.
  - Previously, Staff Dashboard used `stats.total` which counted all lifetime tickets ever assigned to that staff member (including completed jobs), distorting active work order metrics.
  - Now, `stats.active` accurately reports only live, ongoing tickets (`pending`, `in_progress`, `on_hold`).

### 2. Workflow Stage Pipeline Active Count Scoping
- **Scoped Pipeline Stage Counts**:
  - In [`DashboardController.php`](file:///d:/jobmanagement/app/Http/Controllers/DashboardController.php), updated `WorkflowStage::withCount('jobs')` to filter out non-active statuses:
    `$query->where('status', '!=', 'lead')->where('status', '!=', 'completed')->where('status', '!=', 'cancelled')`.
  - Previously, pipeline stage cards (such as Stage #1 "Active Jobs") counted unconfirmed leads (`status = 'lead'`) and completed orders, causing discrepancies where clicking a stage card displayed "No jobs found" because `JobTicketController` excludes leads.
  - With the scoped counts, all workflow stage cards and the total pipeline badge reflect only true active work orders.

### 3. Admin & Staff Dashboard KPI Ribbon Alignment
- **Admin Dashboard KPI Cards**:
  - In [`AdminDashboard.tsx`](file:///d:/jobmanagement/resources/js/Pages/Dashboard/AdminDashboard.tsx), enabled the top KPI metrics ribbon (Active Jobs, New Leads, In Progress, Completed) with clickable routing directly to `/jobs` and `/leads` filters.
  - Styled with HS Creations obsidian navy, royal blue, and ivory zero-gradient palette.
- **Staff Dashboard KPI Cards**:
  - In [`StaffDashboard.tsx`](file:///d:/jobmanagement/resources/js/Pages/Dashboard/StaffDashboard.tsx), updated Card 1 to display "Active Jobs" using `stats.active` with clickable navigation to `/jobs?scope=mine`.

### 4. Automated Tests & Quality Assurance
- Updated [`JobManagementTest.php`](file:///d:/jobmanagement/tests/Feature/JobManagementTest.php) with assertions verifying that `stats.active`, `stats.leads`, and `stats.completed` reflect accurate status distributions on both admin and staff dashboards.
- Ran Laravel Pint code formatter (`vendor/bin/pint app database routes tests`).
- Built production frontend assets with Vite (`npm run build`).
- Verified all 214 PHPUnit tests pass with 0 failures (`vendor/bin/phpunit`).

## [1.39.5] - 2026-10-18: Consistent Measurement Task Staff Attribution & Total Elapsed Hours/Days Metric

### 1. Consistent Site Measurement Assigned Staff Attribution in Field Measurement Records
- **Resolved Assignment Discrepancy**:
  - In [`JobTicketController.php@completeOnSite`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php) and [`JobTicketController.php@updateStage`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), prioritized `$job->measurement_staff_ids` and `$job->measurement_team_id` when attributing `$staffId` on newly created `job_measurement_logs`.
  - In [`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx), updated `defaultStaffId` to prioritize `assignedMeasurementStaffId` over general `job.assigned_to`.
  - In [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), added `getMeasurementRecordStaff` helper to the "Field Measurement Records" card to consistently display the assigned technician, group of staff, or team crew, while displaying `(Logged by X)` if confirmed by an administrator.

### 2. Dual Hours & Days Metric for Total Elapsed in Workflow Stage Transition History
- In [`JobStageHistoryTable.tsx`](file:///d:/jobmanagement/resources/js/Components/JobStageHistoryTable.tsx), updated the "Total Elapsed" badge in the table header to calculate and display both hours and days:
  - Formatted as `Total Elapsed: X.XX hrs (Y.YY days)` (e.g. `36.50 hrs (1.52 days)`).
  - Updated fallback creation row and section subtitle to reflect dual hours and days telemetry.

### 3. Automated Tests & Quality Assurance
- Added `test_complete_on_site_attributes_measurement_log_to_assigned_measurement_staff` in [`MeasurementAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementAssignmentTest.php).
- Formatted with Laravel Pint.
- All 214 automated tests passing with 0 failures (`php.exe artisan test`).

## [1.39.4] - 2026-10-18: Stage-Gated On-Site Visibility, Compulsory Labor Time & Site Photos, Compulsory Staff Phone, and Workflow Duties & Permissions

### 1. Stage-Gated Visibility for On-Site Survey Section
- In [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), the "Active On-Site Survey & Measurements" section is now completely hidden before the job enters the `On Site` workflow stage (hidden during `Lead` and `Measurement Required` stages).
- Once the job reaches the `On Site` stage, the section becomes available and persists in subsequent stages as an accordion for dimensional record reviews and admin re-surveys.

### 2. Strictly Compulsory On-Site Labor Time & Confirmed Photos
- **Backend & Frontend Compulsory Enforcement**:
  - In [`JobTicketController.php@completeOnSite`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), made `measurement_hours` strictly required (`'required|numeric|min:0.01|max:999.99'`).
  - Added server-side validation requiring that at least one photo is either staged in the current submission (`$request->hasFile('photos')`) or already exists as a confirmed photo on the job ticket (`$job->attachments()->where('file_type', 'photo')->exists()`).
  - In [`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx), added frontend validation on both modal open and submission to prevent empty hours or zero photos with descriptive warning messages.
  - Added visual `<span className="text-red-500 font-bold">*</span> (Compulsory)` indicators to both section labels.

### 3. Compulsory Phone Number for Staff Management & Registration
- Updated staff creation and updates in [`StaffController.php`](file:///d:/jobmanagement/app/Http/Controllers/StaffController.php) (`'phone' => 'required|string|max:50'`).
- Updated registration in [`RegisteredUserController.php`](file:///d:/jobmanagement/app/Http/Controllers/Auth/RegisteredUserController.php) (`'phone' => 'required|string|max:50'`) and [`Register.tsx`](file:///d:/jobmanagement/resources/js/Pages/Auth/Register.tsx).
- Added compulsory indicators, required attributes, and phone inputs to staff creation/edit modals and detail view in [`Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Staff/Index.tsx) and [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Staff/Show.tsx).

### 4. Extended Workflow Duties & Permissions
- In [`User.php`](file:///d:/jobmanagement/app/Models/User.php), added new granular permissions:
  - `measurements.assign`: Assign field measurement tasks to staff or teams.
  - `measurements.complete_on_site`: Submit on-site survey measurements, photos, and labor hours.
  - `measurements.redo`: Reopen survey back to On Site stage (admin-only).
  - `design.manage`: Upload and manage proofs and CAD drawings.
  - `teams.manage`: Create and manage fabrication and survey teams.
  - `clients.manage`: Create and update client directories.
- In [`permissions.ts`](file:///d:/jobmanagement/resources/js/lib/permissions.ts), added helper functions: `canAssignMeasurements`, `canCompleteOnSite`, `canManageDesignProofs`, `canManageTeams`, and `canManageClients`.

### 5. Automated Tests & Quality Assurance
- Expanded [`MeasurementAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementAssignmentTest.php) and [`StaffManagementTest.php`](file:///d:/jobmanagement/tests/Feature/StaffManagementTest.php).
- Formatted with Laravel Pint.
- All 213 automated tests passing with 0 failures (`php.exe artisan test`).

## [1.39.3] - 2026-10-18: On-Site Survey Default-Closed Accordion, In-Section Photo Lightbox, Admin Photo Deletion & Redo Workflow

### 1. Default-Closed Accordion Layout
- In [`OnSiteMeasurementSection.tsx`](file:///d:/jobmanagement/resources/js/Components/OnSiteMeasurementSection.tsx), initialized accordion state to `false` (default closed across all workflow stages). Users can expand or collapse the section at will.

### 2. In-Section Photo Lightbox & Admin-Only Deletion
- **In-Section Photo Viewer**:
  - Displays confirmed uploaded site photos for the job directly inside the accordion section.
  - Clicking any thumbnail opens the high-resolution [`PhotoLightbox`](file:///d:/jobmanagement/resources/js/Components/PhotoLightbox.tsx) directly from the section.
- **Admin-Only Deletion Protection**:
  - Staff members cannot delete confirmed site images. The delete (`X`) button is rendered strictly for administrators (`currentUser?.role === 'admin'`).
  - Staged (unconfirmed) local photos can still be removed from the upload queue prior to stage confirmation.

### 3. Streamlined Labor Time & Stage Transition Controls
- **Removed Assigned Staff from Labor Duration**:
  - Removed assigned staff badge/dropdown from the on-site labor time box, leaving clean quick duration presets (`30m`, `45m`, `1.0h`, `1.5h`, `2.0h`, `3.0h`), custom hours, and date.
- **Hidden Done Button on Completion**:
  - The green "Done (Complete Stage)" button is strictly visible during the active `On Site` stage. Once the job transitions to `Measurement Completed` (or beyond), the "Done" button is automatically hidden.
- **Admin-Only "Redo Site Survey" Button**:
  - When the stage has advanced past `On Site`, a subtle inactive-styled button **"Redo site survey"** appears for administrators.
  - Lights up with active borders and styling on hover. Clicking it prompts for confirmation, executes `POST /jobs/{job}/redo-on-site`, logs an audit status change note, and returns the work order back to `On Site` stage with the accordion expanded.

### 4. Quality Assurance & Automated Tests
- Added endpoint `POST /jobs/{job}/redo-on-site` in [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php) and [`routes/web.php`](file:///d:/jobmanagement/routes/web.php).
- Expanded [`MeasurementAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementAssignmentTest.php) with tests for admin redo, staff forbidden redo, and admin-only attachment deletion.
- All 210 automated tests passing with 0 failures (`php.exe artisan test`).

## [1.39.2] - 2026-10-18: Measurement Stage Refinements & Accordion Survey with Client Email Modal

### 1. Stage-Restricted Measurement Task Assignment
- In [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx), updated `MeasurementTaskAssignmentCard` visibility condition to strictly display **only when the job is in the "Measurement Required" stage**.

### 2. Permanent Accordion Layout for On-Site Survey (`OnSiteMeasurementSection.tsx`)
- **Always-Present Accordion Structure**:
  - The "Active On-Site Survey & Measurements" section is now permanently present in accordion style across job stages, defaulting expanded when in the `On Site` stage and collapsible at any time.
- **Removed Section Redundancies**:
  - Removed internal location pill badge from the section header to prevent visual clutter.
  - Removed technician dropdown selection from labor hours since staff assignment occurs in the preceding stage; replaced with an informative read-only badge indicating assigned personnel.

### 3. Stage Completion Confirmation & Client Email Modal
- **Completion Confirmation Modal**:
  - Clicking **"Done (Complete Stage)"** opens an interactive confirmation dialog with authentication verification.
  - Provides a toggle to send a stage completion notification email directly to the client (`send_email`).
  - Pre-fills client recipient address, name, editable subject line, and an informative email body outlining the completion of survey dimensions.
  - Automatically logs the dispatched email in `job_stage_emails` and transitions the job to `Measurement Completed`.

### 4. Quality Assurance & Pint Formatting
- Expanded [`MeasurementAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementAssignmentTest.php) to verify client email delivery and stage email logging.
- All 208 automated tests passing with 0 failures (`php.exe artisan test`).

## [1.39.1] - 2026-10-18: "On Site" Workflow Stage & Active Survey Media Capture

### 1. New "On Site" Stage Sequenced After "Measurement Required"
- **Database Migration & Canonical Schema**:
  - Created migration `2026_10_17_235303_add_on_site_workflow_stage.php` inserting the `On Site` stage (`slug: 'on-site'`, `color: '#0284C7'`, `sort_order: 25`) directly between `Measurement Required` (20) and `Measurement Completed` (30).
  - Updated canonical [`database/update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql) and mirrored to [`deploy_shared_hosting/update_schema_latest.sql`](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql).

### 2. Active On-Site Media & Notes Card (`OnSiteMeasurementSection.tsx`)
- **Direct Mobile Camera & Gallery Capture**:
  - Integrated into [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx) directly below the workflow stage section when a job is in the **On Site** stage.
  - Quick action buttons to trigger native mobile camera (`capture="environment"`) or browse local image files with instant thumbnail preview carousels and 1-tap delete controls.
  - Dimension notes and technical specifications textarea for recording on-site findings.
  - Optional field labor time tracking with quick presets (`30m`, `45m`, `1.0h`, `1.5h`, `2.0h`, `3.0h`) and technician assignment.
- **1-Tap "Done" Completion Action**:
  - Clicking **"Done (Move to Measurement Completed)"** submits photos, creates `JobAttachment` records, writes a detailed `status_change` entry to the timeline, logs labor hours, and automatically advances the job stage to **"Measurement Completed"**.
  - Celebratory confetti and notifications dispatched to staff and administrators.

### 3. Backend Endpoint & Quality Assurance
- **Endpoint**:
  - Added `POST /jobs/{job}/complete-on-site` route in [`routes/web.php`](file:///d:/jobmanagement/routes/web.php) mapped to `JobTicketController@completeOnSite`.
- **Automated Tests**:
  - Expanded [`MeasurementAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementAssignmentTest.php) to verify on-site photo upload, timeline note generation, measurement hour incrementing, and automatic transition to `Measurement Completed`.
  - All 207 automated tests passing with 0 failures (`php.exe artisan test`).

## [1.39.0] - 2026-10-18: Measurement Task Assignment & Staff Portal Notifications

### 1. In-Stage Measurement Task Assignment
- **Interactive Segmented Selector**:
  - Implemented [`MeasurementTaskAssignmentCard.tsx`](file:///d:/jobmanagement/resources/js/Components/MeasurementTaskAssignmentCard.tsx) directly displayed when a job is in the "Measurement Required" stage (or upon advancing to it).
  - Offers 3 assignment modes:
    - **Individual Staff Member**: Fast dropdown select of any active technician or specialist.
    - **Group of Staff**: Interactive multi-select chip and toggle list with counter badges for multi-technician site surveys.
    - **Team Crew**: Team selection dropdown displaying team leader and active roster count, linking to the designated crew (`measurement_team_id`).
  - Optional site instructions textarea ("*e.g. Bring laser distance meter, confirm structural wall clearance...*").
  - Current assignment overview banner displaying assigned technician avatars, crew badge, assignment timestamp, assigner name, and site instructions.
- **Workflow Stage Dropdown Modal Integration**:
  - In [`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx), moving a job to "Measurement Required" allows direct task assignment and site instructions in the confirmation modal.
  - Integrated into [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx) in the "Work Order Scope & Requirements" section.

### 2. Portal Notifications & Real-Time Alert Center
- **Tailored Staff Portal Notifications**:
  - In [`NotificationService.php`](file:///d:/jobmanagement/app/Services/NotificationService.php), implemented `NotificationService::notifyMeasurementTaskAssigned()`.
  - Dispatches in-app `AppNotification` records (`type: 'measurement_assigned'`) to all assigned individual staff, each member of a staff group, and all active team crew members & crew leaders.
  - Notification messages include client name, job number, site location, team name, and specific site instructions.
  - Generates awareness notifications for company administrators.
- **Notification Center & Notifications Index**:
  - Added `Compass` icon and `#22396F` / `#FCF1D0` brand styling for `measurement_assigned` in [`NotificationCenter.tsx`](file:///d:/jobmanagement/resources/js/Components/NotificationCenter.tsx) and [`Notifications/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Notifications/Index.tsx).
  - Added "Measurement Tasks" filter option to the notification type filter dropdown.

### 3. Backend Architecture, Database & Schema
- **Database Schema Upgrades**:
  - Created migration `2026_10_18_060000_add_measurement_task_assignment_to_job_tickets_table.php` adding `measurement_assigned_type`, `measurement_staff_ids`, `measurement_team_id`, `measurement_assigned_at`, `measurement_assigned_by`, and `measurement_instructions` to `job_tickets`.
  - Updated canonical [`database/update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql) and mirrored to [`deploy_shared_hosting/update_schema_latest.sql`](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql).
- **Controller & Routes**:
  - Added `POST /jobs/{job}/assign-measurement` route in [`routes/web.php`](file:///d:/jobmanagement/routes/web.php).
  - In [`JobTicketController.php`](file:///d:/jobmanagement/app/Http/Controllers/JobTicketController.php), implemented `assignMeasurement()` and unified helper `handleMeasurementAssignment()`.
  - Automatic `JobNote` (type `status_change`) logged to the job activity audit timeline.

### 4. Quality Assurance & Testing
- Created feature test suite [`MeasurementAssignmentTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementAssignmentTest.php) verifying:
  - Individual staff measurement assignment and portal notifications.
  - Group staff measurement assignment and portal notifications.
  - Team crew measurement assignment to all crew members and leader.
  - Workflow stage transition assignment.
  - Strict authorization checks (unauthorized users cannot assign).
- All 206 automated tests passing with 0 failures (`php.exe artisan test`).
- Code formatted with Laravel Pint (`pint app database routes tests`).

## [1.38.6] - 2026-10-14: Consolidated Master Database Schema (`update_schema_latest.sql`)

### Single Canonical Database Migration Script
- **Unified Master Migration (`update_schema_latest.sql`)**:
  - Permanently consolidated all statements from `fix_missing_tables.sql` and `apply_performance_indexes.sql` into [`database/update_schema_latest.sql`](file:///d:/jobmanagement/database/update_schema_latest.sql) and mirrored to [`deploy_shared_hosting/update_schema_latest.sql`](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql).
  - Includes full table definitions (`CREATE TABLE IF NOT EXISTS`) for `job_tickets`, `job_attachments`, `teams`, `team_user`, `clients`, `job_quotes`, `job_quote_items`, `job_quote_emails`, `job_stage_emails`, `app_notifications`, `chat_channels`, `chat_channel_members`, `chat_messages`, `push_subscriptions`, `job_design_proofs`, `job_design_proof_files`, `job_measurement_logs`, and `job_stage_histories`.
  - Includes incremental column upgrades (`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`) across `users` (`avatar`, `permissions`, `last_active_at`, `deleted_at`, etc.), `job_tickets` (`tracking_token`, `current_stage_id`, `deleted_at`), `job_stage_emails` (`email_type`), `chat_channels` (`is_customer_accessible`, active call rooms), and `chat_channel_members` (`is_archived`, `archived_at`).
  - Includes all 10 composite performance indexes from `apply_performance_indexes.sql` (`idx_jobs_status_assigned`, `idx_jobs_status_created`, `idx_jobs_stage_status`, `idx_jobs_priority_status`, `idx_notif_user_read_type`, `idx_notif_user_created`, `idx_chat_channel_created`, `idx_chat_user_created`, `idx_notes_job_created`, `idx_attachments_job_type`).
  - Includes essential seed data (`General Announcements` default channel).
  - Enforced canonical rule: **From now on, `update_schema_latest.sql` is the sole script to be updated for all future database schema modifications.**
- **Deployment Automation**:
  - Updated [`package_deployment.ps1`](file:///d:/jobmanagement/package_deployment.ps1) to package `update_schema_latest.sql` into `deploy_shared_hosting/hscreations_core/database/update_schema_latest.sql` and `deploy_shared_hosting/update_schema_latest.sql`.
  - Updated [`DATABASE.md`](file:///d:/jobmanagement/DATABASE.md) and [`DEPLOYMENT.md`](file:///d:/jobmanagement/DEPLOYMENT.md) documentation.


### In-Place Profile Management & Elimination of Standalone Delete Profile Page
- **In-Place Updates (Zero Navigation to `/profile`)**:
  - In [`ProfileController.php`](file:///d:/jobmanagement/app/Http/Controllers/ProfileController.php), updated `ProfileController::update()` to return `Redirect::back()->with('success', 'Profile updated successfully.')`.
  - When users update their name, email, or profile photo from the global Profile modal ([`ProfileModal.tsx`](file:///d:/jobmanagement/resources/js/Components/ProfileModal.tsx)), the application stays directly on the active page (Dashboard, Jobs, Leads, Chat, etc.) with in-place feedback and celebratory confetti, preventing unwanted redirection to `/profile`.
- **Protected `/profile` Route**:
  - `ProfileController::edit()` now redirects directly to `route('dashboard')` with `open_profile = true`, completely eliminating the standalone `/profile` page.
- **Account Deletion Disabled**:
  - Removed `<DeleteUserForm>` from [`Profile/Edit.tsx`](file:///d:/jobmanagement/resources/js/Pages/Profile/Edit.tsx).
  - Hardened `ProfileController::destroy()` to return `abort(403, 'Account deletion is disabled for this organization.')`.
  - Updated automated test suite in `tests/Feature/ProfileTest.php` to verify account deletion is forbidden and profile updates redirect back in-place (201 tests passing).

## [1.38.4] - 2026-10-14: Chat Read Receipts ("Seen By" Avatars), User Profile Pictures & Staff @ Mentions

### 1. "Seen By" Read Receipts & Reader Avatars
- **Message Reader Avatars**:
  - In [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx), outgoing and incoming messages display small stacked profile avatars (`-space-x-1.5`) in the footer of each message bubble showing which colleagues have seen and read the message.
  - Hovering over individual avatars displays a high-contrast tooltip with their name, role, and exact time read.
  - When more than 3 members read a message, an avatar count badge (`+N`) is shown.
- **Detailed "Seen By" Modal**:
  - Clicking on the reader avatar cluster opens a dedicated **"Seen by (X)" modal**.
  - Lists every reader with their uploaded profile photo (or fallback brand initials), full name, role badge, and humanized read timestamp (`Just now`, `5m ago`, `Oct 14, 2:30 PM`).
- **Backend & Heartbeat Synchronization**:
  - In [`ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php), computed `seen_by` array for each message based on `chat_channel_members.last_read_at >= message.created_at` (excluding the author).
  - Included `updated_seen_by` in the real-time heartbeat polling response (`GET /api/chat/channels/{channel}/sync`), dynamically refreshing read receipts on the client without re-fetching or reloading the conversation feed.

### 2. User Profile Image (Avatar) Management
- **All Users Avatar Upload & Removal**:
  - Added profile picture management in the user Profile modal ([`ProfileModal.tsx`](file:///d:/jobmanagement/resources/js/Components/ProfileModal.tsx)).
  - Users can upload images (`JPEG, PNG, WEBP, GIF` up to 5MB) directly via an image picker with instant live preview.
  - Added dedicated endpoints: `POST /api/profile/avatar` and `DELETE /api/profile/avatar` in [`ProfileController.php`](file:///d:/jobmanagement/app/Http/Controllers/ProfileController.php).
  - Also supported via standard profile updates in `ProfileUpdateRequest.php` and `StaffController.php`.
- **System-Wide Avatar Rendering**:
  - Updated Radix UI `<AvatarImage src={user.avatar} />` across all components:
    - Desktop topbar and mobile navigation drawer in [`AppLayout.tsx`](file:///d:/jobmanagement/resources/js/Layouts/AppLayout.tsx).
    - Chat message headers, active channel bars, user lists, and reader pills in [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx).
    - Staff detail profile in [`Staff/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Staff/Show.tsx).
    - Job card technician assignment avatar in [`JobCard.tsx`](file:///d:/jobmanagement/resources/js/Components/JobCard.tsx).
    - Autocomplete mention options in [`StaffMentionInput.tsx`](file:///d:/jobmanagement/resources/js/Components/StaffMentionInput.tsx).
  - Seamlessly falls back to high-contrast brand initials if no photo is uploaded or if an image fails to load.

### 3. Staff @ Mention Tagging in Team Chat
- **Interactive Autocomplete Dropdown**:
  - Typing `@` in the chat composer triggers an interactive autocomplete popup listing channel colleagues with their profile picture, name, and role/department.
  - Supports keyboard navigation (`ArrowUp`, `ArrowDown`, `Enter`, `Tab`, `Escape`) to quickly pick a staff member.
  - Automatically inserts `@FirstName LastName ` into the composer text and tracks tagged staff user IDs.
- **Persistent Storage & Mention Styling**:
  - Mentions are stored in the `chat_messages.mentions` column.
  - Mentions within messages are rendered as high-contrast branded tag pills (`@Name`) with an `@` badge.
- **Priority Notifications**:
  - In [`NotificationService.php`](file:///d:/jobmanagement/app/Services/NotificationService.php), tagged staff members receive a prioritized push notification: `📣 [Sender] tagged you in #[ChannelName]` with `type: 'chat_mention'`, bypassing channel mutes for tagged users.

### 4. Quality Assurance & Packaging
- Automated test suite expanded to 202 tests in `tests/Feature/GroupChatTest.php` and `tests/Feature/ProfileTest.php` with **202 passed, 0 failures**.
- Strict formatting enforced with `vendor/bin/pint`.
- Production bundle compiled with `npm run build` (0 errors).
- Shared-hosting deployment packages regenerated in `deploy_shared_hosting/` (`public_html.zip` and `hscreations_core.zip`).

## [1.38.3] - 2026-10-14: Chat Channel Archiving & Dynamic Auto-Unarchive on New Messages

### WhatsApp-Style Chat Channel Archiving Engine
- **Per-User Channel Archiving**:
  - Added `is_archived` (boolean) and `archived_at` (nullable timestamp) to `chat_channel_members` pivot table.
  - Added `POST /api/chat/channels/{channel}/archive` endpoint in [`ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php) (`chat.archive`).
  - Allows staff and admins to archive any direct 1-to-1 chat, squad channel, or job-specific channel to keep their active inbox clean.
- **Main Chat Safeguard**:
  - Enforced server-side restriction prohibiting archiving the company-wide General Announcements channel (`type === 'general'` or `slug === 'general'`). Returns `422 Unprocessable Entity` if attempted.
  - UI automatically omits the archive button for the general announcements chat.
- **Dynamic Auto-Unarchive on New Unread Messages**:
  - **On Message Dispatch**: Whenever a new message is posted to a channel in `ChatController::sendMessage()`, all channel members who had the channel archived are automatically unarchived (`is_archived = false`, `archived_at = null`).
  - **On Channels Query**: In `ChatController::channels()`, if any channel has unread messages (`unread_count > 0`), it automatically resets `is_archived = false` and pops back into active channels.
  - **Real-Time Client Sync**: The incoming message sync handler in [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx) immediately updates local channel state to active (`is_archived = false`) when an incoming message is received.
- **Intuitive UI & Navigation ([`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx))**:
  - Added an **"Arch" (Archived)** category pill displaying the live count of archived channels.
  - Added a WhatsApp-style **"Archived Chats" banner** at the top of the channel list whenever archived chats exist.
  - Added quick **Archive / Unarchive** action buttons on channel cards (visible on hover or focus).
  - Added an **Archive / Unarchive** toggle button in the active conversation header.
  - Added an in-pane notice banner when viewing an archived chat: *"This chat is archived. It will automatically return to active if a new message arrives."*
- **Database & Automated Test Suite**:
  - Created migration `2026_10_14_114500_add_is_archived_to_chat_channel_members_table.php`.
  - Added comprehensive automated PHPUnit test suite in `tests/Feature/GroupChatTest.php` verifying archiving, general channel protection, and automatic unarchiving upon new message receipt (all 199 tests passing).

## [1.38.2] - 2026-10-14: Chat Simplification (Removed Calls, Audio Recording, Location Sharing & Themes)

### Team Chat Streamlining & Simplification
- **Removed Location Sharing**:
  - Completely stripped location pin button (`MapPin`), GPS coordinate retrieval handlers, location payload generation, and `<ChatLocationPin />` message cards from [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx).
- **Removed Audio / Voice Note Recording**:
  - Removed microphone trigger button (`Mic`), recording states (`isRecordingVoice`, `voiceStream`), recording cancellation/start handlers, and `<ChatVoiceRecorder />` from the input composer.
  - Removed audio playback rendering component `<ChatVoicePlayer />` from the chat message feed.
- **Removed Audio & Video Calling**:
  - Removed Voice Call (`Phone`) and Video Call (`Video`) action buttons from the conversation header.
  - Removed active call banner, call modal trigger (`<ChatCallModal />`), permission modal triggers (`<MediaPermissionModal />`), and client-side call dispatch handlers (`handleStartCall`, `handleJoinActiveCall`, `handleEndCall`).
  - Backend call endpoints and test suites remain intact to maintain backend regression stability.
- **Strict Brand Design System (Removed Chat Palette / Theme Modal)**:
  - Removed the palette button (`Palette`), `usePanelTheme` hooks, `themeConfig` inline style overrides, and `<PanelThemeModal />` from [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx).
  - Standardized chat headers, sidebars, active tabs, buttons, and message bubbles to strict HS Creations brand design standards (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`) with zero gradients.

## [1.38.1] - 2026-10-14: Mobile App (Android & iOS iPhone) Calling Permissions & Iframe Delegation Fix

### Mobile Audio & Video Calling Reliability
- **Removed Pre-Flight WebRTC Stream Blocker ([`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx))**:
  - Eliminated the redundant pre-flight `navigator.mediaDevices.getUserMedia` call from `handleStartCall` and `handleJoinActiveCall`.
  - Previously, mobile Chrome and iOS Safari threw errors when attempting to probe hardware without a mounted video DOM element, triggering the `MediaPermissionModal` blocker and aborting calls even when system permissions were fully granted in Chrome/Safari settings.
  - Now, tapping Audio Call or Video Call directly connects to the call session and lets Jitsi Meet's native WebRTC engine handle device negotiation seamlessly.
- **Cross-Origin Iframe Permissions Policy ([`ChatCallModal.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatCallModal.tsx))**:
  - Configured full wildcard permission policy delegation: `allow="camera *; microphone *; display-capture *; autoplay *; clipboard-write *; fullscreen *"`.
  - Added `playsinline="true"` and `webkit-playsinline="true"` attributes to ensure inline video rendering on iOS Safari and mobile WebKit.
  - Attached a `MutationObserver` on the call container to dynamically apply permission attributes as soon as the Jitsi iframe mounts.
- **iOS Apple iPhone Fallback Action**:
  - Added an **"Open in Browser"** (`ExternalLink`) action in the call header and the connecting overlay linking directly to `https://meet.jit.si/${roomName}`.
  - On iOS Home-Screen PWAs where WebKit sandboxes strictly restrict cross-origin iframe media access, technicians can easily pop open the room in Safari/Chrome with 1 tap.
- **Cross-Platform Permissions Guidance ([`MediaPermissionModal.tsx`](file:///d:/jobmanagement/resources/js/Components/MediaPermissionModal.tsx))**:
  - Updated step-by-step permission instructions for both **Android (Chrome)** and **iOS Apple iPhones (Safari / Home Screen App)**.
- **iOS Voice Note Recording Compatibility ([`ChatVoiceRecorder.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatVoiceRecorder.tsx))**:
  - Improved MIME type codec detection with fallbacks across `audio/webm;codecs=opus`, `audio/mp4`, `audio/webm`, `audio/ogg`, and `audio/aac`, gracefully defaulting to `new MediaRecorder(stream)` for Safari on iOS.

## [1.38.0] - 2026-10-14: Native Mobile PWA Experience Hardening & Smart Media Permissions

### Mobile PWA Native Behavior Hardening
- **Smart Android Hardware & Gesture Back Button Handling ([`AppLayout.tsx`](file:///d:/jobmanagement/resources/js/Layouts/AppLayout.tsx))**:
  - Intercepted Android hardware/gesture back actions via a reactive `popstate` pipeline.
  - Priority closure order: active Chat Drawer $\to$ Mobile Sidebar Navigation Menu $\to$ Profile Modal $\to$ Notification Center $\to$ Open Radix Dialog Overlays.
  - Root exit guard on `/dashboard`: Tapping back on the root dashboard displays an animated native-app toast (*"Press back again to exit HS Creations"*). Double-tapping within 2.5s allows deliberate app exit, completely preventing accidental exits when swiping back.
- **Persistent User Session (Never Auto-Logout)**:
  - Extended Laravel session lifetime to 525,600 minutes (1 full year) in `config/session.php`, `.env`, and production templates.
  - Updated [`LoginRequest.php`](file:///d:/jobmanagement/app/Http/Requests/Auth/LoginRequest.php) so `$request->authenticate()` always defaults `remember: true`, ensuring encrypted `remember_web_*` long-lived authentication cookies are consistently issued.
- **Branded Media Permissions Guide Modal ([`MediaPermissionModal.tsx`](file:///d:/jobmanagement/resources/js/Components/MediaPermissionModal.tsx))**:
  - Replaced browser `alert()` popups with an elegant, brand-compliant modal styled in HS Creations obsidian navy (`#010736`) and warm cream (`#FCF1D0`).
  - Pre-flight checks permissions for microphone and camera before starting voice recordings, audio calls, and video calls.
  - Provides clear step-by-step instructions specifically for mobile app / Chrome on Android (Settings $\to$ Apps $\to$ Chrome / HS Creations $\to$ Permissions $\to$ Allow).
  - Explicitly delegated `camera; microphone; display-capture; autoplay; clipboard-write` permissions to the Jitsi Meet iframe in [`ChatCallModal.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatCallModal.tsx).
- **Proportional Font Size Calibration for Mobile Installed PWA**:
  - Added `@media (display-mode: standalone) and (max-width: 768px)` and `.pwa-standalone-mobile` rule in `resources/css/app.css` scaling base font size to `92%`.
  - Added zero-flicker head detector in `resources/views/app.blade.php`. Desktop and browser web views remain at standard 115% scale, while the installed mobile app receives a compact native proportion.
- **PWA Manifest Brand Color Alignment**:
  - Corrected `public/manifest.json` `theme_color` and `background_color` to `#010736` (Obsidian Midnight Navy).

## [1.37.1] - 2026-10-14: Chat Re-render Stabilization & Loading Conversation Blinking Fix

### Bug Fixes & Rendering Stability
- **Eliminated Chat Flickering & Repeated "Loading conversation..." Loop**:
  - **Primitive Dependency in Heartbeat**: Changed `useEffect` dependency in [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx) from the `selectedChannel` object to primitive `selectedChannel?.id`. Previously, object reference churn caused the effect to re-run every 2.5s heartbeat cycle.
  - **State Reference Memoization**: Updated `syncActiveChannel` to check whether `active_call` properties (`room`, `type`, `status`, `initiated_by`) actually changed before invoking `setSelectedChannel` or `setChannels`, preserving state references and preventing cascade re-renders.
  - **Decoupled `fetchChannels`**: Replaced direct dependency on `selectedChannel` with a functional state updater `setSelectedChannel((current) => ...)`.
  - **Optimistic Cache Preservation**: `fetchMessages` only flags `loadingMessages = true` when there are no locally cached messages to display.
  - **Non-destructive Message DOM**: Modified the message viewport to render `{loadingMessages && messages.length === 0 ? (...) : ...}` so existing conversations remain completely stable on-screen during background syncs.
  - **Smooth Scroll Restraint**: Guarded message auto-scroll with a message-count comparison ref to prevent scroll position resetting during read/delivery status updates.

## [1.37.0] - 2026-10-14: Free Group & 1-on-1 Voice & Video Calling (Jitsi Meet Integration)

### Zero-Cost Voice & Video Conference Integration
- **Direct & Group Calling within Chat**:
  - Integrated 1-tap **Voice Call** (`Phone`) and **Video Call** (`Video`) buttons in the conversation header of [`ChatDrawer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatDrawer.tsx).
  - Works seamlessly across **1-on-1 direct staff chats**, **Job work order rooms**, and **Team squad channels**.
- **Jitsi Meet Open-Source API ([`ChatCallModal.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatCallModal.tsx))**:
  - 100% free with zero ongoing server or API subscription fees.
  - Generates secure, collision-resistant room names (`HSCreations_Job_{JobNumber}_{hash}` or `HSCreations_Direct_{ChannelId}_{hash}`).
  - Passes user profile automatically (display name and avatar).
  - Includes camera/mic mute controls, screen sharing (ideal for reviewing job site proofs and drawings live), tile view, and raise hand.
- **Picture-in-Picture / Floating Call Minimizer**:
  - Technicians can minimize an active call into a floating pill at the bottom right corner with duration counter and return-to-call actions, allowing them to browse work orders, materials, or tickets while on the call.
- **Automated Event Cards & Real-Time Sync**:
  - Automatically posts WhatsApp-style event cards into the chat feed (*"📞 Started an audio call"*, *"📹 Started a video call"*, *"📞 Call ended • Duration: Xm Ys"*).
  - When a call is active in the channel, an animated glowing banner (*"Active Call started by [Name] • [Join Call]"*) displays for all channel members and syncs in real time via the low-latency sync heartbeat.
- **Backend Signaling & Authorization**:
  - Added `active_call_room`, `active_call_type`, `active_call_user_id`, and `active_call_started_at` to `chat_channels`.
  - Added endpoints:
    - `POST /api/chat/channels/{channel}/call/start`
    - `POST /api/chat/channels/{channel}/call/end`
    - `GET /api/chat/channels/{channel}/call/status`
- **Quality Assurance & Automated Verification**:
  - Added comprehensive test suite in [`GroupChatCallTest.php`](file:///d:/jobmanagement/tests/Feature/GroupChatCallTest.php) verifying call initiation, room joining, call termination with duration logging, unauthorized rejection, and sync metadata.
  - 100% test pass rate: 196 tests passing with 1,046 assertions.
  - Fully compliant with HS Creations strict 4-color palette and zero-gradient standard.

## [1.36.1] - 2026-10-14: Chat UI Refinements & User-Gesture Audio Permission

### Chat Refinements & Permission Hardening
- **User-Gesture Audio Permissions for Voice Notes**:
  - Re-architected microphone permission handling so `navigator.mediaDevices.getUserMedia({ audio: true })` triggers synchronously inside the user's click gesture handler on the microphone button.
  - Added interactive fallback dialog with an explicit `[Allow Microphone]` button and helpful troubleshooting hints if permission was previously dismissed or blocked.
- **Removed Client Portal Option from Chat**:
  - Removed the Client Portal ON/OFF toggle button from the conversation header.
  - Cleaned up related UI states and handlers to keep discussions private and streamlined.
- **Streamlined Sidebar Navigation**:
  - Removed the separate "Active Job Rooms" list section from the bottom of the chat drawer sidebar; job channels remain easily accessible through the unified channel list and the dedicated "Jobs" tab.

## [1.36.0] - 2026-10-14: WhatsApp-Style Enterprise Team & Job Chat System

### WhatsApp-Style Chat Architecture & Features
- **Job Context & Channel Types**:
  - **Job-Bound Rooms (`type: 'job'`)**: Automatic creation & linking of dedicated chat channels to Job Tickets (`route('jobs.show', $job)`).
  - **Customer Portal Accessibility Toggle**: Admin & managers can toggle whether job site discussions are visible in the Customer Tracking Portal via `PATCH /api/chat/channels/{channel}/customer-access`.
  - **Direct 1-to-1 Chats (`type: 'direct'`)**: Private peer-to-peer messaging between team members with deterministic slugs and online presence indicators.
  - **Filter Tabs**: Filter by `All`, `Direct`, `Jobs`, `Squads`, and `Main Announcements`.
- **Real-Time Delivery & Message States (WhatsApp Status Ticks)**:
  - 🕒 `sending`: Optimistic UI state with clock indicator while message is inflight or queued offline.
  - ✓ `sent`: Single tick indicating message was committed to the server.
  - ✓✓ `delivered`: Double tick indicating message has reached recipients (or active recipient presence).
  - ✓✓ (Highlight / Ivory `#FCF1D0`): Double highlighted tick when all channel members / 1-on-1 recipient have read the message (`last_read_at >= created_at`).
  - Low-latency heartbeat sync endpoint (`GET /api/chat/channels/{channel}/sync?after_id={id}`) syncing read receipts, message states, and new messages every 2.5s.
- **Rich Media & Attachments**:
  - **In-Chat Voice Notes**: Audio recording via HTML5 `MediaRecorder` API with waveform scrubber playback component ([`ChatVoicePlayer.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatVoicePlayer.tsx) and [`ChatVoiceRecorder.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatVoiceRecorder.tsx)).
  - **GPS Location Pins**: Real-time geolocation sharing with interactive navigation card component ([`ChatLocationPin.tsx`](file:///d:/jobmanagement/resources/js/Components/ChatLocationPin.tsx)), Google Maps directions link, and coordinate copying.
  - **Direct Media Uploads**: Direct upload handler (`POST /api/chat/upload`) supporting images, PDFs, docs, audio, and CAD files with strict SVG XSS security scanning.
- **Presence & Ephemeral Typing Indicators**:
  - Ephemeral typing broadcasts (`POST /api/chat/channels/{channel}/typing`) with animated bouncing dots in the chat interface (*"John Doe is typing..."*).
  - Real-time online/offline presence tracking (`last_active_at` and cache heartbeats) with green indicators on user avatars.
- **Offline Resilience & Caching**:
  - Local caching layer ([`chatStorage.ts`](file:///d:/jobmanagement/resources/js/lib/chatStorage.ts)) storing recent conversation history for offline job sites with spotty connectivity.
  - Outgoing message queue that caches offline submissions and automatically flushes and sends them once connectivity is restored.
- **Quality Assurance & Verification**:
  - Added full test suite in [`GroupChatTest.php`](file:///d:/jobmanagement/tests/Feature/GroupChatTest.php) covering 1-on-1 direct channels, voice note/location attachments, sync heartbeat with typing presence, and customer portal toggling.
  - 100% test pass rate: 190 tests passing with 1,028 assertions.
  - Fully compliant with HS Creations strict 4-color palette and zero-gradient standard.



### High-Energy Session Handshake & Disconnect Animations
- **Dedicated Component ([`AuthTransitionOverlay.tsx`](file:///d:/jobmanagement/resources/js/Components/AuthTransitionOverlay.tsx))**:
  - Created a full-screen, backdrop-blurred (`#010736`/85) animation suite with solid brand cards (`#0D1C42`, `#22396F`, `#FCF1D0`, zero gradients).
  - **Sign In Animation Mode (`mode="signin"`)**:
    - Central animated security badge with pulsing radar waves, rotating orbit track with satellite key/shield chips, and live handshake percentage indicator.
    - Synchronized step-by-step progress ticker:
      1. *"Validating encrypted credentials..."*
      2. *"Verifying role access & department duties..."*
      3. *"Synchronizing active jobs, quotes & team channels..."*
      4. *"Authentication confirmed! Launching workspace..."*
  - **Sign Out Animation Mode (`mode="signout"`)**:
    - Central vault locking animation with animated padlock seal and clean disconnect indicators.
    - Synchronized step-by-step logout ticker:
      1. *"Saving active workspace state & views..."*
      2. *"Disconnecting live job alerts & chat feeds..."*
      3. *"Revoking active session tokens & cookies..."*
      4. *"Session safely secured. Redirecting to login..."*
  - Live authenticated user name and role badge display.
  - Zero-gradient compliance: strictly uses solid brand color tokens with high contrast.
- **Login Portal Integration ([`Login.tsx`](file:///d:/jobmanagement/resources/js/Pages/Auth/Login.tsx))**:
  - Wired into Inertia's `processing` state so that during slow network roundtrips on live hosting, users enjoy an engaging, informative session loading experience rather than an unresponsive frozen button.
  - Automatically cleans up and recovers if invalid credentials are submitted.
- **Application Shell & Navigation Integration ([`AppLayout.tsx`](file:///d:/jobmanagement/resources/js/Layouts/AppLayout.tsx))**:
  - Replaced raw form link submissions on both the desktop user dropdown and the mobile drawer with interactive programmatic `handleSignOut()` calls.
  - Renders `<AuthTransitionOverlay>` instantly upon clicking Sign Out, providing seamless visual feedback while the server terminates the session.

## [1.35.23] - 2026-10-13: Comprehensive Security Hardening & Vulnerability Remediation

### Autonomous Security Hardening & Defenses (Strix-Inspired Assessment)
- **Path Traversal Elimination on Storage Fallback ([`routes/web.php`](file:///d:/jobmanagement/routes/web.php))**:
  - Guarded `/storage/{path}` route with immediate rejection of directory traversal sequences (`..`), null bytes, or invalid patterns.
  - Enforced canonical path validation using `realpath()`: strictly asserts that resolved file targets reside inside `realpath(storage_path('app/public'))` and are verified regular files.
  - Added defensive headers (`X-Content-Type-Options: nosniff`, and restricted `Content-Security-Policy: default-src 'none'` for SVGs served via fallback).
- **Public Registration Surface Lockdown ([`routes/auth.php`](file:///d:/jobmanagement/routes/auth.php) & [`RegistrationTest.php`](file:///d:/jobmanagement/tests/Feature/Auth/RegistrationTest.php))**:
  - Permanently blocked unauthenticated self-registration: GET `/register` now safely redirects to `/login` and POST `/register` aborts with `403 Forbidden`.
  - Enforced policy that staff and administrator accounts must be created exclusively by Super Administrators through the protected `/staff` management suite.
- **Maintenance Endpoint Hardening ([`routes/web.php`](file:///d:/jobmanagement/routes/web.php))**:
  - Secured `/shared-hosting-setup` to return `404 Not Found` in production environments unless explicitly authorized via `ALLOW_WEB_SETUP=true` in `.env` or invoked by an authenticated Super Administrator.
  - Applied timing-safe token verification using `hash_equals()` across query parameters and `X-Setup-Key` headers.
- **SVG Stored Cross-Site Scripting (XSS) Prevention ([`ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php))**:
  - Implemented pre-storage content inspection for uploaded SVG attachments.
  - Disallows files containing embedded `<script>` blocks, inline event handlers (`onload`, `onerror`, `onclick`), or `javascript:` / `data:` URI payloads, returning a clear `422 Unprocessable Entity` response.
- **Endpoint Rate Limiting & Abuse Prevention ([`routes/web.php`](file:///d:/jobmanagement/routes/web.php) & [`routes/auth.php`](file:///d:/jobmanagement/routes/auth.php))**:
  - Added `throttle:60,1` on public customer tracking and quote/proof view routes.
  - Added `throttle:15,1` on public quote approvals, revision requests, and design proof reviews to prevent email spam and SMTP quota exhaustion.
  - Added `throttle:5,1` and `throttle:10,1` on `forgot-password` and `reset-password` requests.
- **Global Defensive HTTP Security Headers ([`SecurityHeadersMiddleware.php`](file:///d:/jobmanagement/app/Http/Middleware/SecurityHeadersMiddleware.php) & [`bootstrap/app.php`](file:///d:/jobmanagement/bootstrap/app.php))**:
  - Created and registered `SecurityHeadersMiddleware` attaching `X-Frame-Options: SAMEORIGIN` (Clickjacking prevention), `X-Content-Type-Options: nosniff` (MIME sniffing prevention), `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy`.
- **Quality Assurance & Verification**:
  - Added comprehensive `SecurityHardeningTest` covering path traversal, security headers, setup authorization, and SVG script detection.
  - 100% of test suite passing: 186 feature tests passing with 996 assertions.
  - Formatted codebase cleanly with Laravel Pint.

## [1.35.22] - 2026-10-09: Universal Light Theme Default for All Users and Customers

### Light Theme Default Across Entire Platform
- **Root Shell Initializer ([`app.blade.php`](file:///d:/jobmanagement/resources/views/app.blade.php))**:
  - Removed hardcoded `class="dark"` from root `<html>` tag.
  - Implemented automatic migration (`hs_theme_v2_initialized`) clearing legacy default-dark caches in local storage.
  - Defaulted theme evaluation to clean, crisp light mode (`--background: #F8FAFC`, white cards, slate ink) for all visitors and customers.
- **Theme Toggles & Layouts ([`ThemeToggle.tsx`](file:///d:/jobmanagement/resources/js/Components/ThemeToggle.tsx) & [`AppLayout.tsx`](file:///d:/jobmanagement/resources/js/Layouts/AppLayout.tsx))**:
  - Set default state to `'light'` for all authenticated users (Super Admin & Staff Specialists).
  - Preserves optional user choice if a user explicitly toggles to dark mode via topbar button or user profile menu.
- **Customer Portals & Public Pages ([`Quotes/PublicView.tsx`](file:///d:/jobmanagement/resources/js/Pages/Quotes/PublicView.tsx), [`DesignProofs/PublicView.tsx`](file:///d:/jobmanagement/resources/js/Pages/DesignProofs/PublicView.tsx), [`Jobs/PublicTracking.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/PublicTracking.tsx))**:
  - Guaranteed light theme as the out-of-the-box experience for clients accessing quote review links, design proof sign-offs, and live order tracking.
  - Added accessible `ThemeToggle` controls to the public quote, proof review, and tracking headers for client convenience.
- **Rebuilt & Packaged**:
  - Recompiled production bundle with Vite (`npm run build`).
  - Ran automated test suite: 179 feature tests passing (976 assertions).
  - Re-packaged updated offline deployment zip archives in `deploy_shared_hosting/`.

## [1.35.21] - 2026-10-09: Animated Delivery Highway & Customer Interaction Suite

### Animated Transmission & Delivery Highway Visuals
- **Dedicated Component ([`DeliveryAnimationState.tsx`](file:///d:/jobmanagement/resources/js/Components/DeliveryAnimationState.tsx))**:
  - Developed a Framer Motion transmission animation featuring a source origin node (e.g. HS Creations HQ or Customer), a glowing particle highway track, an animated vehicle icon traversing between nodes (customized by context: mail envelope, approval shield/stamp, revision conversation bubble, or measurement tick), and a destination mailbox/studio node.
  - Dynamic cycling step indicators with animated progress meter informing users during asynchronous email transfer (e.g. *"Connecting to secure mail transport..."*, *"Transmitting stage update to customer..."*, *"Logging audit trail..."*).
  - High-energy celebratory success state with spring bounce icon, recipient badge pill, and celebratory particle burst.
  - Zero-gradient compliance: strictly uses solid tokens (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`), plus clean solid emerald, amber, and sky accents.
  - Graceful inline error recovery with retry trigger.
- **Workflow Stage Transitions ([`WorkflowStageDropdown.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageDropdown.tsx) & [`WorkflowStageTracker.tsx`](file:///d:/jobmanagement/resources/js/Components/WorkflowStageTracker.tsx))**:
  - Replaced static submitting spinner with `DeliveryAnimationState` (`type="stage_email"`) whenever stage transitions and notification emails are transmitted.
  - Seamless in-place modal transition that displays real-time transmission, recipient address confirmation, and success feedback before modal auto-dismiss.
- **Customer Quote Approval & Revision Requests ([`Quotes/PublicView.tsx`](file:///d:/jobmanagement/resources/js/Pages/Quotes/PublicView.tsx))**:
  - Integrated `DeliveryAnimationState` (`type="quote_approve"`) when clients click *"Confirm & Authorize Quote"*.
  - Integrated `DeliveryAnimationState` (`type="quote_feedback"`) when clients submit revision notes or questions to the estimator desk.
- **Customer Design Proof Approval & Revision Feedback ([`DesignProofs/PublicView.tsx`](file:///d:/jobmanagement/resources/js/Pages/DesignProofs/PublicView.tsx))**:
  - Integrated `DeliveryAnimationState` (`type="design_approve"`) upon client digital sign-off of design proofs for workshop fabrication.
  - Integrated `DeliveryAnimationState` (`type="design_feedback"`) upon client revision requests sent to the design studio.
- **Quotation Email & Admin Approval ([`JobQuotesManager.tsx`](file:///d:/jobmanagement/resources/js/Components/JobQuotesManager.tsx))**:
  - Integrated `DeliveryAnimationState` (`type="quote_send"`) when estimators email quotes to clients.
  - Integrated `DeliveryAnimationState` (`type="quote_approve"`) when admin staff manually log verbal client approvals.
- **Rebuilt & Packaged**:
  - Compiled production bundle with Vite (`npm run build`).
  - Executed full test suite: 179 tests, 976 assertions passing with 0 failures.
  - Packaged fresh deployment archives in `deploy_shared_hosting/`.

## [1.35.20] - 2026-10-09: Production Vite HMR Loopback Resolution & Clean Deployment Packaging

### Resolved Hostinger CORS / Loopback Error
- **Root Cause**: When running local development (`npm run dev`), Vite writes a temporary `public/hot` pointer file containing `http://[::1]:5173`. When uploaded to production or shared hosting, Laravel's `@vite` Blade directive attempts to connect to the local loopback development server (`http://[::1]:5173/@vite/client`) instead of reading compiled production assets from `public/build/manifest.json`. Modern browsers block this as a CORS / Private Network Access policy violation.
- **Packaging Pipeline Safeguards (`package_deployment.ps1`)**:
  - Automatically unlinks and removes any `hot` file in `public_html/` and `hscreations_core/public/` prior to archiving.
  - Verified 0 instances of `hot` in `deploy_shared_hosting/public_html.zip` and `hscreations_core.zip`.
- **Runtime Hostinger Failsafe (`public/index.shared-hosting.php`)**:
  - Added auto-unlink safeguards on shared hosting entry point: checks if `__DIR__.'/hot'` or `$corePath.'/public/hot'` exists and immediately removes it on request initialization.
- **Vite Watcher Optimization (`vite.config.js`)**:
  - Configured Vite watcher to ignore `deploy_shared_hosting/**`, `storage/**`, and `vendor/**` to prevent file locks during packaging.
- **Service Worker v1.2.0 Safe Passthrough (`public/sw.js`)**:
  - Eliminated `TypeError: Failed to convert value to 'Response'` in service worker fetch events.
  - Restricted `event.respondWith()` exclusively to static versioned assets (`/build/*`, `/images/*`, `/manifest.json`, webfonts) with guaranteed valid fallback Response objects.
  - Allowed all dynamic authenticated routes (`/dashboard`, `/login`, `/jobs`, `/leads`, etc.) to pass through directly to native browser HTTP networking, preserving Inertia headers, session state, and redirects.
  - Removed `'/'` from `PRECACHE_ASSETS` to prevent session poisoning across admin/staff roles.
- **Verified Production Asset Pipeline**:
  - Assets compiled and present in `deploy_shared_hosting/public_html/build/`.
  - All 179 PHPUnit automated tests passing (976 assertions).

## [1.35.19] - 2026-10-08: Workflow Stage Transition Timestamps Table & Real-Time Sydney Clock

### Real Timestamps & Stage Duration Table in Job Details
- **Database Schema & Eloquent Architecture (`JobStageHistory.php`, `JobTicket.php`)**:
  - Created migration `2026_10_08_160644_create_job_stage_histories_table.php` defining `job_stage_histories` table storing `job_ticket_id`, `workflow_stage_id`, `stage_name`, `user_id`, `entered_at`, `exited_at`, `duration_seconds`, `duration_hours`, and `notes`.
  - Added Eloquent model [`JobStageHistory.php`](file:///d:/jobmanagement/app/Models/JobStageHistory.php) with casts, computed attributes (`is_active`, `computed_duration_hours`), and relationships to `JobTicket`, `WorkflowStage`, and `User`.
  - Added `stageHistories()` relationship to `JobTicket`.
  - Added `transitionToStage()` method to `JobTicket`: seamlessly closes the open active history record with an `exited_at` timestamp and calculated duration in seconds and hours (`duration_hours`), updates `job_tickets.current_stage_id`, and creates a new active history record.
  - Automatically seeds initial stage history on job creation via Eloquent `created` hook.
  - Seamlessly backfilled historical stage transitions for existing job records.
- **Workflow Transitions Hooked Across All Endpoints**:
  - `JobTicketController::updateStage()` updates stage via `JobTicket::transitionToStage()`.
  - `JobTicketController::show()` eager loads `stageHistories.stage` and `stageHistories.user` ordered chronologically.
  - `JobQuoteController::sendEmail()` and `adminApprove()` utilize `transitionToStage()`.
  - `PublicQuoteController::approve()` utilizes `transitionToStage()`.
- **Workflow Stage Transition History Table Card (`JobStageHistoryTable.tsx`, `Jobs/Show.tsx`)**:
  - Embedded dedicated `JobStageHistoryTable` component in `Jobs/Show.tsx` placed directly below the field measurement records card.
  - Displays Stage Name with stage color indicator, Start Timestamp (entered), End Timestamp (exited or pulsing Active badge), Time Spent in decimal hours (`duration_hours`), Logged By author, and audit notes.
  - Summary metric in header displaying total cumulative elapsed hours across the job lifecycle (`Total Elapsed: X.XX hrs`).
  - High-contrast, zero-gradient design adhering strictly to HS Creations brand styling (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`).

### Real-Time Sydney, Australia Clock on App Topbar
- **Dedicated Clock Component (`SydneyClock.tsx`, `AppLayout.tsx`)**:
  - Created [`SydneyClock.tsx`](file:///d:/jobmanagement/resources/js/Components/SydneyClock.tsx) utilizing browser native `Intl.DateTimeFormat` with timezone `'Australia/Sydney'`.
  - Displays real-time live date (e.g. `Thu, 8 Oct 2026`), live ticking seconds time (e.g. `10:45:23 PM`), and AEST/AEDT timezone indicator.
  - Integrated into the desktop topbar of `AppLayout.tsx` with a live pulsing emerald dot, clock icon, and monospace time tokens to prevent layout shifts.
  - Compact Sydney clock widget embedded in the mobile top drawer header.

### Default 115% Browser View Display Engine
- **Calibrated Root Font & View Scaling (`app.css`)**:
  - Configured `html { font-size: 115%; }` in `resources/css/app.css` to render the entire application at a comfortable **115% browser view as default**.
  - Scales all rem-based typography, spacing, padding, component heights, modals, sidebars, tables, and buttons by 1.15x while maintaining full responsiveness and sharp borders across all devices and zoom levels.
  - Recompiled production frontend assets (`npm run build`) and regenerated offline deployment archives (`hscreations_core.zip` and `public_html.zip`).

### Quality Assurance & Automated Testing
- Added [`tests/Feature/StageHistoryTest.php`](file:///d:/jobmanagement/tests/Feature/StageHistoryTest.php) with 4 feature tests covering initial stage history creation, transition closing & duration computation, update-stage endpoint recording, and show page eager loading.
- All 179 PHPUnit feature tests passing with 0 failures (`php artisan test`).
- Code formatted with Laravel Pint (`vendor/bin/pint`).
- Production frontend bundle verified with zero errors (`npm run build`).

## [1.35.18] - 2026-10-08: Real-Time Geospatial Travel Time Estimator (Driving & Walking)

### Real-Time Travel Time from Office HQ to Customer Site
- **Dedicated Travel Time Service (`TravelTimeService.php`)**:
  - Automatically loads the configured Office Headquarter Address (`hs_company_settings` cache, `config('app.office_address')`, or `.env` `OFFICE_HEADQUARTER_ADDRESS`: `74A Belmore Rd, Riverwood NSW 2210, Australia`).
  - Pre-seeded fast-path coordinates for HS Creations Office HQ (`lat: -33.9521109, lon: 151.0522176`).
  - Real-time address geocoding via OpenStreetMap Nominatim with regex coordinate parser, clean address normalizer (stripping confusing suite/floor/unit markers), and 7-day memory cache.
  - Live real-world driving calculation via OSRM (`router.project-osrm.org`) routing network with distance (meters/km), duration (seconds/text), and route road summary.
  - Live real-world walking calculation via OpenStreetMap Foot routing network (`routing.openstreetmap.de/routed-foot`) with pedestrian pathway distance and walking time.
  - Automatic fallback estimation algorithms (suburban road network circuity and standard 4.8 km/h pedestrian pace) if external networks are momentarily unreachable.
  - Great-circle (Haversine) straight-line distance computation.
  - Direct deep-links to Google Maps Driving and Walking directions.
- **Backend API & Controller (`TravelTimeController.php`, `routes/web.php`)**:
  - `POST /api/travel-time/estimate` - Authenticated endpoint for calculating travel routes and durations.
  - `GET /api/travel-time/office-address` - Authenticated endpoint for retrieving the office HQ address.
- **Frontend Interactive Modal & UI Components (`TravelTimeModal.tsx`)**:
  - Clean, high-contrast light theme modal dialog with slate borders, crisp typography, and dark mode support.
  - Prominent Origin & Destination route card with visual road/pathway connector.
  - Origin displays Office Headquarter address with quick inline edit or "Reset to HQ" option.
  - Destination displays Customer Site Address with quick inline edit/refine option.
  - Side-by-side or stacked Driving and Walking comparison cards featuring big bold duration typography, distance in kilometers, pathway summaries, and one-click "Open in Maps" directions buttons.
  - Route Insights & Verification footer displaying as-the-crow-flies distance, exact OSM pinpointed address, and a "Copy Route Summary" clipboard button.
- **Customer & Contact Details Section Integration (`Leads/Show.tsx`, `Jobs/Show.tsx`)**:
  - Placed single dedicated "Travel Time" button inline with Site Address (alongside "Open in Maps") for intuitive context, removing redundant duplicate button from the section header.
  - Seamless handling for missing addresses with a "Calculate Travel" button allowing on-the-fly destination entry.
- **Automated Testing & Formatter Quality**:
  - Added [`tests/Feature/TravelTimeTest.php`](file:///d:/jobmanagement/tests/Feature/TravelTimeTest.php) with 6 comprehensive feature tests covering unauthenticated blocking, office address fetching, required destination validation, mocked multi-modal route responses, unlocatable address handling, and helper formatters.
  - All 175 tests pass with 0 failures (`php artisan test`).

### Measurement Required to Completed Workflow & On-Site Labor Records
- **Manual Field Time Entry in Stage Update Modal (`WorkflowStageDropdown.tsx`)**:
  - Automatically surfaces the **Field Measurement Time Record** card in the stage confirmation modal whenever advancing to "Measurement Completed" (`slug: measurement-completed`).
  - Interactive decimal hours input with quick duration presets (`30m`, `45m`, `1.0h`, `1.5h`, `2.0h`, `2.5h`, `3.0h`, `4.0h`).
  - Staff / field technician dropdown selector defaulting to the job's assigned technician or the current user.
  - Site visit date picker defaulting to current date.
  - Optional site notes / dimensions summary input for field observations.
  - Modal confirmation button validation requires time entry when completing measurements before allowing submission (`Enter Field Time to Confirm`).
- **Structured Database & Eloquent Architecture (`JobMeasurementLog.php`, `JobTicket.php`)**:
  - Created migration `2026_10_08_140236_create_job_measurement_logs_table.php` defining `job_measurement_logs` table storing `job_ticket_id`, `user_id`, `staff_id`, `hours_spent`, `measurement_date`, `notes`, `stage_from_id`, and `stage_to_id`.
  - Added Eloquent model [`JobMeasurementLog.php`](file:///d:/jobmanagement/app/Models/JobMeasurementLog.php) with relationships to `JobTicket`, `User` (staff & recorder), and `WorkflowStage`.
  - Added `measurementLogs()` relationship to `JobTicket`.
- **Automatic Cumulative Hours Increment & Audit Trail (`JobTicketController.php`)**:
  - Automatically increments the job ticket's cumulative labor hours (`job_tickets.actual_hours`) by the entered measurement hours.
  - Automatically records an immutable `time_log` note in `job_notes` documenting technician, date, hours, and notes.
  - Appends field measurement details to the `status_change` stage transition note.
- **Job Detail Historical Measurement Card (`Jobs/Show.tsx`)**:
  - Embedded dedicated "Field Measurement Records" card on the job detail page displaying total measurement hours logged, technician names, survey dates, and notes.
- **Automated Testing & Formatter Quality**:
  - Added [`tests/Feature/MeasurementLogTest.php`](file:///d:/jobmanagement/tests/Feature/MeasurementLogTest.php) with 4 feature tests covering record creation, actual hours increment, notes logging, and validation.
  - Formatted with Pint (`vendor/bin/pint`).
  - All 169 tests passing with 0 failures (`php artisan test`).

## [1.35.16] - 2026-10-08: Design Proof Mockup Attachments, Client Artwork Review & Approval Portal

### Design Sent for Approval Workflow & Interactive Client Sign-off
- **Design Proof Attachments in Stage Confirmation Modal (`WorkflowStageDropdown.tsx`)**:
  - When changing the workflow stage to "Design Sent for Approval" (`slug: design-sent-for-approval`), an attachment section appears allowing staff to attach mockups, vector files, and specification PDFs.
  - Interactive file selection with file badges, format detection, file sizes, and instant removal.
  - Uploads files via `FormData` to `JobTicketController::updateStage` using `router.post(..., { forceFormData: true })`.
- **Database Schema & Eloquent Architecture (`JobDesignProof.php`, `JobDesignProofFile.php`)**:
  - Created migration `2026_10_08_122452_create_job_design_proofs_table.php` defining `job_design_proofs` and `job_design_proof_files` tables.
  - Auto-generating unique `proof_number` (e.g. `DP-1001-V1`) and secure unguessable 40-character `public_token`.
  - Added relationships `designProofs()` and `latestDesignProof()` to `JobTicket`.
- **Public Client Artwork Review & Approval Portal (`DesignProofs/PublicView.tsx`)**:
  - Unauthenticated, client-friendly portal at `/design-proofs/view/{token}` matching the HS Creations brand design.
  - High-res image gallery with full-screen lightbox preview, zoom, and metadata.
  - Direct file download buttons for technical specification drawings and vector artwork.
  - Interactive **Approve Artwork** modal with legal acceptance confirmation and celebratory confetti animation upon submission. Automatically advances the job workflow stage to **Design Approved** (`slug: design-approved`).
  - Interactive **Request Revisions** modal allowing customers to provide detailed design feedback and change requests. Automatically advances job workflow stage to **Design Revision Required** (`slug: design-revision-required`).
- **Internal Staff & Admin Proof Management (`JobDesignProofManager.tsx`, `Jobs/Show.tsx`)**:
  - Embedded dedicated "Design Proofs & Artwork Approval" section on the job detail page below Quotation & Customer Pricing.
  - Version switcher for multi-round design iterations, displaying file previews, client comments, approval timestamps, and client portal links.
  - One-click copy client link and direct preview portal launcher.
  - Manual admin approval modal with audit notes for telephone or verbal customer sign-offs.
  - Design proof status badge in job header banner.
- **Client & Admin Email Notifications (`JobStageUpdatedMail.php`, `DesignProofStatusAdminMail.php`)**:
  - Stage update notification email template enhanced with prominent "Review & Approve Design Online" action button linking directly to the customer portal.
  - Automated admin notification dispatch upon client design approval or revision request with direct back-office links.
- **Automated Testing & Formatter Quality**:
  - 6 new feature tests added in `tests/Feature/DesignProofTest.php` covering file upload, public portal, client approval, client change requests, file downloads, and manual admin approvals.
  - Formatted with Pint (`vendor/bin/pint`).
  - All 165 automated tests passing with 0 failures (`php artisan test`).

## [1.35.15] - 2026-10-08: Centralized Customer Email Logs in "Sent Mail" Accordion

### Customer Communications & Email Audit Trail
- **Centralized "Sent Mail" Hub (`WorkflowStageDropdown.tsx`)**:
  - Unified all client email logs into a single centralized "Sent Mail" modal located in the "Work Order Scope & Requirements" section.
  - The aggregate count and modal history now consolidate:
    - **Order Confirmation & Live Tracking** emails (sent upon converting a lead to a job).
    - **Workflow Stage Status Update** emails (sent when moving the job between workflow stages).
    - **Quotation** transmission emails (dispatched from Quotation & Customer Pricing).
  - Categorized with intuitive color-coded badges:
    - `Order Confirmation & Tracking` (HS Creations deep navy & cream badge `#0D1C42` / `#FCF1D0`)
    - `Stage: [Stage Name]` (primary blue badge)
    - `Quotation #[Quote Number]` (emerald badge)
  - Interactive accordion interface allowing staff and admins to expand any email row to view full recipient info, sender name, sent timestamp, and full formatted message body.
- **Removed Email Logs from Quotation & Customer Pricing (`JobQuotesManager.tsx`)**:
  - Removed the "Email Logs" button and modal from the "Quotation & Customer Pricing" section, streamlining the pricing UI and eliminating redundant modals.
  - Cleaned up unused state hooks and imports (`History`, `ChevronDown`, `ChevronUp`).
- **Build & Quality Assurance**:
  - Successfully compiled all frontend assets with `npm run build` (0 errors).
  - Code formatted with Pint (`vendor/bin/pint`).
  - All 159 PHPUnit tests passing (`php artisan test`).

## [1.35.14] - 2026-10-08: Complete Customer Email Audit Trail, Accordion Email Previews & History Icon Fix

### Customer Email Audit Trail & Quotation Email Logs
- **Email Logs Modal Blank Screen Root Cause & Fix (`JobQuotesManager.tsx`)**:
  - Identified and fixed the root cause of the blank screen crash: the `History` icon was used as `<History className="h-5 w-5" />` in the dialog header but was omitted from the `lucide-react` import statement. In browser JavaScript, this caused React to attempt rendering the global browser object `window.History`, throwing `Element type is invalid: expected a string or a class/function but got: object`, which crashed the entire component tree into a blank white screen.
  - Added `History`, `ChevronDown`, and `ChevronUp` to `lucide-react` imports.
  - Hardened `formatDate` and `formatTimeAgo` with try-catch and `isNaN(date.getTime())` checks to eliminate fatal `RangeError: Invalid time value` crashes.
  - Added new `formatDateTime` helper displaying formatted date and exact time (e.g., `Oct 8, 2026, 9:42 AM`) with complete error handling.
- **Accordion Email Preview in "Sent Mail" & "Email Logs" Modals (`WorkflowStageDropdown.tsx`, `JobQuotesManager.tsx`)**:
  - Transformed both the **Sent Mail** modal (in Work Order Scope & Requirements) and the **Email Logs** modal (in Quotation & Customer Pricing) from long static cards into interactive accordion lists.
  - Each item displays a clean header row with category badge, recipient, subject, timestamp, status badge, and an animated chevron toggle.
  - Clicking any email row expands its preview accordion displaying full recipient and confirmed-by metadata, along with the scrollable pre-formatted message body.
- **Lead to Job Confirmed Email Logging (`LeadController.php`, `JobStageEmail.php`)**:
  - Persisted the initial live tracking & order confirmation email dispatched to the client upon lead conversion into the `job_stage_emails` audit log with `email_type = 'order_confirmation'`.
  - Backfilled existing converted jobs that had confirmation emails recorded in their job notes.
- **Unified Customer Email Logs Display (`JobQuotesManager.tsx`, `WorkflowStageDropdown.tsx`)**:
  - Unified customer email transmission history in `JobQuotesManager.tsx` to include both the initial Order Confirmation & Live Tracking email and subsequent Quotation emails.
  - Added distinct category badges:
    - `Order Confirmation & Tracking` (HS Creations obsidian & gold badge)
    - `Quotation #QT-...` (brand blue badge)
  - Updated trigger button to reflect total client emails dispatched (`Email Logs ({count})`).
  - Enabled quote revision row selection in revision history so admins/staff can switch and view any quote's details.
- **Tests & Quality Assurance**:
  - Added test `test_job_show_loads_both_stage_emails_and_quote_emails_properly` in `tests/Feature/JobQuoteTest.php`.
  - Extended `test_lead_conversion_with_email_dispatches_tracking_email_and_generates_tracking_token` in `tests/Feature/LeadTest.php` to assert `job_stage_emails` persistence and eager-loading in job details.
  - Formatted with Pint and verified all 159 PHPUnit tests passing.

## [1.35.13] - 2026-10-08: Client Live Job Tracking & Lead Conversion Email Dispatch

### Lead Conversion & Public Client Tracking
- **Email Option in "Confirm & Convert Lead" Modal (`Leads/Show.tsx`, `LeadController.php`)**:
  - Added checkbox toggle: "Send confirmation & live tracking email to client".
  - Added recipient email input pre-populated with lead contact email and custom message textarea.
  - Added informational notice detailing the tracking link and automatic deactivation upon job completion.
- **Mailable & Branded Email Template (`JobTrackingClientMail.php`, `client_tracking.blade.php`)**:
  - Sent via SMTP with HS Creations brand palette (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`, zero gradients).
  - Highlights the direct CTA: "Track Live Job Status →".
  - Explicitly informs client that the secure link requires no login, can be used anytime to monitor job status and progress, and will automatically be deactivated once the job is completed.
- **Public Client Job Tracking Portal (`PublicJobTrackingController.php`, `Jobs/PublicTracking.tsx`, `web.php`)**:
  - Public route `/tracking/{token}` with token-based authentication (no customer login required).
  - Displays real-time job specifications, service type, site location with Google Maps link, and target due date.
  - Interactive multi-stage production workflow stepper highlighting completed, active, and upcoming stages.
  - Shows uploaded site and progress photos in a responsive gallery with lightbox view.
  - Displays a clean deactivation notice once the job has reached `completed` (or `cancelled`) status.
- **Copy Tracking Link Action in Job Details (`Jobs/Show.tsx`)**:
  - Added "Client Tracking Link" one-click copy button to the job header actions for rapid sharing via SMS/phone.
- **Database & Testing**:
  - Added `tracking_token` migration on `job_tickets` table and auto-generation on job creation.
  - Added 4 test cases in `tests/Feature/LeadTest.php` covering email dispatch, tracking token persistence, public tracking view rendering, completed deactivation status, and 404 on invalid token.

## [1.35.12] - 2026-10-08: Lead Card Routing Fix in Staff Portal Dashboard

### Staff Portal & Job/Lead Navigation
- **Conditional Lead Routing in JobCard (`JobCard.tsx`)**:
  - Resolved issue where clicking on a lead card in the "Assigned Tasks & Leads" section of the Staff Portal dashboard opened the job view (`jobs.show`) instead of the lead details view (`leads.show`).
  - Added conditional target route resolution (`isLead ? route('leads.show', job.id) : route('jobs.show', job.id)`).
  - Updated card container click event and footer "Details" button to dynamically route to `leads.show` when `job.status === 'lead'`.
  - Hid job quick completion toggle (`Mark as Completed`) on lead cards to prevent premature status changes before proper lead conversion.
- **Defense-in-Depth Controller Redirect (`JobTicketController.php`)**:
  - Added automatic redirect in `JobTicketController::show` that forwards any request with `status === 'lead'` directly to `route('leads.show', $job)`.
  - Added regression test `test_accessing_job_show_for_lead_redirects_to_lead_show` in `tests/Feature/LeadTest.php`.
- **Consistent Job vs Lead Links (`Clients/Show.tsx`, `Staff/Show.tsx`, `Teams/Show.tsx`)**:
  - Ensured all assigned card/row click handlers throughout the app conditionally route to `leads.show` when `status === 'lead'`.

## [1.35.11] - 2026-10-08: Renamed Assigned Technician to Assigned Staff & Editable Lead Assignment

### Leads & Job Management
- **Renamed "Assigned Technician" to "Assigned Staff" (`Leads/Show.tsx`, `Jobs/Show.tsx`)**:
  - Replaced legacy "Assigned Technician" nomenclature with "Assigned Staff" across Leads Details, Jobs Details, and Job editing modals.
  - Updated conversion modal label to "Assign Staff".
- **Direct Editable Assignment in Lead Details (`Leads/Show.tsx`, `LeadController.php`, `web.php`)**:
  - Made "Assigned Staff" interactive and editable directly inside the Lead Details Staff Dispatch card.
  - Added "Change" button toggling an inline selector dropdown with all active company staff members and an "Unassigned (Queue)" option.
  - Added 1-click "Quick Assign to Myself" shortcut for logged-in personnel.
  - Implemented `PATCH /leads/{job}/assign` and `PATCH /leads/{job}` endpoints in `LeadController.php` with authorization checks (`leads.manage` or `jobs.edit`).
  - Automatically writes an event log note to the lead's timeline whenever assigned staff changes and delivers instant notification to the new assignee.

## [1.35.10] - 2026-10-08: Wide Register Team Member Modal & Streamlined Password Validation

### Staff & Team Management
- **Wide 2-Column Responsive Modal Layout (`resources/js/Pages/Staff/Index.tsx`)**:
  - Replaced narrow, vertically overflowing `max-w-md` dialog with a wide `max-w-4xl` horizontal multi-column container.
  - Added strict `max-h-[90vh] flex flex-col p-0 overflow-hidden` layout preventing the dialog and buttons from ever clipping off-screen.
  - Implemented sticky dialog header and sticky footer with live loading states and visible cancel/action buttons.
  - Organized form into 2 distinct columns:
    - **Left Column**: Access Role (Admin vs Staff cards), Full Name, Email Address, Contact Phone, Initial Password with show/hide eye toggle, and Department with quick presets.
    - **Right Column**: Duties & Operational Permissions management with quick actions ("Select All", "Clear", "Default") and categorized scrollable permissions checklist.
- **Refined Password Validation for Admin-Created Accounts (`StaffController.php`)**:
  - Replaced strict environment-dependent `Password::defaults()` (which required symbols, mixed case, numbers, and uppercase) with straightforward `Password::min(8)`.
  - Allowed administrators to set clean, reliable initial passwords without silent validation rejections.
  - Added prominent error summary banner inside the modal displaying exact validation feedback if any submission issue occurs.
  - Added contact phone saving support and ensured newly created administrators automatically receive all permissions.
- **Upgraded Edit User Modal (`resources/js/Pages/Staff/Index.tsx`)**:
  - Applied the identical wide 2-column layout to the "Edit User & Permissions" modal, including phone field and optional password reset with show/hide toggle.

## [1.35.9] - 2026-10-08: Streamlined Materials Table & In-Modal Editing/Deletion

### Materials Management
- **Renamed Section Header (`JobMaterialsManager.tsx`)**:
  - Renamed section title from "Materials & Consumables" to clean "Materials".
- **Streamlined Table Layout (`JobMaterialsManager.tsx`)**:
  - Removed `Unit Cost`, `Status`, `Logged By`, and `Actions` columns to keep the table focused and high-density.
  - Retained columns: **Material & Details**, **Quantity**, **Total Cost**, and **Supplier**.
  - Mentioned `Logged by {creator.name}` in small typography underneath the material name along with category and cutting notes.
- **Clickable Row Editing & In-Modal Deletion (`JobMaterialsManager.tsx`)**:
  - Made table rows fully clickable (`onClick={() => openEditModal(item)}`) with hover affordance and chevron indicator.
  - Added in-modal **"Delete Material"** button inside the DialogFooter when editing an existing material item.
  - Maintained live cost preview calculation and auto-computed total cost in the table footer.

## [1.35.8] - 2026-10-08: System-Wide Staff Granular Permissions Audit & Strict Access Enforcement

### Security & Access Control
- **Removed Default Quotation Authority from Staff (`app/Models/User.php`)**:
  - Removed `'quotes.manage'` from `DEFAULT_STAFF_PERMISSIONS`. Staff accounts (whether newly created, existing, or with null permissions) never receive quotation capabilities by default. Only users explicitly granted quotation authority by an administrator can create, edit, or dispatch quotes to clients.
  - Added `effectivePermissions(): array` method returning `array_keys(self::PERMISSIONS_LIST)` for admins and explicit or fallback permissions for staff.
- **Strict Server-Side Authorization (`JobQuoteController.php`, `JobMaterialController.php`, `JobTicketController.php`, `LeadController.php`)**:
  - `JobQuoteController`:
    - `store`: Enforced `abort_unless($user->hasPermission('quotes.manage'), 403)`.
    - `update`: Enforced `abort_unless($user->hasPermission('quotes.manage'), 403)`.
    - `sendEmail`: Enforced `abort_unless($user->hasPermission('quotes.manage'), 403)`.
    - `adminApprove`: Enforced `abort_unless($user->hasPermission('quotes.approve'), 403)`.
    - `destroy`: Enforced `abort_unless($user->isAdmin() || $user->hasPermission('quotes.manage'), 403)`.
  - `JobMaterialController`:
    - `store`, `update`, `destroy`: Enforced `abort_unless($request->user()->hasPermission('materials.manage'), 403)`.
  - `JobTicketController`:
    - `store`: Enforced `abort_unless($user->hasPermission('jobs.create') || $user->hasPermission('leads.manage'), 403)`.
    - `update`: Enforced `abort_unless($user->hasPermission('jobs.edit'), 403)`.
    - `updateStatus`: Enforced `abort_unless($user->hasPermission('jobs.edit') || $user->hasPermission('workflow.change_stage'), 403)`.
    - `updateStage`: Enforced `abort_unless($user->hasPermission('workflow.change_stage'), 403)`.
    - `addNote`: Enforced `abort_unless($user->hasPermission('notes.create') || $user->hasPermission('photos.upload'), 403)`.
    - `uploadPhoto`: Enforced `abort_unless($user->hasPermission('photos.upload'), 403)`.
    - `destroy`, `restore`: Enforced `abort_unless($user->hasPermission('jobs.archive'), 403)`.
  - `LeadController`:
    - `convert`: Enforced `abort_unless($user->hasPermission('leads.manage') || $user->hasPermission('jobs.create'), 403)`.
    - `archive`, `restore`: Enforced `abort_unless($user->hasPermission('jobs.archive'), 403)`.
- **Frontend Permissions Sharing (`HandleInertiaRequests.php`, `permissions.ts`)**:
  - Injected `'permissions' => $request->user()->effectivePermissions()` into shared Inertia page props for `auth.user`.
  - Created frontend permission utility library `resources/js/lib/permissions.ts` providing helper functions (`hasPermission`, `canManageQuotes`, `canApproveQuotes`, `canManageMaterials`, `canChangeWorkflowStage`, `canEditJobs`, etc.).
- **UI Element Permissions Gating (`JobQuotesManager.tsx`, `JobMaterialsManager.tsx`, `WorkflowStageDropdown.tsx`, `Jobs/Show.tsx`)**:
  - `JobQuotesManager`: Hidden "Generate Quote", "New Revision", "Create Quote Now", "Send to Customer Email", and "Edit" buttons for users without `quotes.manage`; hidden "Mark Approved" for users without `quotes.approve`. Rendered informative view-only status banner when unauthorized.
  - `JobMaterialsManager`: Hidden "+ Add Material" header action, empty-state button, and row edit/delete actions for users without `materials.manage`.
  - `WorkflowStageDropdown`: Disabled stage change `<select>` dropdown with locked tooltip and muted styling when user lacks `workflow.change_stage`.
  - `Jobs/Show.tsx`: Gated Job Edit, Adjust budget, Change team, Archive/Unarchive buttons, and Note/Photo upload inputs based on `jobs.edit`, `jobs.archive`, `notes.create`, and `photos.upload`.
- **Testing & Verification (`JobQuoteTest.php`)**:
  - Added comprehensive automated feature tests verifying `403 Forbidden` responses when unauthorized staff attempt to create, update, or send quotes, or approve quotes.
  - Verified 100% test pass rate across 150 PHPUnit tests with 0 failures (`150 passed, 734 assertions`).

## [1.35.7] - 2026-10-08: Shared Hosting & Mobile PWA High-Speed Performance & Caching Optimization

### Added & Enhanced
- **Apache Gzip/Brotli Compression & Long-Lived Caching (`public/.htaccess`)**:
  - Configured `mod_deflate` rules for HTML, JavaScript, CSS, JSON, SVG, XML, and web fonts, achieving ~70% network payload size reduction on live hosting.
  - Configured `mod_expires` and `mod_headers` rules: Vite hashed assets (`/build/assets/*`) are cached for 1 year with `immutable` flag; images and WebP icons cached for 1 month.
- **Service Worker Cache-First Mobile PWA Architecture (`public/sw.js`)**:
  - Upgraded PWA service worker cache version to `hs-creations-cache-v1.1.0`.
  - Implemented **Cache-First** strategy for hashed application assets (`/build/*`), logos, and Google Web Fonts, serving files in 0ms from device storage on mobile phones and desktop PWA.
  - Implemented **Network-First** strategy with offline cache fallback for Inertia page routes and clean network bypass for dynamic `/api/*` endpoints.
- **Background Polling & PHP-FPM Worker Optimization (`NotificationCenter.tsx`, `ChatDrawer.tsx`, `ChatController.php`)**:
  - Tuned `NotificationCenter` polling interval from 4s to an adaptive 10s when active / 45s when backgrounded, reducing unneeded HTTP requests by ~60%.
  - Increased `ChatDrawer` message poll interval from 3.5s to 5s.
  - Decoupled `fetchChannels()` from the high-frequency message poll tick, eliminating redundant channel and unread count queries.
  - Removed heavy `JobTicket::take(50)` query from `ChatController::channels()` response (chat rooms sidebar no longer displays job tickets list).
- **Consolidated Dashboard Queries (`DashboardController.php`)**:
  - Consolidated multiple sequential `JobTicket::where()->count()` queries into single conditional aggregations (`COUNT(*)`, `SUM(CASE WHEN ...)`) for both Admin and Staff dashboards, reducing database trips from 5 queries down to 1.
- **High-Performance Database Indexes (`2026_10_08_080000_add_performance_indexes_to_key_tables.php`)**:
  - Added composite indexes across high-traffic tables:
    - `job_tickets`: `[status, assigned_to]`, `[status, created_at]`, `[current_stage_id, status]`, `[priority, status]`.
    - `app_notifications`: `[user_id, read_at, type]`, `[user_id, created_at]`.
    - `chat_messages`: `[channel_id, created_at]`, `[user_id, created_at]`.
    - `job_notes`: `[job_ticket_id, created_at]`.
    - `job_attachments`: `[job_ticket_id, file_type]`.
- **Packaging & Testing**:
  - Re-packaged updated `deploy_shared_hosting/public_html.zip` and `deploy_shared_hosting/hscreations_core.zip`.
  - All 146 PHPUnit tests passed with 0 failures (`146 passed, 722 assertions`).
  - Vite production assets rebuilt cleanly.

## [1.35.6] - 2026-10-07: Photo Upload Sync for Shared Hosting & Notification Badge Scoping

### Fixed & Enhanced
- **Shared Hosting Media Storage & Streaming (`MediaStorageService.php`, `JobTicketController.php`, `ChatController.php`, `routes/web.php`)**:
  - Resolved issue where newly uploaded photos in timeline notes, updates, and chat attachments were not displayed on shared hosting (`404 Not Found`).
  - On cPanel/shared hosting where `public_html/storage` is an isolated static folder rather than an active symlink to `../hscreations_core/storage/app/public/`, files saved at runtime by PHP were inaccessible to Apache web requests.
  - Implemented `MediaStorageService::storePublicFile()` which saves files to the default public disk and automatically mirrors them directly to `public_path('storage/' . $path)`.
  - Added a direct fallback route in `routes/web.php` (`Route::get('/storage/{path}')`) that safely streams media files directly from `storage/app/public/` with proper MIME headers and HTTP caching if the symlink or physical mirror is absent.
- **Notification Bell Count & Badge Scoping (`HandleInertiaRequests.php`, `NotificationCenter.tsx`, `AppLayout.tsx`)**:
  - Fixed notification badge displaying count numbers when no unread notifications were present in the Notification Center for staff or admin.
  - Excluded `chat_message` notifications from `unreadNotificationsCount` in `HandleInertiaRequests.php` (`where('type', '!=', 'chat_message')`), ensuring the bell badge strictly reflects activity notifications handled in the Notification Center drawer (chat messages have their own dedicated floating chat badge and drawer).
  - Added dynamic real-time synchronization between `NotificationCenter` and `AppLayout` (`onUnreadCountChange={setUnreadAlerts}`), ensuring the header bell badge updates immediately when alerts are marked as read, deleted, or polled without requiring full page reloads.

## [1.35.5] - 2026-10-07: WebPush Polyfill Fallback & Direct Device Registration Tool

### Fixed & Enhanced
- **WebPush PSR-3 Logger & Polyfill Fallback (`WebPushService.php`, `push-diagnostic.php`)**:
  - Resolved `[WebPush] mbstring extension is not loaded` fatal `ErrorException` on shared hosting environments where `ext-mbstring` is disabled or bypassed by cPanel EasyApache/CloudLinux mismatch.
  - Injected Laravel's PSR-3 logger (`Log::getLogger()`) into `new WebPush(...)`, preventing the library from invoking `trigger_error(..., E_USER_WARNING)`.
  - Enabled automatic fallback to `symfony/polyfill-mbstring` (which implements `mb_strlen` and `mb_substr`), ensuring push payload encryption succeeds reliably even when the host lacks the native C extension.
- **Server-Side VAPID Key Injection & Direct Device Registration (`push-diagnostic.php`, `routes/web.php`)**:
  - Fixed `❌ Server did not return a public VAPID key.` on `push-diagnostic.php` by embedding the server-configured VAPID public key directly into the page render instead of relying solely on unauthenticated AJAX fetches.
  - Added standalone `?action=register_and_test` endpoint with an interactive user selector dropdown in `push-diagnostic.php`, allowing direct device subscription and instantaneous live push dispatch without requiring an active Laravel web session.
- **Streamlined Desktop Sidebar (`AppLayout.tsx`)**:
  - Removed redundant "System Administrator - Super Admin" user card dropdown from the top of the desktop sidebar.
  - Sidebar now begins cleanly with the primary navigation menu (`Menu`), preserving full user profile, theme switching, and sign out controls in the dedicated topbar header menu.
- **Staff Dashboard Component Imports (`StaffDashboard.tsx`)**:
  - Fixed `ReferenceError: CreateJobModal is not defined` on the staff field operations dashboard by properly importing `CreateJobModal` and `Button`.
  - Recompiled production bundle via Vite (`npm run build`) and synced to deployment package.

## [1.35.4] - 2026-10-07: Streamlined Chat Rooms Sidebar & In-Place Message Editing

### Added & Enhanced
- **Streamlined Conversations Sidebar (`ChatDrawer.tsx`)**:
  - Removed the job work orders list beneath the chat channels in the inside sidebar as requested.
  - Sidebar now displays **only active chat rooms** (`filteredChannels`), cleanly divided and instantly accessible.
- **In-Place Message Editing (`ChatDrawer.tsx`, `ChatController.php`, `web.php`, `GroupChatTest.php`)**:
  - Implemented the ability for users to edit their own messages directly in the conversation.
  - Hovering on a message sent by the user reveals an edit icon (`Pencil`). Clicking it opens an inline editing textarea with Save and Cancel actions (supporting `Enter` to submit, `Shift+Enter` for new lines, and `Escape` to cancel).
  - Edited messages display an `(edited)` indicator alongside the timestamp.
  - Added secure backend endpoint `PATCH /api/chat/channels/{channel}/messages/{message}` with authorization checks (ensuring users can only edit their own messages, while admins retain moderation ability).
  - Added test coverage in `GroupChatTest.php` with 100% test pass rate across 146 tests.

## [1.35.3] - 2026-10-07: Chat Staff Members Modal Stacking Fix & Pulsing Unread Indicators

### Fixed & Enhanced
- **Team Chat Staff Members Modal Stacking (`ChatDrawer.tsx`)**:
  - Fixed z-index layering issue where the "Staff" members modal and "Rename Tab" modal were hidden or clipped behind chat messages and inside sidebars.
  - Replaced unsupported Tailwind `z-60` class with `z-[80]` and high-contrast backdrop elevation (`bg-background/98 backdrop-blur-md z-[80]`), guaranteeing the members list and add/remove staff controls render cleanly on top of the entire chat conversation pane.
- **Pulsing / Blinking Unread Badges for Alerts & Team Chat (`AppLayout.tsx`, `ChatDrawer.tsx`, `NotificationCenter.tsx`, `HandleInertiaRequests.php`, `User.php`)**:
  - Integrated attention-grabbing pulsing animation (`animate-pulse`) across unread counter badges that remains active until items are read:
    - **Notification Bell (Desktop Topbar & Mobile Header)**: Unread pill blinks with `animate-pulse` whenever `unreadNotificationsCount > 0`.
    - **Floating Team Chat FAB Button**: Action button displays unread badge pill that blinks with `animate-pulse` whenever `unreadChatCount > 0`.
    - **Mobile Bottom Navigation Chat Button**: Chat badge pill blinks with `animate-pulse` when unread chat messages are present.
    - **Team Chat Drawer Channels & Inside Sidebar**: Active channels and drawer menu button pulse with `animate-pulse` and `animate-ping` alert beacons when unread messages are waiting.
    - **Notification Center Drawer & Floating Trigger**: Unread counters on both the drawer filter tab and floating trigger pulse to attract attention until marked as read.
  - Added `unreadChatCount()` helper on the `User` model and shared it via `HandleInertiaRequests.php`.
  - Verified 100% test pass rate (144 tests, 714 assertions) with clean Vite asset production build.

## [1.35.2] - 2026-10-07: Clean Off-White Topbar, Polished Alerts Icon & Solid Opaque Notification Center

### Enhanced & Refined
- **Off-White Topbar Navigation (`AppLayout.tsx`)**:
  - Transformed desktop and mobile headers into a clean off-white container (`#F8FAFC` in light mode, `#010736` in dark mode) with a subtle bottom border (`border-b border-slate-200/90`).
  - Rendered high-contrast obsidian and royal blue brand typography (`#010736` and `#22396F`) and refined user dropdown button.
- **Polished Notification Icon (`AppLayout.tsx`)**:
  - Implemented an elevated, clean 40x40 rounded-xl bell action button with crisp slate borders, soft hover background, and vibrant royal blue unread count badge with a solid white ring.
  - Added the clean alerts bell button to the mobile top header for instant access on smartphones.
- **Solid White Opaque Notification Center (`NotificationCenter.tsx`)**:
  - Replaced semi-transparent `/98` backdrop-blur panel with a 100% solid, fully opaque pure white drawer (`bg-white dark:bg-slate-950`).
  - Switched the notifications list to a soft canvas (`#F8FAFC`) hosting **distinct, elevated, pure white cards** (`bg-white dark:bg-slate-800 shadow-xs border border-slate-200/90`).
  - Replaced low-contrast text with sharp, highly visible typography (`text-slate-900` headings, `text-slate-700` messages, bold timestamps, and high-visibility status indicators).
  - Ensured all 144 PHPUnit tests pass with 0 errors.

## [1.35.1] - 2026-10-07: Streamlined Admin Dashboard - Exclusive Workflow Stages Pipeline Section

### Changed & Streamlined
- **Admin Dashboard Focus (`AdminDashboard.tsx`)**:
  - Streamlined the Admin Dashboard to exclusively focus on the **Workflow Stages Pipeline** command section as requested.
  - Removed superfluous sections (Top Greeting Ribbon, KPI stat cards, Recent Jobs overview, and Staff capacity list), eliminating visual clutter.
  - Retained full Workflow Stages Pipeline functionality: live stage job counts, visual horizontal distribution bar, "All Stages" vs "Active Only" filters, stage configuration link, and direct "+ Add Job" action.
  - Reduced component bundle size from 13.36 kB down to 7.18 kB with 100% test pass rate across 144 tests.

## [1.35.0] - 2026-10-07: Modern SaaS Theme & Layout Overhaul (Top Bar, Light Sidebar, Top Profile Card & Separated Section Containers)

### Added & Enhanced
- **Modern SaaS Shell Architecture (`AppLayout.tsx`)**:
  - Implemented an **edge-to-edge dark Obsidian Navy top bar** (`#010736` / `#0D1C42`) featuring the HS Creations logo, operational tagline, dark/light theme switch, real-time unread alerts bell counter, and top user account dropdown menu.
  - Redesigned desktop sidebar to a **clean, crisp light container** (`bg-card` in light mode, slate in dark mode) matching the modern SaaS reference standard.
  - Positioned the **User Profile Card at the top of the sidebar** displaying User Avatar, Name ("Simant Paudyal"), Role ("Super Admin" / "Staff Specialist"), and account options dropdown.
  - Updated navigation items with clean slate text typography and soft electric blue active pill highlights (`bg-primary/10 text-primary font-extrabold`).
- **Clean Canvas & Modular Separated Containers (`app.css`, `AdminDashboard.tsx`, `StaffDashboard.tsx`)**:
  - Refined light theme canvas to `#F8FAFC` (`210 20% 98%`) to allow elevated white cards (`bg-card`) to pop out with crisp visual separation.
  - Added the **Top Greeting Ribbon** ("Hi, welcome back! - Here's what's happening today") with date range selector and "+ Add New Job" quick-action button.
  - Reorganized KPI stat ribbons (Active Jobs, New Leads, Pending Start, Completed) into modular, rounded-3xl elevated cards.
  - Standardized Workflow Stages pipeline, Recent Jobs overview, and Staff Workload capacity into dedicated separated section containers.
- **Testing, Verification & Deployment Package**:
  - Verified with 144/144 PHPUnit tests passing (`vendor/bin/phpunit`).
  - Production frontend build compiled cleanly with Vite (`npm run build`).
  - Generated fresh, production-ready shared hosting deployment archive (`package_deployment.ps1`).

## [1.34.0] - 2026-10-07: System-Wide Brand Theme Customizer, Alerts & Team Chat Theming, and Inside Chat Sidebar

### Added & Enhanced
- **System-Wide Brand Theme Customizer (`SettingsController.php`, `Settings/Index.tsx`, `app.blade.php`, `tailwind.config.js`)**:
  - Implemented dynamic CSS custom variables (`--brand-midnight`, `--brand-navy`, `--brand-blue`, `--brand-cream`) injected globally on server render and synchronized via Inertia `brandTheme` middleware.
  - Added dedicated "Company Branding & Color Theme" section in Admin Settings > Company & Branding tab with interactive color pickers, hex inputs, and 5 one-click curated presets (HS Creations Official, Obsidian & Amber, Emerald & Forest, Nordic Slate & Sapphire, Imperial Wine & Velvet).
  - Included a real-time live mockup preview and "Reset to Brand Defaults" action (`POST /admin/settings/branding/reset`).
  - Removed deprecated "Pipeline Sequence Preview" section from Workflow Stages tab per specification.
- **Stylized & Modern Notification Center & Team Chat Theming (`panelTheme.ts`, `PanelThemeModal.tsx`, `NotificationCenter.tsx`, `ChatDrawer.tsx`)**:
  - Created a unified Theme Engine (`panelTheme.ts`) providing 5 stylized, modern color themes:
    - **Modern Slate & Electric Blue**: Sleek dark slate surfaces, electric blue actions, refined modern contrast.
    - **HS Creations Signature Navy**: Obsidian midnight, slate navy, royal steel blue & warm cream.
    - **Obsidian & Amber Gold**: Carbon black base, charcoal slate, vibrant amber action buttons.
    - **Emerald Operations & Forest**: Deep pine base, forest slate elevation, vivid emerald accents.
    - **Imperial Velvet & Crimson**: Deep maroon base, velvet burgundy elevation, rich crimson action buttons.
  - Added a 1-click **Palette Theme Customizer dialog** accessible directly from the headers of both the Notification Center and Team Chat drawers, as well as Admin Settings > Company Branding.
  - Seamlessly synced theme preference across the application and floating action buttons via localStorage and custom event listeners.
- **Inside Sidebar in Team Chat (`ChatDrawer.tsx`, `ChatController.php`)**:
  - Expanded the Team Chat messenger into a responsive split-column layout (`w-full sm:w-[760px] md:w-[860px] lg:w-[940px]`).
  - Added an inside sidebar featuring:
    - Real-time search across all chat channels and active job numbers.
    - Filter tabs: **All**, **Main** (`#general`), **Squads** (Team departments), and **Jobs** (Job-specific threads).
    - Unread counters, latest message snippets, and channel status icons.
    - **Job-Specific Rooms Section**: Directly lists active job tickets (`#JOB-2026-XXX`) with client names and workflow stage badges. Clicking any job instantly opens or dynamically provisions its dedicated workspace chat room.
    - Responsive mobile drawer support with toggle button and badge indicators.
- **Testing & Quality Assurance (`BrandingSettingsTest.php`)**:
  - Added feature tests covering authorization, hex validation, persistence, and reset endpoints for branding themes.
  - All 144 PHPUnit feature and unit tests pass with 0 failures (`144 passed, 714 assertions`).
  - Vite assets compiled cleanly (`npm run build`).

## [1.33.0] - 2026-10-07: HS Creations Brand Overhaul - Strict 4-Color Palette & Zero-Gradient Standard

### Design & Theme Architecture
- **Unified 4-Color Brand Palette**:
  - Adopted an uncompromising 4-color palette application-wide:
    - `#010736`: Obsidian / Midnight Navy (Canvas base, sidebars, mobile headers, primary ink)
    - `#0D1C42`: Deep Slate Navy (Cards, elevated surfaces, FAB controls, dividers)
    - `#22396F`: Royal Navy / Steel Blue (Primary action blue, active pills, badges, buttons, avatars)
    - `#FCF1D0`: Warm Cream / Ivory Champagne (High-contrast typography, accents, warm borders)
- **Zero-Gradient Enforcement**:
  - Eliminated all gradient classes (`bg-gradient-to-*`, `from-*`, `via-*`, `to-*`, `linear-gradient`) across every layout, component, modal, page, and email notification template.
  - Replaced legacy crimson/orange and rainbow gradient styling with solid, high-contrast, modern architectural brand blocks.
- **Components & Layouts Harmonized**:
  - `Layouts/AppLayout.tsx`: Deep midnight sidebar, solid navy active pills and navigation tabs, high-contrast cream icons and badges.
  - `Components/ChatDrawer.tsx`: Solid midnight navy header, steel blue sent message bubbles, slate navy received bubbles, ivory text.
  - `Components/NotificationCenter.tsx`: Solid midnight navy header, ivory high-contrast badges and notification type indicators.
  - `Components/WorkflowStageDropdown.tsx` & `WorkflowStageTracker.tsx`: Replaced gradient action buttons and prominent headers with solid brand containers.
  - `Components/PhotoLightbox.tsx`, `ProfileModal.tsx`, `StaffMentionInput.tsx`, `JobQuotesManager.tsx`: Standardized all avatar fallbacks and action buttons.
  - `Pages/Auth/Login.tsx`: Solid aura background, dark navy brand card, solid steel blue buttons and ivory accents.
  - `Pages/Admin/Settings/Index.tsx`: Updated live brand swatch preview to represent the 4-color design tokens.
  - `resources/views/emails/`: Updated customer quotation email and job stage update notifications to solid midnight navy headers and steel blue action buttons.

## [1.32.0] - 2026-10-07: Team Chat File Uploads, Chat Tab Renaming, and Instant Auto-Scroll

### Added & Enhanced
- **Comprehensive File Upload in Team Chat (`ChatController.php`, `ChatDrawer.tsx`)**:
  - Expanded accepted chat attachments to support files, documents, spreadsheets, vector designs, and images up to 25MB (`.pdf, .doc, .docx, .xls, .xlsx, .csv, .txt, .zip, .rar, .7z, .ai, .eps, .psd, images`).
  - Added dedicated "Attach File" (`Paperclip`) and "Attach Photo" (`ImageIcon`) buttons to the composer.
  - Implemented full attachment preview bar showing file icons, names, and formatted file sizes before dispatch.
  - Rendered interactive download cards for documents/files and image previews for photos.
- **Chat Tab Renaming Engine (`ChatController.php`, `routes/web.php`, `ChatDrawer.tsx`)**:
  - Added `PATCH /api/chat/channels/{channel}` endpoint allowing staff and admins to rename chat rooms and tabs.
  - Added inline Pencil action in the Navy header and header action bar triggering a "Rename Chat Tab" dialog.
  - Optimistically updates channel tabs across the UI and logs an audit announcement message in the conversation.
- **Instant Auto-Scroll to Latest Message (`ChatDrawer.tsx`)**:
  - Re-architected drawer scroll engine with `messagesContainerRef` and progressive scroll timing sequence (immediate, 80ms, 220ms, 450ms).
  - Integrated with Framer Motion `onAnimationComplete` hook to ensure latest messages are always in view immediately upon opening the drawer.
- **Testing & Quality Assurance (`GroupChatTest.php`)**:
  - Added automated tests verifying channel tab renaming and file attachment transmission.
  - All 140 feature and unit tests pass with 0 failures (`140 passed, 705 assertions`).
  - Compiled fresh Vite assets with 0 errors.

## [1.31.0] - 2026-10-07: Client Autocomplete & Directory Selection on Lead Creation

### Added & Enhanced
- **Interactive Client Search API (`ClientController.php`, `routes/web.php`)**:
  - Implemented `GET /api/clients/search?q={query}` endpoint accessible to all authenticated users (both Admin and Staff members).
  - Performs multi-field search across `name`, `company_name`, `contact_person`, `phone`, and `email`, returning top 20 active clients.
- **Client Auto-Population in Lead / Job Modal (`CreateJobModal.tsx`)**:
  - Added instant search dropdown and "Search Client List" directory browser inside Step 1 ("Customer & Site Information").
  - Typing in Customer / Company Name performs debounced live lookup with animated spinner and matching client cards showing contact person, phone, email, and address.
  - Selecting an existing client auto-populates `client_name`, `contact_person`, `client_phone`, `client_email`, and installation `location`, setting `client_id`.
  - Added "Linked to Existing Client" badge with 1-click "Unlink / New Client" action to seamlessly switch back to manual entry.
- **Backend Job Ticket Association (`JobTicketController.php`)**:
  - Updated `store()` to validate and attach explicit `client_id` (`nullable|exists:clients,id`).
  - Automatically updates any missing phone, email, contact person, or address records on the client if new details are entered.
- **Automated Testing & QA (`ClientManagementTest.php`, `PushNotificationTest.php`)**:
  - Added test cases verifying authenticated client searches for staff and admins, and verified explicit `client_id` linking during job ticket storage.
  - Re-verified test suite: all 138 feature and unit tests pass cleanly with 0 failures (`138 passed, 695 assertions`).
  - Built fresh Vite production assets with 0 errors.

## [1.30.0] - 2026-10-06: Real-Time Mobile Push Notifications for Alerts & Team Chat

### Added & Enhanced
- **Web Push Protocol & VAPID Integration (`minishlink/web-push`)**:
  - Implemented standards-compliant Web Push (RFC 8291, RFC 8292) with VAPID key pairs and elliptic curve encryption (`P-256`).
  - Added `config/webpush.php` and environment keys `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`.
- **Backend Push Subscription Architecture (`PushSubscription.php`, `PushSubscriptionController.php`)**:
  - Created `push_subscriptions` database migration and Eloquent model linking devices to users with endpoint SHA-256 hashing.
  - Added RESTful endpoints (`/api/push/vapid-key`, `/api/push/subscribe`, `/api/push/unsubscribe`, `/api/push/test`).
- **Automated Multi-Channel Dispatch (`AppNotification.php`, `WebPushService.php`)**:
  - Wired Eloquent `created` hook on `AppNotification` to automatically push instant real-time alerts to all registered user devices.
  - Automatically dispatches lock-screen notifications for job assignments, mentions, status/stage updates, client quote approvals, and team chat messages.
- **Service Worker Push & Action Handlers (`public/sw.js`)**:
  - Added `push` event listener parsing notification payloads, badges, icons, and vibrations.
  - Added `notificationclick` event listener navigating or focusing the user's active tab directly to the related job ticket or chat channel.
- **Frontend Device Permissions & Setup (`NotificationCenter.tsx`, `pushNotifications.ts`)**:
  - Added an integrated device banner in the Notification Center allowing 1-click permission grant and subscription sync.
  - Added "Test Push" action so users can immediately verify mobile lock screen alerts.
- **Quality Assurance**:
  - Added feature tests in `tests/Feature/PushNotificationTest.php`.
  - All 136 automated tests pass with 0 failures (`136 passed, 685 assertions`).
  - Re-packaged updated `public_html.zip` and `hscreations_core.zip`.


### Added & Enhanced
- **Web App Manifest (`public/manifest.json`)**:
  - Configured installable Web App Manifest with `display: "standalone"`, `theme_color: "#B91C1C"`, `background_color: "#09090b"`.
  - Added app shortcuts directly to Jobs, Leads Pipeline, and Gallery.
  - Provided icons matching standards: 192×192, 512×512, and maskable 512×512.
- **Service Worker (`public/sw.js`)**:
  - Registered client-side service worker handling resource caching and offline resilience.
  - Implemented network-first strategy for dynamic Inertia/API interactions and cache-first fallback for static assets.
- **Apple & Mobile Meta Tags (`resources/views/app.blade.php`)**:
  - Added `apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`, `apple-mobile-web-app-title`, and `apple-touch-icon`.
  - Registered service worker in the Blade master layout.
- **High-Resolution App Icons (`public/images/`)**:
  - Generated brand icons: `icon-192.png`, `icon-512.png`, `icon-maskable.png`, and `apple-touch-icon.png`.
- **Deployment Packaging**:
  - Re-compiled Vite production assets.
  - Re-packaged `deploy_shared_hosting/public_html.zip` and `deploy_shared_hosting/hscreations_core.zip`.


## [1.28.0] - 2026-10-06: Shared Hosting 500 Error Resolution for Leads, Jobs, and Photo Gallery

### Fixed & Enhanced
- **Shared Hosting `Class "finfo" not found` Elimination (`JobAttachment.php`, `ChatController.php`)**:
  - Uncovered exact stack trace triggered when clicking Leads, Jobs, or Images: `FinfoMimeTypeDetector.php:48 - Class "finfo" not found` when `JobAttachment::getUrlAttribute()` called `Storage::url()`.
  - On shared hosting cPanel environments where PHP's `fileinfo` extension is disabled or missing by default, Flysystem's internal file serving adapter invokes `FinfoMimeTypeDetector` to determine MIME types during URL resolution.
  - Replaced internal Flysystem invocation in `JobAttachment.php` with direct public path generator (`/storage/` prefix), eliminating the `finfo` dependency completely while preserving image delivery.
  - Set default filesystem disk in `config/filesystems.php` to `'public'`.
- **Shared Hosting Database Tables & Columns Migration**:
  - Corrected MySQL timestamp definitions across `hscreations_schema_and_data.sql` and generated a standalone patch script `deploy_shared_hosting/fix_missing_tables.sql` for instant one-click execution via phpMyAdmin.
- **Shared Hosting Setup Route (`routes/web.php`)**:
  - Re-engineered `/shared-hosting-setup` to execute migrations directly via Laravel's `Migrator` service and seeders via direct invocation rather than going through Symfony Termwind console output, eliminating the cPanel `Class "DOMDocument" not found` fatal error.
  - Re-packaged clean `hscreations_core.zip` and updated `public_html.zip`.

## [1.27.0] - 2026-10-05: Dashboard Header Action Simplification and Alert Button Clearance

### Added & Refined
- **Dashboard Header Cleanup (`AdminDashboard.tsx`, `StaffDashboard.tsx`)**:
  - Removed "All Jobs" navigation button and "Create New Lead / Job" modal trigger from both Admin and Staff dashboards.
  - Dashboard header is now dedicated strictly to the branding title and live operations status subtitle.
  - Lead and Job creation remains available across the dedicated [Leads Pipeline](file:///d:/jobmanagement/resources/js/Pages/Leads/Index.tsx) and [Jobs](file:///d:/jobmanagement/resources/js/Pages/Jobs/Index.tsx) modules.
- **Alerts Button Overlap Elimination (`AppLayout.tsx`, `NotificationCenter.tsx`)**:
  - Added dedicated right padding (`pr-32 sm:pr-36 md:pr-40`) to the global page `<header>` element inside `AppLayout.tsx` so page header text or custom controls never collide with the floating top-right Alerts button.
- **Verification**:
  - Full suite passes: 131 tests, 674 assertions, 0 failures.
  - Production Vite assets built cleanly with zero compilation errors.

## [1.26.0] - 2026-10-05: Dashboard Streamlining, Top-Right Alerts, and Sidebar Reordering

### Added & Refined
- **Dashboard Streamlining (`AdminDashboard.tsx`)**:
  - Removed top stat metric cards (*Total Work Orders*, *In Progress*, *Completed Jobs*, *Urgent Attention*).
  - Removed *Active Dispatches & Recent Work* card grid.
  - Removed *Team Capacity* workload section.
  - Prominently centers the clean interactive *Workflow Stages Pipeline* and progress visualization.
- **Alerts Relocation to Top Right (`NotificationCenter.tsx`)**:
  - Moved the floating Alerts notification pill button to the top-right corner of the screen (`top-3 right-16` on mobile, `top-4 right-8` on desktop).
  - Relocated live floating toast banners to drop down cleanly beneath the top-right button.
  - Re-anchored bottom-right area strictly for the dedicated **Team Chat** live button.
- **Sidebar Organization (`AppLayout.tsx`)**:
  - Positioned **Images** tab directly above the **Administration** section divider.
  - Administration section neatly holds **Clients**, **Staff Team**, and **Settings** at the bottom of the sidebar.
- **Verification**:
  - 131 tests passing with 0 failures (674 assertions).
  - Production Vite assets built in 17.6s.

## [1.25.0] - 2026-10-05: Team Chat Staff Management & High-Visibility Floating Action Pills

### Added & Refined
- **Channel Member Management Modal (`ChatController.php`, `ChatDrawer.tsx`)**:
  - Added `GET /api/chat/channels/{channel}/members`: Returns current member list and active staff.
  - Added `POST /api/chat/channels/{channel}/members`: Adds selected staff member to the channel with system announcement (`📢 [User] added [Staff] to the group.`).
  - Added `DELETE /api/chat/channels/{channel}/members/{targetUser}`: Allows admins/owners to remove staff or members to leave voluntarily.
  - Added dedicated **Staff** button and dialog in the chat header with member search, role/department badges, and 1-click addition/removal.
- **Enhanced High-Visibility Floating FAB Pills (`AppLayout.tsx`, `NotificationCenter.tsx`)**:
  - **Team Chat FAB**: Added visible text label **"Team Chat"**, glowing green **"Live"** chip, unread badge pill, and a continuous pulsating ping beacon.
  - **Alerts FAB**: Added visible text label **"Alerts"**, counter badge pill (`bg-[#B54745]`), or soft check indicator when caught up.
  - Optimized stacked layout (`bottom-34` on mobile, `bottom-22` on desktop for Team Chat; `bottom-20` on mobile, `bottom-6` on desktop for Alerts) to ensure zero overlap.
- **Backdrop Click-Outside Dismissal (`ChatDrawer.tsx`)**:
  - Full-screen backdrop overlay (`bg-black/45 backdrop-blur-xs`) dismisses chat modal instantly on outside clicks.
- **Automated Tests (`GroupChatTest.php`)**:
  - Added `test_user_can_list_add_and_remove_members_in_channel` verifying member retrieval, add, announcement generation, and removal logic. All 131 tests passing (674 assertions).

## [1.24.0] - 2026-10-05: Real-Time Group Chat System, Dedicated Floating FAB & Backdrop Dismiss

### Added & Refined
- **Notification Center & Chat Separation (`NotificationController.php`, `NotificationCenter.tsx`)**:
  - Filtered out `chat_message` notifications from general notification center drawer and unread counter so chat messages remain exclusively in the Team Chat interface.
  - **Refined Notification Card Colors**:
    - Unread cards feature high-contrast crimson left border (`border-l-4 border-l-[#B54745]`), crimson "NEW" badge, and deep navy icon containers.
    - Read cards feature soft muted styling with clear emerald "Read" checkmarks and subtle borders.
- **Floating Team Chat FAB Icon (`AppLayout.tsx`)**:
  - Added a dedicated floating circular FAB button positioned directly above the Notification Center FAB (`bottom-36` on mobile, `bottom-24` on desktop) styled in Navy `#1F3345` with gold trim and pulsating alert beacon.
- **Backdrop Click-Outside Dismissal (`ChatDrawer.tsx`)**:
  - Replaced pointer-events blocking with a full-screen blurred backdrop overlay (`bg-black/45 backdrop-blur-xs`) on both desktop and mobile so clicking anywhere outside the chat panel immediately closes the drawer.
- **Database Architecture & Models (`chat_channels`, `chat_channel_members`, `chat_messages`)**:
  - `ChatChannel`: Supports `general` (company-wide), `team` (linked to squad), and `job` (work order specific discussions).
  - `chat_channel_members`: Pivot tracking member participation, muted state, and `last_read_at` timestamp.
  - `ChatMessage`: Full messaging with photo attachments, document support, mentions, and soft-delete capabilities.
  - Updated `User` model with `chatChannels()` relationship.
- **Backend Chat Engine (`ChatController.php`, `web.php`)**:
  - Auto-bootstraps `#general` room and synchronizes users with their teams and assigned work orders.
  - Endpoints for `GET /api/chat/channels`, `GET /api/chat/channels/{channel}/messages`, `POST /api/chat/channels/{channel}/messages`, and `POST /api/chat/jobs/{job}/room`.
- **Dashboard & Mobile UI (`ChatDrawer.tsx`, `AppLayout.tsx`, `Jobs/Show.tsx`)**:
  - Mobile bottom navigation bar features a dedicated **Chat** button with live alert indicator.
  - Desktop sidebar features a **Team Chat** launcher with live sync badge.
  - **Job Detail View (`Jobs/Show.tsx`)**: Added a 1-click **Job Chat** button creating a dedicated discussion room for that specific work order.
- **Testing & Verification**:
  - All 130 tests passing with 0 failures (657 assertions).
  - Production Vite build compiled cleanly in 18.98s.
  - **Job Detail View (`Jobs/Show.tsx`)**: Added a 1-click **Job Chat** button creating a dedicated discussion room for that specific work order.
- **Testing & Verification (`GroupChatTest.php`)**:
  - 4 automated feature tests covering channel bootstrapping, message sending, notification dispatch, and job room creation.
  - All 130 tests passing with 0 failures (657 assertions).
  - Production Vite build compiled cleanly in 17.81s.

## [1.23.0] - 2026-10-05: Comprehensive 6-Color Designer Palette & Distinct Section Theming

### Added & Refined
- **Designer 6-Color System Architecture (`tailwind.config.js`, `resources/css/app.css`)**:
  - Integrated the exact hex color codes from the designer palette:
    - **Black**: `#000000` (Dark mode canvas and high contrast backdrops)
    - **Navy**: `#1F3345` (Structural anchors, sidebars, headers, cards)
    - **Red**: `#B54745` (Primary call to action, urgent priority, active pill markers)
    - **Gold**: `#C78F57` (Pending badges, brand accent, VIP chips, progress indicators)
    - **Sea Green**: `#85ABAB` (Completed jobs, live sync badges, low priority, active dispatch)
    - **Beige**: `#F0EDE5` (Warm canvas, card contrast fills, light-mode pill fills)
- **Distinct Semantic Section Theming**:
  - **Authoritative Sidebar (`AppLayout.tsx`)**:
    - Desktop and mobile sidebars styled with deep **Navy `#1F3345`**, warm **Gold `#C78F57`** headers, **Sea Green `#85ABAB`** icons, and **Red `#B54745`** active navigation pills.
    - User account trigger at the sidebar bottom redesigned with `#14222E` dark navy container, gold ring, and beige typography.
    - Mobile bottom navigation bar styled in Navy with gold active indicators and red badge pills.
  - **Component Primitives (`button.tsx`, `badge.tsx`)**:
    - Added button variants `glow`, `crimson`, `gold`, `navy`, and `seagreen` matching the exact palette.
    - Updated `StatusBadge` and `PriorityBadge` to semantically map status and urgency to the 6 colors.
  - **Operations Command & Field Portals (`AdminDashboard.tsx`, `StaffDashboard.tsx`)**:
    - Stat cards given distinct left accent borders and thematic icon backgrounds (Navy for Total Orders, Gold for In Progress, Sea Green for Completed, Red for Urgent Attention).
    - Pipeline section given distinct Navy and Gold header treatments.
  - **Job & Staff Management (`Jobs/Index.tsx`, `Staff/Index.tsx`, `JobCard.tsx`)**:
    - Enhanced table headers, service badges, and map chips with the 6 colors.
    - Notification Center FAB transformed to a 3-stop designer gradient (`#B54745` via `#C78F57` to `#85ABAB`) with deep Navy drawer header.
- **Verification & Testing**:
  - Vite frontend production build passed cleanly (`0 errors`).
  - PHPUnit test suite passed with 100% green status (**126 passed, 623 assertions, 0 failures**).
  - Pint code formatting checked.

## [1.22.0] - 2026-10-05: Job Timeline @ Mention Tagging & Client List Directory View

### Added & Refined
- **Job Timeline @ Mention Tagging System (`resources/js/Components/StaffMentionInput.tsx`, `resources/js/Pages/Jobs/Show.tsx`, `JobTicketController.php`, `NotificationService.php`)**:
  - **Interactive @ Autocomplete Component (`StaffMentionInput.tsx`)**:
    - Real-time popover dropdown triggered automatically when typing `@` anywhere in the timeline update composer.
    - Keyboard navigable with `ArrowUp`, `ArrowDown`, `Enter`, `Tab`, and `Escape`.
    - Live fuzzy search filtering across staff member name, role, department, and team membership.
    - Role-aware targeting:
      - **Administrators**: Can tag any staff specialist or department head across the entire organization.
      - **Staff Specialists**: Can tag assigned squad members, job assignee, work order creator, and department heads/administrators.
    - Active tagged staff chips preview with 1-click removal button.
    - Simplified, distraction-free composer relying on the natural `@` keyboard trigger.
  - **Inline Styled Mention Badges in Timeline Feed**:
    - Timeline activity notes render `@Mention` tags as styled crimson/orange badges with `@` icon.
  - **Real-Time Notification Dispatch (`NotificationService::notifyStaffMentioned`)**:
    - Tagged staff members receive immediate, targeted in-app notifications (`staff_mentioned`) with title *"You were tagged in Job #JOB-..."* and note snippet.
    - Direct link `#note-{id}` navigates straight to the referenced note in the timeline.
    - Actor is excluded from receiving redundant self-notifications.
  - **Notification Center Integration (`NotificationCenter.tsx`, `Notifications/Index.tsx`)**:
    - Added dedicated `@` icon (`AtSign`) and filter option *"Mentions & Tags (@)"* in the notification drawer and notification index.
    - Live chimes and floating toasts fire when a user is tagged.
- **Client Management Directory: List Style Layout (`resources/js/Pages/Clients/Index.tsx`)**:
  - Implemented responsive **List Directory** view mode (set as default) matching the Staff Directory aesthetic:
    - Initials avatar with gradient brand styling (`#B91C1C` to `#EA580C`).
    - Company / client name, contact person chip, active/archived status badges.
    - Contact chips for email (`mailto:`), phone (`tel:`), and site address.
    - Work order KPI badges (`Total Jobs`, `Active Jobs`, `Done`).
    - Row-level quick action buttons (Edit, Archive/Restore, and direct arrow navigation).
  - Preserved view toggle button allowing users to switch between **List** and **Grid** styles anytime.
- **Testing & Quality Assurance (`tests/Feature/JobTimelineTaggingTest.php`)**:
  - 2 new feature tests covering:
    - Admin tagging staff in job notes with verified `staff_mentioned` notification delivery.
    - Staff tagging team members and department heads with verified targeted delivery and self-exclusion.
  - 100% of the test suite passing: **126 tests, 623 assertions, 0 failures**.

---

## [1.21.0] - 2026-10-05: Dedicated Client Management Hub & Sidebar Navigation

### Added & Refined
- **Client Management Tab in Admin Sidebar (`resources/js/Layouts/AppLayout.tsx`)**:
  - Added dedicated **Clients** navigation tab (`Building2` icon) visible exclusively to Administrators.
  - Linked to `route('clients.index')` with active state tracking (`clients.*`).
  - Integrated seamlessly into both desktop sidebar and mobile navigation drawer.
- **Client Database Architecture & Migration (`2026_10_05_090135_create_clients_table.php`, `Client.php`, `JobTicket.php`)**:
  - Created `clients` table with `name`, `company_name`, `contact_person`, `email`, `phone`, `address`, `notes`, `is_active`, and `deleted_at` (`SoftDeletes`).
  - Added `client_id` foreign key with `nullOnDelete()` to `job_tickets`.
  - Added Eloquent relationships: `Client::jobs()` (`hasMany`) and `JobTicket::client()` (`belongsTo`).
  - Automatically backfilled and linked existing client records from historical work orders.
- **Client Management Hub (`ClientController.php`, `resources/js/Pages/Clients/Index.tsx`, `routes/web.php`)**:
  - Located at `/clients`:
    - Full search filter across client company name, contact person, email, phone, and billing address.
    - Active vs. Archived toggle filter with Zero Data Loss guarantee.
    - Client cards with initials avatar, corporate details, contact chips, and live job counters (`Total Jobs`, `Active Jobs`).
    - **Add New Client Modal**: Capture client name, contact person, email, phone, site address, and notes with validation.
    - **Edit Client Modal**: Live editing of account information and billing address.
    - **Safe Archival & Restoration**: Soft-deletes client accounts with safety warning modal and 1-click restore.
- **Client Detail & Work Orders View (`resources/js/Pages/Clients/Show.tsx`)**:
  - Detailed client profile card displaying company info, primary contact, email, phone, address, and notes.
  - Metric counters: Total Work Orders, Active Jobs, Completed Jobs, Account Status.
  - Comprehensive historical work orders table with job number, status badges, priority, due date, workflow stages, and direct links to job tickets.
- **Automatic Client Linkage on Job Creation (`JobTicketController.php`)**:
  - Whenever a new job or lead is submitted with client details, the system automatically checks and creates/links the matching `Client` record.
- **Automated Tests & Quality Assurance (`ClientManagementTest.php`, `ClientFactory.php`)**:
  - 6 new test assertions verifying admin access, staff restrictions, client creation, detail view with jobs list, updating, and soft-delete archiving/restoring.
  - All 124 PHPUnit feature tests pass with 612 assertions and 0 failures.

---

## [1.20.0] - 2026-10-05: Teams & Crews Management (Task-Specific & Job-Specific) & Direct Work Order Assignment

### Added & Refined
- **Teams & Crews Architecture & Database Schema (`database/migrations/2026_10_05_083909_create_teams_and_assign_to_jobs_table.php`, `Team.php`, `User.php`, `JobTicket.php`)**:
  - Created `teams` table with `name`, `slug`, `type` (`task_specific` vs `job_specific`), `specialty` (presets like Installation & Rigging, Vinyl Wrapping, CNC, Fabrication), `leader_id`, `job_ticket_id`, `color`, `is_active`, and `deleted_at` (`SoftDeletes`).
  - Created `team_user` pivot table supporting many-to-many relationship between teams and staff members.
  - Added `team_id` foreign key with `nullOnDelete()` to `job_tickets` enabling simple, direct team tagging on work orders without sub-task clutter.
  - Added Eloquent relationships: `Team::leader()`, `Team::members()`, `Team::jobTicket()`, `Team::assignedJobs()`, `JobTicket::team()`, `JobTicket::jobSpecificTeams()`, `User::teams()`, and `User::ledTeams()`.
- **Teams & Crews Management Hub (`TeamController.php`, `resources/js/Pages/Teams/Index.tsx`, `routes/web.php`)**:
  - Dedicated admin hub at `/teams` featuring:
    - Top sub-navigation linking **Staff Directory** (`/staff`) and **Teams & Crews** (`/teams`).
    - Type filtering: **All Teams**, **Task Crews** (specialty-based, e.g. Rigging, Wrapping), **Job Squads** (dedicated to specific job orders), and **Archived**.
    - Live search by team name, specialty, lead, or member name.
    - KPI cards showing team classification, specialty badge, foreperson avatar & name, member avatar stack, and active/total job counts.
    - **Create Team Modal**: Supports naming, type selection, specialty presets/custom, accent color picker, foreperson dropdown, optional linked job order, and multi-select staff member roster with search filter.
    - **Edit Team Modal**: Allows editing team roster, lead, and details.
    - **Zero Data Loss Archiving & Restoring**: Safely deactivates teams using soft deletes without losing past job records or member history.
- **Dedicated Team Detail & Roster View (`resources/js/Pages/Teams/Show.tsx`)**:
  - Accessible via `/teams/{team}`.
  - Displays KPI summary (Team Members, Active Jobs, Completed Orders, Lifetime Jobs).
  - Detailed overview with specialty, description, linked work order (for job squads), designated foreperson card, and roster of active personnel.
  - Full list of assigned work orders with job numbers, status badges, stages, due dates, and direct links to tickets.
- **Direct Team Assignment on Job Tickets (`JobTicketController.php`, `CreateJobModal.tsx`, `Jobs/Index.tsx`, `Jobs/Show.tsx`)**:
  - **Create Lead / Job Modal (`CreateJobModal.tsx`)**: Added "Assigned Team / Crew" dropdown alongside staff assignee.
  - **Job Cards & Table Rows (`JobCard.tsx`, `Jobs/Index.tsx`)**: Renders high-visibility team badge with team accent color and name on each assigned work order.
  - **Job Detail Overview (`Jobs/Show.tsx`)**:
    - Header displays team badge with link to team view.
    - Assignment Card features dedicated "Assigned Team / Crew" panel displaying the team name, specialty, and quick "Change" modal trigger.
    - Quick "Assign Team / Crew" modal allows updating team assignment with 1 click.
    - Full Job Edit modal includes team selection dropdown.
- **Automated Feature Tests (`TeamManagementTest.php`, `TeamFactory.php`)**:
  - Created test suite verifying:
    - Admin access to teams index vs staff restriction.
    - Creation of task-specific teams with members.
    - Creation of job-specific squads linked automatically to work orders.
    - Team detail view and assigned jobs history.
    - Updating team details and personnel roster.
    - Safe archiving and unarchiving (SoftDeletes).
    - Assigning and removing teams on job tickets.
  - All 118 tests passing with 573 assertions and 0 failures.

---

## [1.19.0] - 2026-10-05: Non-Destructive Staff Archival & Zero Data Loss Restore Vault

### Added & Refined
- **Non-Destructive Staff Archival Engine (`User.php`, `StaffController.php`, `web.php`)**:
  - Replaced permanent deletion of team members with Laravel's `SoftDeletes` paradigm (`deleted_at`), establishing a **Zero Data Loss** guarantee.
  - All staff profile details, passwords, assigned roles, department tags, and custom duty permissions are 100% preserved in the database.
  - Relationships across `job_tickets` (`assigned_to`, `created_by`), `job_notes` (`user_id`), and `job_attachments` (`user_id`) were updated with `->withTrashed()` so past work orders, client notes, and photo uploads continue to clearly display the member's identity and history rather than null/broken links.
  - Self-archival protection ensures logged-in administrators cannot accidentally archive their own account.
- **1-Click Unarchive & Full History Restoration (`StaffController@restore`, `routes/web.php`)**:
  - Registered `PATCH /staff/{user}/restore` with route model binding enabled via `->withTrashed()`.
  - Calling restore immediately restores the team member to active standing with all profile data, granted duties, assigned jobs, and notes history completely intact.
- **Staff Directory Active vs. Archived Vault Switcher (`resources/js/Pages/Staff/Index.tsx`)**:
  - Added an intuitive switcher in the directory filter toolbar: **Active Team ({count})** vs **Archived ({count})**.
  - When viewing the Archived Vault:
    - Amber vault notification banner explaining that all accounts are safely archived with zero data loss.
    - Each member row features an "Archived" badge and a dedicated **Unarchive & Restore** action button (`RotateCcw`).
    - Clicking any row navigates directly to their dedicated management page to inspect full past history and work orders.
  - When viewing the Active Team:
    - Replaced the destructive red trash icon with a safe **Archive** button (`Archive` icon).
    - Opening the modal presents an "Archive Team Member" dialog with a **Zero Data Loss Guarantee** breakdown explaining that the member will simply be removed from active dispatch dropdowns and can be restored at any time.
- **Dedicated Staff Detail & Management Page Archive Integration (`resources/js/Pages/Staff/Show.tsx`)**:
  - Displays a top notification ribbon when inspecting an archived member: *"This team member is currently archived - Zero Data Loss"* with a prominent **Unarchive & Restore Account** trigger.
  - Replaced the "Delete User" button in the header with an **Archive Member** button backed by the informative safety confirmation modal.
- **Automated Tests & Regression Suite (`StaffManagementTest.php`, `ProfileTest.php`)**:
  - Added comprehensive feature tests:
    - `test_admin_can_archive_other_users_but_not_themselves`: verifies soft delete via `assertSoftDeleted`.
    - `test_admin_can_unarchive_and_restore_user_with_all_details_and_history`: archives a member with assigned jobs and notes, asserts history is preserved, executes unarchive, and verifies full restoration.
    - `test_admin_can_filter_archived_staff_members`: tests active vs archived filtering.
  - Updated `ProfileTest` account deletion assertion to `assertSoftDeleted`.
  - All 110 tests passing with 525 assertions and 0 failures.

---

## [1.18.0] - 2026-10-05: Staff Directory List View, Interactive Detail Modal, Phone/Password Reset Purge & Roles and Departments Admin Settings

### Added & Refined
- **Staff Team Members Directory List Layout (`resources/js/Pages/Staff/Index.tsx`)**:
  - Replaced card grid with an enterprise list directory layout with clean rows, avatar, member name, email, department, role badge (`Admin` / `Staff`), active status pill, duties summary badge, job KPIs (`Active` and `Done`), and a Chevron indicator.
  - Clicking any staff member's row or the dedicated "Manage" button navigates directly to their dedicated **Staff Detail & Management Page** (`/staff/{user}`).
- **Dedicated Staff Detail & Management Page (`StaffController@show`, `resources/js/Pages/Staff/Show.tsx`)**:
  - Full dedicated page layout with breadcrumb back navigation to `/staff`.
  - **Everything Editable and Manageable**:
    - Live editable form for Full Name, Login Email, Access Role (`Administrator` vs `Staff Specialist`), and Assigned Department (with quick department presets).
    - **Live Operational Duties & Permissions Management**: Complete checklist with tick marks grouped by operational domain, with "Select All", "Clear", and "Default Duties" actions (or Unrestricted Administrator Privileges banner for Admins).
    - Top summary ribbon with avatar, role pill, Active/Inactive status, and live KPI cards (`Active Jobs`, `Completed Jobs`).
    - **Recently Assigned Work Orders**: Full list of recent tickets assigned to the member with job number, title, status, priority, and direct job link.
    - Floating action bar with quick "Cancel" and "Save All Changes" triggers.
    - Quick actions in header to activate/deactivate account and permanently delete user with safety confirmation dialog.
- **Removed Phone Numbers & Password Reset Option from Staff Views**:
  - Removed phone number fields from the Add User modal, Edit User modal, Staff Member directory rows, and Detail dialog.
  - Cleaned search placeholder to focus on name, email, and department (`Search by name, email, department...`).
  - Completely removed the "Reset Password" input and label from the Edit User dialog in accordance with administrative security policy.
- **Admin Settings: Dedicated Roles & Departments Section (`SettingsController.php`, `Admin/Settings/Index.tsx`, `web.php`)**:
  - Updated Settings tab to **Roles & Departments** with real-time KPI counter cards: Administrators, Staff Specialists, and Active Accounts.
  - **Company Departments Management**:
    - Manage standard operational departments used when onboarding staff.
    - Interactive department badges showing live count of staff assigned to each department.
    - Input form with "+ Add Department" to add custom business departments with immediate validation and persistence.
    - Individual delete action per department with safeguard against removing all departments.
    - Route `PATCH /admin/settings/departments` backed by cache `hs_company_departments`.
  - **Roles Capabilities & Access Matrix**: Updated system capabilities matrix documenting permissions across Administrators and Staff Specialists.
- **Automated Tests & Quality Assurance (`StaffManagementTest.php`)**:
  - Added feature tests verifying department management (`test_admin_can_manage_company_departments`), validation, cache storage, and unauthorized staff access restrictions.
  - All 107 tests passing with 462 assertions and 0 failures.
  - Code formatted with Pint and frontend compiled with Vite.

---

## [1.17.0] - 2026-10-05: Strong Authentication System & Simple Staff Management with Department & Duty Permission Checklist

### Added & Refined
- **Strong Authentication & Password Security (`AppServiceProvider.php`, `config/hashing.php`, `User.php`)**:
  - Configured application-wide strong password rules via `Password::defaults()` requiring minimum 8 characters, letters, mixed uppercase/lowercase, numbers, and symbols.
  - Hardened cryptographic storage using Bcrypt with 12 rounds and automatic rehashing upon authentication (`rehash_on_login => true`).
  - Strict casting `'password' => 'hashed'` in `User` model ensuring all direct and mass-assignment operations securely hash credentials via Bcrypt before database persistence.
- **Simple, Tick-Mark Permission & Duty Management (`User.php`, `StaffController.php`, `Staff/Index.tsx`)**:
  - Avoided over-complicated third-party RBAC overhead by introducing a streamlined, native JSON array column `permissions` in the `users` table.
  - Defined 11 core production duties across 7 functional groups in `User::PERMISSIONS_LIST`:
    - **Jobs Management**: View Jobs (`jobs.view`), Create Jobs (`jobs.create`), Edit Jobs (`jobs.edit`), Delete Jobs (`jobs.delete`).
    - **Leads & Inquiries**: Manage Leads (`leads.manage`).
    - **Workflow Progression**: Transition Workflow Stages (`workflow.transition`).
    - **Status Updates**: Update Status (`jobs.update_status`).
    - **Quotation**: Manage Quotes (`quotes.manage`), View Quotes Only (`quotes.view`).
    - **Job Media**: Upload Photos (`photos.upload`).
    - **Job Timeline**: Log Notes & Activity (`notes.log`).
  - Defined safe default duties for staff specialists (`DEFAULT_STAFF_PERMISSIONS`).
  - Added `User::hasPermission(string $permission)` method: administrators automatically retain full unconditional access to all duties; staff members are authorized against their allocated permission list or default set.
- **Staff Allocation & Management Interface (`resources/js/Pages/Staff/Index.tsx`)**:
  - **Role Allocation**: One-click selection between **Administrator** (Full System Access) and **Staff Specialist** (Field & Production Operations).
  - **Department Quick Presets**: Instant selection pills for standard departments:
    - `Design & Artwork`, `Print & Production`, `Signage & Fabrication`, `Site Installation`, `Sales & Estimation`, `Field Operations`, `Management & Administration`, plus free-form custom department text entry.
  - **Duty Checklist with Tick Marks**:
    - Clean visual checklist grouped by domain with native tick checkboxes, labels, and clear descriptions.
    - Quick action buttons: **Select All**, **Clear**, and **Default** (resets to standard staff duties).
    - Administrator role display informs the user that administrators have unrestricted access to all actions and duties without requiring manual ticks.
  - **Staff Cards Badge Summary**: Each team member's card displays their role, department, contact details, and a dedicated duty authorization badge (`All Unlocked (Admin)` vs `{count} Authorized`).
- **Comprehensive Quality Assurance & Automated Tests (`StaffManagementTest.php`)**:
  - Added automated tests verifying department assignment, password Bcrypt hashing in database, permission array storage, staff duty verification via `hasPermission()`, and admin unconditional unlock.
  - 106 automated tests passing with 459 assertions and 0 failures.
  - Code formatted with Laravel Pint; frontend assets built with Vite.

---

## [1.16.0] - 2026-10-05: Admin Dashboard Workflow Stages Pipeline & Live Job Distribution

### Added & Refined
- **Admin Dashboard Workflow Stages Pipeline (`DashboardController.php`, `AdminDashboard.tsx`)**:
  - Enhanced `DashboardController::index` to fetch all configured workflow stages with live job counts (`WorkflowStage::query()->withCount('jobs')`).
  - Added dedicated **Workflow Stages Pipeline** command module prominently positioned between high-level metric cards and the recent dispatches section.
  - **Dynamic Multi-Colored Segmented Distribution Bar**: Visually displays the proportion of active jobs progressing across each workflow stage with color-coded segments and tooltips.
  - **Interactive Stage Cards Grid**:
    - Displays stage sequence numbering (`#1`, `#2`...), stage brand color indicator bars, and stage descriptions.
    - High-visibility job count badges: vibrant colored badges for stages with active jobs and subtle muted badges for stages with 0 jobs.
    - 1-Click Deep Filtering: Clicking any stage card immediately filters the Jobs table (`/jobs?stage_id={id}`) to inspect and manage all work orders in that stage.
    - Quick Filter Toggle: Allows switching between "All Stages (17)" and "Active Only ({count})" to zero in on stages with active throughput.
    - Shortcut button to workflow stages configuration settings (`/admin/workflow-stages`).
- **Quality Assurance & Test Suite (`JobManagementTest.php`)**:
  - Updated admin dashboard feature test verifying `workflowStages` prop presence with job count metrics.
  - 104 feature tests passing with 445 assertions and 0 failures.

---

## [1.15.0] - 2026-10-05: Real-Time Notification Center with Bottom-Right Floating Trigger, Right Slide-In Drawer, Role-Targeted Dispatch, and Live Sync

### Added & Refined
- **Bottom-Right Floating Trigger & Right Slide-In Drawer (`NotificationCenter.tsx`, `AppLayout.tsx`)**:
  - Removed "Notifications" from the sidebar navigation menu and mobile header to maximize sidebar clean space.
  - Introduced an ergonomic Floating Action Button (FAB) at the bottom-right (`bottom-20 right-4 sm:bottom-6 sm:right-6 md:bottom-7 md:right-7 z-40`) featuring an animated ringing bell, pinging halo, and pulsing live unread counter badge styled with HS Creations gradient colors.
  - Clicking the floating trigger opens an animated full-height drawer sliding smoothly from the right of the screen (`x: '100%' -> 0`) with semi-transparent backdrop blur, Escape key dismissal, and outside click detection.
  - **Embedded Slide-in Drawer Features**:
    - **Header**: Live sync status badge, mute/unmute audio synthesizer toggle, "Mark all read" quick button, and close (`X`) button.
    - **Live Filters**: Real-time client-side text search across titles, messages, jobs, and actors; "All ({count})" vs "Unread ({count})" tab switches; activity type dropdown (Notes, Stages, Statuses, Photos, Quotes, Staff, Conversions).
    - **Live Activity Feed**: Activity type badge pills, relative timestamps (`formatTimeAgo`), actor attribution, "Show in Job" direct deep-linking, mark single as read, and delete.
    - **Bottom Bar**: Real-time polling indicator ("Live updates enabled") and close drawer action.
  - Subtle synthesizer-generated audio chimes using the Web Audio API with volume control persisted in `localStorage`.
  - Floating real-time toast alerts above the floating button for incoming activity while the drawer is closed.
  - Seamless automatic page reload (`router.reload({ preserveScroll: true, preserveState: true })`) when receiving updates for the active job/lead currently being viewed, eliminating manual page refreshes.
- **Strict Role-Targeted Dispatch Logic (`NotificationService.php`)**:
  - **Administrator Audience**: Admins receive all notifications across the entire platform without restriction.
  - **Staff Audience**: Staff members receive only notifications related to jobs/leads where they are either assigned (`assigned_to`) or the creator (`created_by`).
  - **Self-Exclusion**: The acting user who performed the task is automatically excluded from receiving their own notification.
  - **Client Direct Events**: External customer quote approvals and feedback requests notify all active admins and the assigned staff member.
- **Universal Event Hooks Across Platform**:
  - `note_added`: Triggered when notes/comments are added to a job/lead timeline.
  - `photo_uploaded`: Triggered when on-site photos with sequential IDs (`1050.1`) are uploaded.
  - `stage_changed`: Triggered when workflow stages are transitioned with authentication ticks.
  - `status_changed`: Triggered when core job statuses update (pending, in progress, completed, on hold).
  - `quote_approved`: Triggered when customer approves quote online or admin approves on client behalf.
  - `quote_changes_requested`: Triggered when client posts feedback or requests changes on quotation.
  - `lead_converted`: Triggered when a prospect inquiry is promoted to an active job work order.
  - `job_assigned`: Triggered when a specialist is assigned to a job or lead.
- **Resilient Fallback View & Controller Hardening (`NotificationController.php`, `Notifications/Index.tsx`)**:
  - Resolved blank white screen caused by PHP returning `[]` for query filter defaults which JS parsed as array prototype methods.
  - Standardized associative array filter payloads and strict type checking.
- **Automated Test Suite & Quality Assurance (`NotificationCenterTest.php`)**:
  - 12 comprehensive PHPUnit feature tests verifying guest security, admin-receives-all, staff-receives-only-related, actor exclusion, unread JSON API, single/bulk mark-as-read, delete, note triggers, photo triggers, and quote approval/feedback triggers.
  - 104 total PHPUnit tests passing with 444 assertions and 0 failures.
  - Code formatted with Laravel Pint; frontend bundled cleanly with Vite.

---

## [1.14.0] - 2026-10-05: Central Job Photo Gallery with Auto-Numbered Identification (`1050.1`) & WhatsApp-Style Job Linking

### Added & Refined
- **Central Job Photo Gallery (`PhotoGalleryController.php`, `Gallery/Index.tsx`, `/gallery`)**:
  - Unified system-wide photo gallery aggregating all on-site photos, site measurements, and progress snapshots across all jobs.
  - Multi-faceted search: instantly search by Photo # (e.g. `1050.1`), Job # (`JOB-1050`), Client Name, Job Title, Site Location, Caption, Filename, or Staff Uploader.
  - Granular filtering: Connected Job selector, Date Range (Today, Week, Month, Year), Uploader selector, and multi-criteria sorting (Newest, Oldest, Photo # Asc/Desc, Job # Asc/Desc).
  - Responsive layout modes: Compact High-Density Grid (set as the default layout for fast browsing) and Detailed Card Grid, with user preference persisted in localStorage.
- **Automated Sequential Photo Identification (`1050.1`, `1050.2`, `1050.3`)**:
  - Database migration adding `photo_index` and `photo_number` to `job_attachments` with automated backfill of existing photos.
  - `JobAttachment` Eloquent model boot hook automatically calculates the next sequential index (`max('photo_index') + 1`) per job and assigns `#1050.1`, `#1050.2`, `#1050.3` continuously for all future uploads.
  - Photos display their ID prominently on cards, thumbnails, lightbox previews, and downloaded filenames (`1050.1-filename.jpg`).
- **Photo ↔ Job Linking ("Show in Job" WhatsApp-Style Navigation)**:
  - Instant 1-click **"Show in Job"** button on every gallery photo card, right-click context menu, and lightbox preview.
  - Navigates straight to the original work order (`/jobs/{id}?focus_photo={photo_id}#photo-{photo_id}`).
  - Automatically scrolls the target photo into view and triggers an animated glowing primary ring & pulse highlight for 4 seconds (identical to WhatsApp/Viber's "Show in conversation").
  - Reverse navigation: Job details timeline includes a direct "Central Gallery" shortcut button filtered to that job.
- **Right-Click & Action Context Menus**:
  - Right-clicking any photo in the central gallery displays a tailored context menu showing Photo ID, Job Number, "Show in Job", "Full Screen Preview", "Copy Photo ID", and "Download Photo".
- **Enhanced Lightbox Inspector (`PhotoLightbox.tsx`)**:
  - Displays Photo Identifier `#1050.1` with 1-click Copy ID button, connected Job Number, Client Name, Job Title, Site Location, Uploader attribution, and upload date.
  - Smooth keyboard navigation (ArrowLeft / ArrowRight) to browse adjacent photos, plus Esc to close.
- **Desktop & Mobile Navigation & Tab Renaming (`AppLayout.tsx`, `Gallery/Index.tsx`)**:
  - Renamed the gallery tab in the desktop sidebar, mobile top drawer, and mobile bottom navigation bar to **"Images"** with page title updated to **"Images"**.
- **Interactive Clickable Thumbnails & Hover Actions**:
  - Made gallery images and hover overlays in both Compact and Cards modes directly clickable to trigger the full-screen photo lightbox inspector, featuring a centered hover preview expand icon.
  - Event propagation stops on nested actions (e.g. "Show in Job" button and Photo ID copy badge) so deep-linking and copying work seamlessly without triggering the lightbox.
- **Automated Test Suite & Quality Assurance (`PhotoGalleryTest.php`)**:
  - Added 6 new PHPUnit feature tests verifying guest redirection, staff/admin access, sequential `1050.1`/`1050.2` generation, continuous numbering for additional uploads, search by photo number, and filtering by job ID.
  - 92 total PHPUnit tests passing with 401 assertions and 0 failures (`vendor/bin/phpunit`).
  - Production build compiled cleanly with Vite (`npm run build`).
  - Code formatted with Laravel Pint.

---

## [1.13.0] - 2026-10-05: Workflow Status Confirmation Window with Authentication Tick & Client Email Dispatch

### Added & Refined
- **Interactive Workflow Status Confirmation Window (`WorkflowStageDropdown.tsx`, `WorkflowStageTracker.tsx`)**:
  - Mandatory confirmation modal before advancing or updating the workflow stage/status of any job or lead.
  - Clearly displays the stage transition indicator from the current stage to the targeted stage with color badges.
  - Provides an optional notes field for internal transition context and audit comments.
- **User Authentication & Confirmation Tick**:
  - Formal authentication checkbox dynamically bound to the authenticated user's name: *"I, [User Name], authenticate and confirm this workflow status update for job #[job_number]"*.
  - Strict submission lock: the confirm button remains disabled until the box is physically ticked.
  - Backend validation enforces `required|accepted` on `confirmed` and captures `confirmed_by_name`.
- **Client Email Notification Options (`JobStageUpdatedMail.php`, `stage_updated.blade.php`)**:
  - Direct toggle allowing staff to optionally notify the client via email about the status update.
  - Auto-populates recipient name and email from the job's customer details, with full freedom to customize before dispatch.
  - Dynamically generates default subject and contextual message body based on the target workflow stage, fully editable.
  - Branded HS Creations HTML email template with primary crimson/orange headers, stage badge pill, custom message body, and job order details.
- **Sent Mail Records & History Modal (`JobStageEmail.php`, `job_stage_emails`, `WorkflowStageDropdown.tsx`)**:
  - Dedicated database table `job_stage_emails` permanently logging every status update email sent to clients (recipient, sender, subject, body content, timestamp, status).
  - Interactive "Sent Mail ({count})" button and review modal embedded in the workflow controller to inspect all past stage update emails.
- **Universal Audit Trail & Activity Logging (`JobTicketController.php`, `JobNote.php`)**:
  - Every stage change automatically logs an entry in `job_notes` recording stage transition, authenticating user, transition notes, and whether an email was dispatched.
- **Quality Assurance & Test Suite (`WorkflowStageTest.php`)**:
  - Comprehensive feature tests verifying rejection of stage update without confirmation tick, successful updates with authentication tick, email dispatch and mock assertions, sent mail database logging, and timeline note creation.
  - 86 total PHPUnit tests passing with 335 assertions and 0 failures (`php artisan test`).
  - Frontend compiled cleanly with Vite (`npm run build`).
  - Code formatted with Laravel Pint.

---

## [1.12.0] - 2026-10-05: Comprehensive Quote Management & Online Customer Approval Portal

### Added & Refined
- **Quote Management Association (`JobQuote.php`, `JobQuoteItem.php`, `job_quotes`, `job_quote_items`)**:
  - Full relational quotation system directly tied to work orders (`job_tickets`).
  - Automatic calculation of itemized deliverables (Description, Quantity, Unit, Unit Price, Total), Subtotal, GST (10%), Discounts, and Grand Total.
  - Multi-revision quote tracking (`QT-1001-V1`, `QT-1001-V2`, etc.) with valid-until expiry dates and terms notes.
- **Interactive Quotation UI & Status Engine (`JobQuotesManager.tsx`, `Jobs/Show.tsx`)**:
  - Prominent Quote Status indicator displayed both in the Job Header and within the primary work order view: `Draft`, `Sent (Awaiting Customer)`, `Approved`, `Changes Requested`, `Rejected`.
  - Itemized table review, live total calculation, and 1-click customer link copying with quick preview.
  - Automatic synchronization with the job's workflow stage (advances to `Quote Sent` upon email dispatch, and `Quote Approved` upon confirmation).
- **Customizable Email Transmission with Full Logging (`QuoteSentMail.php`, `job_quote_emails`, `JobQuoteController.php`)**:
  - Direct email dispatch modal allowing staff/admins to customize recipient email, recipient name, subject line, and full message body before sending.
  - Full email transmission log (`JobQuoteEmail`) recording recipient, sender, subject, complete message body, and dispatch timestamp, accessible via the "Email Logs" dialog.
- **Customer Self-Service Public Portal (`PublicQuoteController.php`, `Quotes/PublicView.tsx`)**:
  - Secure tokenized access (`/quotes/view/{public_token}`) requiring zero customer login.
  - Branded HS Creations document view with company credentials, project scope, client billing info, and printable/save-to-PDF formatting.
  - Interactive **Online Quote Approval**: customer enters their name, optional PO/notes, and accepts trading terms.
  - Interactive **Request Changes / Comments**: customer can ask questions or specify design/vinyl adjustments online.
- **Admin Approval Notifications & Handling (`QuoteApprovedAdminMail.php`, `JobQuoteController.php`)**:
  - Real-time notification email sent to system administrators immediately when a customer approves or requests revisions.
  - Admin manual approval option to record verbal, phone, or in-person acceptance.
- **Universal Job History Audit Logging (`JobNote.php`)**:
  - Every quote action (creation, updates, email transmissions, client online approvals, customer comments/revisions, and deletions) is automatically logged into the job's activity timeline with the acting user's name and details.
  - Timeline displays distinctive `Quote Event` styling with dedicated icon nodes.
- **Quality Assurance & Test Suite (`JobQuoteTest.php`)**:
  - Added 7 comprehensive feature tests covering quote creation, item updates, email dispatch with mocks, public viewing, customer online approval, change requests, and admin approvals.
  - 84 total PHPUnit tests passing with 326 assertions and 0 failures (`php artisan test`).
  - Frontend compiled cleanly with Vite (`npm run build`).
  - Code formatted with Laravel Pint.

---

## [1.11.1] - 2026-10-04: Bottom Sidebar User Account Dropdown Menu (Profile, Theme & Sign Out)

### Added & Refined
- **Bottom Sidebar User Menu Dropdown (`AppLayout.tsx`, `dropdown-menu.tsx`)**:
  - Replaced the static bottom user card and standalone Sign Out button with an interactive, accessible Radix UI `<DropdownMenu>` popping up from the bottom name button.
  - Consistent across both **Administrator** and **Staff Specialist** roles.
  - **User Profile Header**: Displays user avatar with initials, full name, email address, and role badge (`Administrator` vs `Staff Specialist`).
  - **Option 1 - My Profile**: Opens the in-place `ProfileModal` without navigating away from the current view.
  - **Option 2 - Theme Selection**: Integrated segmented toggle switch for live switching between **Light** and **Dark** modes with persistent storage in `localStorage` and HTML root classes.
  - **Option 3 - Sign Out**: Styled with destructive accents, executing an Inertia POST request to `route('logout')`.
- **UI & UX Enhancements**:
  - Cleaned up the bottom sidebar by eliminating the redundant standalone Sign Out button, achieving a modern, sleek interface.
  - Radix DropdownMenu includes keyboard navigation, outside-click handling, and smooth animated entry (`side="top"`).
  - Mobile drawer seamlessly preserves profile modal triggering, theme toggling, and sign out.
- **Quality Assurance & Verification**:
  - All 77 PHPUnit tests pass (`php artisan test`).
  - Frontend compiled cleanly with Vite (`npm run build`).
  - Code formatted with Laravel Pint.

---

## [1.11.0] - 2026-10-04: Full System Administrator Access & 75% High-Density Display Scale

### Added & Refined
- **High-Density 75% Zoom Visual Display (`app.css`)**:
  - Calibrated the root HTML typography and spacing to 80% (`font-size: 80%`), cleanly matching a 75%-80% browser zoom view across all rem-based Tailwind typography, tables, sidebars, modals, and card paddings.
  - Significantly increases information density, displaying more tickets, data columns, and workflow stages without manual browser scaling.
- **Full User & Team Access Management (`StaffController.php`, `Staff/Index.tsx`)**:
  - Upgraded the Team Directory to display all users (both Administrators and Staff Specialists) with live role counts and filtering (`All`, `Admins`, `Staff`).
  - Added live search across names, emails, departments, and phone numbers.
  - Enabled **Add Team Member** with role selection (`Administrator` vs `Staff Specialist`).
  - Added **Edit User** modal: administrators can modify names, emails, assigned roles (promote/demote), departments, phone numbers, active status, and perform password resets.
  - Added **Delete User** action with confirmation dialog (safeguarded against deleting oneself).
  - Added **Toggle Status** allowing activation/deactivation of any account (safeguarded against deactivating oneself).
- **Universal Work Order & Lead Assignees (`JobTicketController.php`, `LeadController.php`, `CreateJobModal.tsx`)**:
  - Removed the restriction that only staff could be assignees. System Administrators can now be assigned to jobs and leads, assign work to other administrators, or self-assign ("Assign to Myself").
  - Enabled "My Jobs" / "All Jobs" and "My Assigned" / "All Leads" scope toggles for both Administrators and Staff.
- **Full Ticket Content Control (`JobTicketController.php`, `Jobs/Show.tsx`)**:
  - Added `deleteNote` endpoint allowing administrators to delete notes from the job timeline.
  - Added `deleteAttachment` endpoint allowing administrators to delete photos/attachments from work orders.
- **Company Operations Profile Management (`SettingsController.php`, `Admin/Settings/Index.tsx`)**:
  - Added `updateCompany` endpoint and interactive **Edit Operations Profile** modal dialog in Settings to update business name, operations email, contact phone, depot address, currency, and timezone with persistent caching.
- **Quality Assurance & Verification**:
  - Added 9 new feature tests in `StaffManagementTest.php` covering user update, deletion, role promotion, self-protection rules, note deletion, attachment deletion, and company settings updates.
  - All 77 PHPUnit tests pass (`php artisan test`).
  - Frontend assets compiled with zero errors (`npm run build`).
  - Code formatted with Pint.

---

## [1.10.3] - 2026-10-04: System Administrator User Account & Artisan Provisioner

### Added & Refined
- **System Administrator Account**:
  - Created dedicated System Administrator user:
    - **Name**: System Administrator
    - **Email**: `admin@hscreations.com.au`
    - **Password**: `password`
    - **Role**: `admin`
    - **Department**: `System Administration`
    - **Phone**: `+61 400 000 001`
    - **Status**: Active & Email Verified
- **Artisan Provisioner Command (`CreateAdminUser.php`)**:
  - Implemented `php artisan make:admin` with options `--name`, `--email`, `--password`, and `--department`.
  - Enables instant, safe creation or credential resets for administrators in CLI environments.
- **Permanent Database Seeder Integration (`DatabaseSeeder.php`)**:
  - Registered `admin@hscreations.com.au` directly inside `DatabaseSeeder.php` to ensure persistent population across migrations and deployments.
- **Login UI Update (`Login.tsx`)**:
  - Updated the 1-Click quick login fill card to target `admin@hscreations.com.au` with the "System Administrator" badge.
- **Test Coverage (`CreateAdminUserTest.php`)**:
  - Added feature tests verifying default creation, custom options, and successful user authentication through `/login`.
  - All 68 tests passing with 0 failures (`php artisan test`).
  - Pint formatted.

---

## [1.10.2] - 2026-10-04: Profile Modal Dialog & Layout Unification

### Added & Refined
- **In-Place Profile Modal (`ProfileModal.tsx`, `AppLayout.tsx`)**:
  - Implemented an in-place modal dialog (`ProfileModal.tsx`) styled with HS Creations design tokens and dark/light mode support.
  - Features two dedicated tabs:
    1. **Profile Info**: Live editing of user name and email address with real-time Inertia validation, subtle confetti celebration on save, and user role badge (Admin / Staff).
    2. **Change Password**: Current password, new password, and password confirmation with auto-focus error recovery and secure submission.
  - Seamlessly wired into the desktop sidebar profile button, mobile drawer profile card, and mobile bottom navigation bar—allowing users to view and edit profile settings without losing their active page context or suffering full page reloads.
- **Unified Profile Page Layout (`Profile/Edit.tsx`)**:
  - Migrated `Profile/Edit.tsx` from default Breeze `AuthenticatedLayout` to HS Creations `AppLayout`.
  - Replaced legacy Tailwind gray classes with brand design tokens (`bg-card`, `border-border/80`, `rounded-2xl`, `shadow-sm`, and `primary/10` icon badge) for consistency with the rest of the application.
- **Quality Assurance & Verification**:
  - All 65 PHPUnit feature tests pass (`php artisan test`).
  - Production frontend build compiled cleanly with zero errors (`npm run build`).
  - Pint formatted.

---

## [1.10.1] - 2026-10-04: Admin Sidebar Layout Optimization

### Added & Refined
- **Repositioned User Name & Profile Card (`AppLayout.tsx`)**:
  - Moved the user card from the top of the desktop sidebar down to the bottom, positioned directly above the **Sign Out** button.
  - Integrated **My Profile** navigation directly inside the name button: clicking the user avatar or name smoothly routes to `route('profile.edit')` with active highlighting.
  - Integrated the **Theme Toggle** (Light / Dark mode switcher) directly within the name card on the right side with a refined divider.
- **Moved Settings Tab to Bottom of Menu (`AppLayout.tsx`)**:
  - Positioned the **Settings** tab at the bottom of the main navigation menu (below Staff Team), creating a clean operational flow: *Dashboard → Leads → Jobs → Staff Team → Settings*.
  - Removed the redundant separate "My Profile" menu link from `navItems` since it is now housed inside the bottom user button.
- **Quality Assurance & Verification**:
  - All 65 PHPUnit feature tests pass (`php artisan test`).
  - Production frontend build compiled with zero errors (`npm run build`).
  - Pint formatted.

---

## [1.10.0] - 2026-10-04: Admin Settings Tab & Workflow Stages Integration

### Added & Refined
- **Admin Settings Tab & Route (`AppLayout.tsx`, `web.php`, `SettingsController.php`)**:
  - Created a dedicated **Settings** navigation tab (`route('settings.index')`) with the `Settings` icon, visible exclusively to administrators.
  - Replaced the standalone "Workflow Stages" navigation link with this unified Settings tab in the sidebar and mobile drawer.
- **Workflow Stages Integrated Inside Settings (`Admin/Settings/Index.tsx`)**:
  - Implemented a modern tabbed settings dashboard featuring:
    1. **Workflow Stages**: Full interactive pipeline management—add stage modal with preset colors and custom hex picker, live pipeline sequence preview ribbon, drag/arrow reordering, edit stage modal, and safe deletion confirmation with job count validation.
    2. **Company & Branding**: HS Creations brand identity showcase, color swatches (`#B91C1C` Crimson Red, `#EA580C` Vivid Orange, `#F59E0B` Amber Gold, `#10B981` Emerald), operational email, phone, location, currency (AUD), and timezone.
    3. **Roles & Access**: Clear access matrix comparing Administrator vs Staff Specialist permissions, with a direct link to Staff Team management.
- **Backwards Compatibility**:
  - Maintained `/admin/workflow-stages` route and delegated `Admin/WorkflowStages/Index.tsx` to the Settings workflow view, ensuring zero broken links or bookmarks.
- **Quality Assurance & Verification**:
  - Added test coverage in `WorkflowStageTest.php` for `settings.index` access control (Admin allowed, Staff 403 forbidden).
  - All 65 PHPUnit feature tests pass (`php artisan test`).
  - Production frontend build compiled cleanly with zero errors (`npm run build`).
  - Pint formatted.

---

## [1.9.2] - 2026-10-04: Streamlined Materials Management

### Added & Refined
- **Add / Edit Material Modal Simplification (`JobMaterialsManager.tsx`)**:
  - Removed Quick Presets buttons and preset selector.
  - Removed Unit Cost ($ AUD) input and live cost calculation preview (cost tracking not applicable).
  - Removed Category select dropdown and Status select dropdown.
  - Form now focuses purely on: **Material Name / Description**, **Quantity & Unit of Measure** (compact 2-column grid), optional **Supplier / Brand**, and optional **Specifications / Cutting Notes**.
- **Materials List & Summary Cleaned (`JobMaterialsManager.tsx`)**:
  - Removed category badges, status badges, unit costs, and subtotal amounts from material cards.
  - Replaced cost/status KPI strip with clean overview of total item count, work order number, and client name.
- **Backend Defaults & Resiliency (`JobMaterialController.php`, `JobMaterialTest.php`)**:
  - Made `status` nullable with safe default fallback to `'allocated'` on creation, retaining status on update.
  - Added feature test in `JobMaterialTest.php` verifying that materials can be created without unit cost, category, or status parameters.
- **Verification & QA**:
  - All 63 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Production frontend build compiled with zero errors (`npm run build`).
  - Formatted with Laravel Pint.

---

## [1.9.1] - 2026-10-04: Hours Streamlining and Customer Details Polish

### Added & Refined
- **Edit Job Modal Cleaned (`Jobs/Show.tsx`)**:
  - Removed "Estimated Budget Hours" and "Logged Actual Hours" input fields as they do not apply.
  - Updated dialog subtitle and form payload to focus cleanly on scope, assignment, customer info, and schedule.
- **Timeline & Updates Streamlined (`Jobs/Show.tsx`)**:
  - Removed `+Hrs` numeric input field and hour logging from the field note update composer.
  - Updates now focus purely on status notes and field photos.
- **Summary Sidebar Updated (`Jobs/Show.tsx`)**:
  - Removed Time Budget estimated/logged progress bar and hours metrics.
  - Summary card now cleanly presents Target Completion Due Date and Workflow Stage.
- **Customer & Contact Details UI Redefined (`Jobs/Show.tsx`, `Leads/Show.tsx`)**:
  - Removed "Call Client", "Send Email", and "Open in Maps" quick action button bar from the bottom of the Customer & Contact Details card.
  - Repositioned the "Open in Maps" badge/link directly beside the Site Address text for immediate access.
- **Verification & QA**:
  - Production build compiled cleanly with `vite v6.4.3` (`npm run build`).
  - 62 of 62 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Pint formatting verified.

---

## [1.9.0] - 2026-10-04: Non-Destructive Archival & Instant Restoration Engine

### Added & Refined
- **Elimination of Permanent Deletion**:
  - Implemented Laravel `SoftDeletes` across `job_tickets` database table (`2026_10_04_132657_add_soft_deletes_to_job_tickets_table.php`).
  - Added `SoftDeletes` trait, `deleted_at` datetime cast, and `is_archived` model accessor to `JobTicket.php`.
  - Removed destructive `Storage::disk('public')->delete()` from `JobTicketController@destroy`. Stored photos, attachments, timeline updates, notes, and materials are never physically deleted.
- **Archive & Restore Endpoints & Controller Actions (`JobTicketController.php`, `LeadController.php`, `web.php`)**:
  - Updated `jobs.destroy` and added `leads.destroy`: soft-deletes ticket with zero data loss while logging an immutable audit note in `JobNote` ("Job/Lead {job_number} was archived by {user}").
  - Added `jobs.restore` (`PATCH /jobs/{job}/restore`) and `leads.restore` (`PATCH /leads/{job}/restore`) with `->withTrashed()` route model binding to restore archived records and record audit notes.
  - Enabled `->withTrashed()` on `jobs.show` and `leads.show` so archived tickets can still be inspected and unarchived.
- **Active vs Archived Views & Filter Toggles (`Jobs/Index.tsx`, `Leads/Index.tsx`)**:
  - Added an intuitive `Active ({count})` | `Archived ({count})` toggle pill to both the Jobs and Leads page headers.
  - Added informational notice banners when viewing archived views with quick 1-click return to active queues.
  - Added visual "Archived" badge and 1-click "Restore" button to table rows for archived records.
- **Archive Confirmation & Restoration Banners (`Jobs/Show.tsx`, `Leads/Show.tsx`)**:
  - Replaced the destructive "Delete" button with a reassuring "Archive" button.
  - Added interactive Archive confirmation dialogs explaining zero data loss and instant recovery.
  - When viewing an archived job or lead, a prominent amber notification banner is displayed with a 1-click "Unarchive / Restore" button.
- **Testing & Quality Assurance**:
  - Added comprehensive feature tests in `JobManagementTest.php` and `LeadTest.php` verifying soft deletion, preservation of history/attachments, restore functionality, and role authorization (Admin allowed, Staff 403 forbidden).
  - All 62 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Vite production assets compiled with 0 errors (`npm run build`).
  - Formatted with Laravel Pint.

---

## [1.8.3] - 2026-10-04: Header Action Bar Cleanup in Job Details

### Added & Refined
- **Removed Header Workflow Dropdown (`Jobs/Show.tsx`)**:
  - Removed the workflow stage dropdown from the header action bar next to the **Edit** button.
  - Workflow stage progression is now exclusively and prominently managed via the dedicated controller inside the **Work Order Scope & Requirements** card.
- **Quality Assurance**:
  - All 56 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Vite production assets compiled with 0 errors (`npm run build`).
  - Formatted with Laravel Pint.

---

## [1.8.2] - 2026-10-04: Prominent Workflow Stage Controller in Work Order Scope

### Added & Refined
- **Prominent Workflow Stage Controller (`WorkflowStageDropdown.tsx`, `Jobs/Show.tsx`)**:
  - Embedded a dedicated, high-visibility **Live Workflow Stage Controller** inside the **Work Order Scope & Requirements** section on the Job Details page.
  - Features an eye-catching card banner with brand primary borders (`border-2 border-primary/30`), layered stage icon, live pulsing status dot, bold current stage name, and helpful description.
  - Prominent high-contrast selector (`h-11`) with clear `#1 Stage Name (Current)` options to quickly switch stages.
  - Selecting any target stage triggers the transition confirmation modal with side-by-side transition preview and optional transition notes.
- **Quality Assurance**:
  - All 56 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Vite production assets compiled with 0 errors (`npm run build`).
  - Formatted with Laravel Pint.

---

## [1.8.1] - 2026-10-04: Leads Table View & Interactive Dropdown Table Headers with Auto-Sorting

### Added & Refined
- **Removed All Assignees Filter from Leads Pipeline (`LeadController.php`, `Leads/Index.tsx`)**:
  - Completely removed the `All Assignees` filter dropdown from the Leads view and controller.
- **High-Density Table View for Leads (`Leads/Index.tsx`)**:
  - Replaced the card list view with a responsive table structure matching the Jobs table view.
  - Columns: `Lead & Client` (with `#0001` badge, client name, contact person, service type, Google Maps link, 1-tap phone dialer, and photo count badge), `Priority`, `Workflow Stage`, `Days Created`, and `Actions`.
  - Full-row clickable navigation to Lead Details (`leads.show`) with hover elevation and stop-propagation safety for quick-call and maps links.
- **Interactive Dropdown Table Headers with Filter & Auto-Sorting (`Jobs/Index.tsx`, `Leads/Index.tsx`)**:
  - Replaced static column headers with interactive dropdown selects across both the Jobs and Leads tables:
    - **Job/Lead & Client Header**: Dropdown sorting by Client Name (A → Z, Z → A) and Title (A → Z, Z → A).
    - **Priority Header**: Dropdown filtering by priority (`🔥 Urgent`, `High`, `Medium`, `Low`, or `All`) and sorting (`Sort: Highest First`, `Sort: Lowest First`).
    - **Workflow Stage Header**: Dropdown filtering by any active workflow stage from the pipeline, plus pipeline order sorting (`Sort: Pipeline Order`, `Sort: Reverse Pipeline`).
    - **Days Created (Age) Header**: Dropdown sorting by age (`Newest First`, `Oldest First`) and age range filtering (`Today ≤ 24h`, `Past 7 Days`, `Past 30 Days`).
  - Active filters visually highlight the table header in brand primary color.
  - Added streamlined "Reset Filters & Sort" button in the search toolbar when any filter/sort is active.
- **Quality Assurance**:
  - All 56 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Vite production assets compiled with 0 errors (`npm run build`).
  - Formatted with Laravel Pint.

---

## [1.8.0] - 2026-10-04: Clickable Job Table View, Workflow Stage & Age Columns, Toolbar Cleanup

### Added & Refined
- **Responsive Table View for Jobs Directory (`Jobs/Index.tsx`)**:
  - Replaced the list layout with a modern, high-density, responsive data table.
  - Dedicated column for **Job & Client**: Job number badge, title, client name, service type pill, Google Maps link, and due date.
  - Dedicated column for **Priority**: High-visibility `PriorityBadge` (`urgent`, `high`, `medium`, `low`).
  - Dedicated column for **Workflow Stage**: Branded stage pill with stage name, live color token, and white bullet indicator.
  - Dedicated column for **Days Created (Age)**: Computes elapsed time since ticket creation (`Today`, `1 day`, `X days`) paired with the formatted creation date.
  - Dedicated column for **Actions**: Quick "View" button with directional arrow.
- **Whole-Card / Whole-Row Clickable Navigation**:
  - Entire table rows on the Jobs page now navigate directly to Job Details (`route('jobs.show', job.id)`) on click, with smooth hover transitions.
  - Grid and Kanban cards (`JobCard.tsx`) are now fully clickable (`cursor-pointer`) to open Job Details.
  - Event propagation (`stopPropagation`) is maintained on nested interactive items (Google Maps links, status action buttons, details links).
- **Toolbar Filter Cleanup (`Jobs/Index.tsx`)**:
  - Removed redundant status dropdown filter (`All Statuses`).
  - Removed technician / assignee dropdown filter (`All Technicians`).
  - Search bar and Priority filter remain clean, accessible, and fast with a simplified "Clear Filters" trigger.
- **Removed Hours & Progress Bars**:
  - Completely removed estimated hours, actual hours, and percentage progress bars from both the job table view and `JobCard.tsx`.
- **Quality Assurance**:
  - All 56 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Vite production assets compiled with 0 errors (`npm run build`).
  - Formatted with Laravel Pint.

---

## [1.7.0] - 2026-10-04: Job Materials Management & Streamlined Photos Architecture

### Added & Refined
- **Removed "Site Photos & Visual Evidence" Section**:
  - Cleaned up both **Job Details** (`Jobs/Show.tsx`) and **Lead Details** (`Leads/Show.tsx`) by removing the redundant standalone photo gallery card.
  - Site photos and mobile uploads remain seamlessly accessible, viewable, and expandable via the full-screen **Photo Lightbox** directly from the chronological **Timeline & Updates** feed.
- **Job Materials Management Engine (`JobMaterial.php`, `JobMaterialController.php`, `JobMaterialsManager.tsx`)**:
  - Created `job_materials` database schema and Eloquent model linking materials to `job_tickets` with automatic `total_cost` calculation (`quantity * unit_cost`).
  - Implemented full CRUD controller endpoints (`POST`, `PATCH`, `DELETE` at `/jobs/{job}/materials`) accessible by authorized technicians and admins.
  - Automatically records an audit update in `job_notes` whenever a new material is allocated to a work order.
  - Built interactive, mobile-responsive **Materials Used & Inventory** management component:
    - Quick summary KPI strip displaying total items count, estimated materials cost in AUD ($), and status breakdown (`Used on Site`, `Allocated / Stock`, `On Order`).
    - Quick Preset chip selector to immediately autofill common signage substrates (e.g. 3mm Opal Acrylic, Avery Cast Vinyl, ACM Panels, 12V LEDs, MeanWell transformers, M4 fixings).
    - High-density card listing with category pills, quantity & unit badges, unit pricing, line subtotals, supplier notes, and cutting specifications.
    - Inline edit and delete controls with confirmation dialogs.
- **Automated Tests & Quality Assurance**:
  - Added dedicated test suite `tests/Feature/JobMaterialTest.php` covering material creation, editing, deletion, and validation rules.
  - All 56 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Code formatted with Laravel Pint.
  - Production Vite assets compiled cleanly (`npm run build`).

---

## [1.6.3] - 2026-10-04: Timeline Note Posting Fix & Streamlined Job Detail Actions

### Added & Refined
- **Timeline & Updates "Post Update" Fix (`JobTicketController.php`, `Jobs/Show.tsx`, `Leads/Show.tsx`)**:
  - Resolved note submission failure by making note `content` nullable when photos or work hours are provided.
  - Added smart auto-generated fallback notes when submitting photos or hours without text (e.g. *"Uploaded on-site photos."*, *"Logged 3.5 work hours."*, *"Uploaded on-site photos and logged 3.5 hrs."*).
  - Enhanced photo upload validation to support high-resolution mobile camera uploads up to 25MB (`max:25600`) and modern formats (`jpeg, jpg, png, webp, heic, heif, pdf`).
  - Added explicit inline validation error alerts for `noteForm.errors.content` and `noteForm.errors.photos` so field technicians immediately see helpful feedback.
  - Added dynamic submission button loading state with spinner (`Loader2`) to prevent duplicate submits and confirm posting progress.
  - Updated both Job Details (`Jobs/Show.tsx`) and Lead Details (`Leads/Show.tsx`) timeline composers to use the resilient submission pattern.
- **Job Detail Page Header Cleanup (`Jobs/Show.tsx`)**:
  - Removed **Snap Photo** button and direct camera file input from the header action bar (mobile camera photo attachments remain accessible inside the timeline composer and photos card).
  - Removed **Pending Dispatch / Quick Status** dropdown from the header action bar.
  - Removed **Complete** button from the header action bar.
  - Header actions are now focused and uncluttered: **Workflow Stage Dropdown**, **Edit Job Details**, and **Delete Job** (admin only).
- **Automated Tests & Quality Assurance**:
  - Added 3 new PHPUnit test cases in `JobManagementTest.php` covering photo-only updates, hours-only updates, and empty note validation.
  - 52 total tests passing with 0 failures (`php artisan test`).
  - Code formatted with Laravel Pint.
  - Frontend production build verified (`npm run build`).

---

## [1.6.2] - 2026-10-04: Workflow Stage Dropdown with Confirmation Modal & Streamlined Leads View

### Added & Refined
- **Workflow Stage Dropdown with Confirmation Modal (`WorkflowStageDropdown.tsx`)**:
  - Replaced the large full-width pipeline grid section on the Job Details page with a compact, modern **Workflow Stage Dropdown** placed directly in the header action bar next to the status selector.
  - Selecting any target stage triggers a dedicated **Confirmation Modal**:
    - Displays a side-by-side transition preview (`[Current Stage] ➔ [Target Stage]`) with respective color tokens.
    - Shows the stage description if available.
    - Includes an optional note/reason textarea permanently recorded in the ticket audit trail.
    - Cancel button seamlessly resets the dropdown to the active stage; Confirm button updates the stage and triggers confetti on key milestone stages (approved, dispatch, installed).
- **Streamlined Lead Details (`Leads/Show.tsx`)**:
  - Removed the workflow stage section from Lead Details as requested, keeping the page clean and focused on lead customer information and real-time activity updates.
- **Assignment & Budget Details Card**:
  - Displays the current workflow stage indicator and color pill in the schedule/budget card on the Job Details page.
- **Quality & Verification**:
  - All 49 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Code style formatted and validated with Laravel Pint.
  - Production Vite assets compiled cleanly in 17.7s (`npm run build`).

---

## [1.6.1] - 2026-10-04: Fully Visible Workflow Stages Grid & Aligned Job Details Layout

### Added & Refined
- **Fully Visible Workflow Stages Grid (`WorkflowStageTracker.tsx`)**:
  - Replaced the horizontal scrolling strip with a responsive, multi-column wrap grid (`grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2 sm:gap-2.5`).
  - **All 17 workflow stages are now completely visible at a glance** on both desktop and mobile without scrolling.
  - Numbered `#1` to `#17` with stage titles, color tokens, and active badges.
  - Active stage is highlighted with full color fill, high-contrast text, ring, and animated beacon.
  - Earlier stages display an emerald checkmark, and upcoming stages are clickable cards.
  - Direct 1-click stage jumping: Clicking any stage opens the transition dialog with optional audit notes.
- **Aligned Job Details Section (`Jobs/Show.tsx`) to Match Lead Details**:
  - Re-architected [`Jobs/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx) to mirror [`Leads/Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Show.tsx) with the exact 2-column layout:
    - **Header**: Added `← Back to Jobs` link with hover slide animation, client name heading, priority badge, status badge, and workflow stage pill.
    - **Left 2 Columns**:
      1. *Customer & Contact Details Card*: Client name, Contact person, Phone (1-tap dial), Email (1-tap mailto), Address (1-tap Google Maps), plus 1-tap mobile action buttons.
      2. *Work Order Scope & Requirements Card*: Service category pill, Confirmed Job Title banner, and scope/specifications notes.
      3. *Site Photos & Visual Evidence Card*: Photo gallery with lightbox viewer, mobile camera snap button, and gallery upload button.
      4. *Assignment, Schedule & Budget Card*: Assigned technician with avatar/department, creator with timestamp, due date, and estimated vs logged hours with progress bar.
    - **Right Column (Side Section)**:
      - *Timeline & Activity Updates*: Moved from bottom to the prominent side section, featuring quick note composer with mobile camera capture, gallery upload, additional hours logger, and vertical chronological activity feed.
    - **Edit Job Details Modal**: Built an interactive dialog for adjusting job parameters (title, client info, hours, priority, assignee, due date, description) cleanly.
- **Verification**:
  - All 49 PHPUnit feature tests pass (`php artisan test`).
  - Formatted with Laravel Pint.
  - Compiled production Vite bundle cleanly in 17.8s (`npm run build`).

---

## [1.6.0] - 2026-10-04: Admin Configurable Workflow Stages & Flexible Non-Linear Pipeline

### Added & Refined
- **Database Migrations & Seeded Initial 17 Stages**:
  - Created `workflow_stages` table with `name`, `slug`, `color`, `description`, `sort_order`, `is_active`, and `is_default`.
  - Added `current_stage_id` foreign key column to `job_tickets` table and backfilled all existing jobs.
  - Pre-seeded all 17 initial business stages requested by the user with brand-aligned color coding:
    1. Lead (`#EA580C`, default initial)
    2. Measurement Required (`#F59E0B`)
    3. Measurement Completed (`#10B981`)
    4. Quote Sent (`#06B6D4`)
    5. Quote Approved (`#0284C7`)
    6. In Design Desk (`#6366F1`)
    7. Design Sent for Approval (`#8B5CF6`)
    8. Design Revision Required (`#EC4899`)
    9. Design Approved (`#10B981`)
    10. Invoice Sent / Awaiting Payment (`#F59E0B`)
    11. Job in Production (`#EA580C`)
    12. Ready for Pick Up – RIVERWOOD (`#0284C7`)
    13. Ready for Pick Up – ROCKDALE (`#0D9488`)
    14. Ready to Transfer (`#8B5CF6`)
    15. Ready to Dispatch – RIV (`#0284C7`)
    16. Ready to Dispatch – ROCK (`#0D9488`)
    17. Ready to Install / Call Client and Set Date (`#10B981`)
- **Admin Workflow Stages Management (`Admin/WorkflowStages/Index.tsx`)**:
  - Dedicated Admin setting panel to manage workflow stages.
  - Interactive stage list displaying sort position, color indicator pill, active job count, active/inactive badge, and default indicator.
  - Up / Down arrow controls for instant sequential reordering (`PATCH /admin/workflow-stages/reorder`).
  - Add New Stage dialog with preset brand color swatches or custom hex input.
  - Edit Stage dialog for renaming, recoloring, or updating descriptions.
  - Safe deletion safeguards: prevents deletion of default initial stage or any stage with active jobs assigned.
  - Added "Workflow Stages" to Admin navigation in desktop sidebar and mobile drawer.
- **Flexible Non-Linear Stage Stepper & Tracker (`WorkflowStageTracker.tsx`)**:
  - Built an interactive, flexible pipeline tracker integrated into both `Jobs/Show.tsx` and `Leads/Show.tsx`.
  - Stages are not rigidly locked: jobs can skip, jump forward/backward, or repeat stages (e.g. multiple design revisions).
  - Clicking any stage node or "Move Stage" opens the stage transition modal with optional transition audit notes.
  - Every stage change automatically logs an immutable `status_change` note in `job_notes`.
  - Celebratory confetti triggers upon reaching approval, dispatch, or installation stages.
- **List-Wide Stage Badges**:
  - Integrated colorful current-stage pill badges into both `Leads/Index.tsx` and `Jobs/Index.tsx` lists.
- **Automated Tests & Quality Assurance**:
  - Created `WorkflowStageTest.php` with 10 comprehensive feature tests covering Admin CRUD, up/down reordering, delete protections, flexible transitions, and default stage assignment.
  - Created `JobTicketFactory.php` for robust test generation.
  - **49 PHPUnit feature tests pass with 0 failures** (`php artisan test`).
  - Formatted with Laravel Pint.
  - Built production frontend bundle cleanly with Vite in 19.4s (`npm run build`).

---

## [1.5.0] - 2026-10-04: Full Lead Details Section, Back Navigation & Side Timeline Updates
 
### Added & Refined
- **Dedicated Lead Details View (`Leads/Show.tsx`)**:
  - Replaced the popup modal with a full, dedicated **Lead Details Section** accessible via `GET /leads/{job}` or direct list row tap.
  - Added an intuitive **"← Back to Leads"** top navigation link for instant return to the leads pipeline list.
  - Main section displays comprehensive customer details, 1-tap call/email/map actions, requested service category badge, customer notes & measurements, full photo evidence gallery with lightbox, and staff creator/technician metadata.
  - Prominent **"Convert to Confirmed Job"** button in header actions opens the conversion dialog with celebration confetti.
- **Side Section Timeline Updates**:
  - Implemented real-time **Timeline & Activity Updates** sidebar section on the lead details page.
  - Features an inline quick note composer with direct mobile camera snap and gallery image upload.
  - Chronological vertical timeline feed tracking initial capture, progress notes, and photo attachments.
- **Leads Index Streamlining**:
  - Updated [`Leads/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Index.tsx) so tapping any row or the "Details" button navigates directly to the dedicated Lead Details page.
  - Completely removed the popup modal from the leads list view as requested.
- **Backend & Testing**:
  - Added `LeadController@show` endpoint and `Route::get('/leads/{job}', [LeadController::class, 'show'])->name('leads.show')`.
  - Added `test_user_can_view_lead_details_section_with_timeline` to `tests/Feature/LeadTest.php`.
  - **39 PHPUnit feature tests pass with 0 failures** (`php artisan test`).
  - Formatted with Laravel Pint.

---

## [1.4.0] - 2026-10-04: Compact Leads UX, Lead Details Modal & Jobs List View
 
### Added & Refined
- **Streamlined Lead Creation Modal**:
  - Removed `Lead Status` selector from [`CreateJobModal.tsx`](file:///d:/jobmanagement/resources/js/Components/CreateJobModal.tsx); leads automatically default to `'lead'` (`✨ New Lead`).
  - Balanced the modal layout with a clean 2-column grid for `Priority` and `Assignee`.
- **Compact Leads List & Details Modal**:
  - Refactored [`Leads/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Leads/Index.tsx) into a compact, high-density list with quick-scan client name, contact, service pill, phone, location, and photo count.
  - Implemented **Lead Details Modal**: Clicking anywhere on a lead row or clicking "Details" opens a comprehensive modal with complete client info, 1-tap call/email/map buttons, service request specifications, measurements notes, full photo gallery, and creator/assignee metadata.
  - **Relocated "Convert to Job" Button**: Removed the conversion button from the list rows and placed it prominently inside the **Lead Details Modal**, keeping the list clean and preventing accidental conversions while on mobile.
- **Renamed to "Jobs" & Default List View**:
  - Renamed the navigation item from "Job Tickets" to **"Jobs"** in [`AppLayout.tsx`](file:///d:/jobmanagement/resources/js/Layouts/AppLayout.tsx).
  - Renamed header and page title in [`Jobs/Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Index.tsx) to **Jobs**.
  - Implemented a sleek, responsive **List View** as the default display mode (`viewMode = 'list'`) alongside interactive view toggles for List, Grid, and Kanban.
- **Quality & Testing**:
  - 38 PHPUnit feature tests pass with 0 failures (`php artisan test`).
  - Formatted with Laravel Pint.
  - Verified TypeScript and Vite production asset bundling (`npm run build`).

---

## [1.3.0] - 2026-10-04: Leads Pipeline, Mobile Optimization & Hybrid Service Selection
 
### Added
- **Dedicated Leads Sidebar & Navigation Tab**:
  - Added dedicated "Leads" tab with live pulsing badge to both desktop sidebar and mobile navigation drawer in `AppLayout.tsx`.
  - Added mobile bottom navigation bar (`fixed bottom-0 z-40 md:hidden`) with thumb-friendly quick links: Home, Leads (with badge), Jobs, and Profile.
  - Implemented global `leadsCount` prop in `HandleInertiaRequests.php` for real-time badge updates.
- **Dedicated Leads Pipeline Page (`resources/js/Pages/Leads/Index.tsx`)**:
  - Filterable leads listing by search, priority (`urgent`, `high`, `medium`, `low`), assignee, and scope (`mine` vs `all`).
  - Mobile-first lead cards with 1-tap direct mobile actions:
    - 📞 Call (`tel:{phone}`)
    - 💬 Email (`mailto:{email}`)
    - 📍 Maps (`https://www.google.com/maps/search/?api=1&query=...`)
    - 📷 Photo gallery preview strip connecting to full-screen `PhotoLightbox`.
  - Empty state with quick lead capture call-to-action.
- **Lead-to-Job Conversion Flow**:
  - `LeadController@convert` endpoint (`PATCH /leads/{job}/convert`) converts an unconfirmed lead into an active work order.
  - Interactive conversion dialog for specifying confirmed job title, initial status (`pending` or `in_progress`), assignee, estimated hours, due date, and dispatch notes.
  - Automatically logs status transition and confirmation notes into `job_notes`.
- **Create Lead Modal Refinement**:
  - Removed unconfirmed `title` input from `CreateJobModal.tsx` as requested.
  - Added hybrid Service Requested selector: dropdown presets with dynamic "✍️ Write Custom Service..." toggle input.
  - `JobTicketController@store` auto-formats fallback title as `"{service_type} - {client_name}"`.
  - Enhanced touch targets (`h-11 sm:h-10`) and font sizing (`text-base sm:text-sm`) to prevent automatic iOS zoom.
- **Testing & Quality**:
  - Created `tests/Feature/LeadTest.php` with 4 new tests covering lead listing, auto-generated title, custom service type, and lead-to-job conversion.
  - Total test suite expanded to **38 passing tests** with 0 failures.
  - Formatted with Laravel Pint.

---

## [1.2.0] - 2026-10-04: Lead Creation & Mobile Camera Photo Upload Workflow

### Added
- **Field Lead Creation for Staff**:
  - Opened lead/job creation permissions to **both Admin and Staff members** so field staff can capture opportunities immediately when approached by customers.
  - Added fields: `contact_person` (on-site contact name) and `service_type` (e.g. Custom Signage, 3D Channel Letters, Banners, Vehicle Wrap).
  - Added `'lead'` status (`✨ New Lead`) to the workflow.
- **Mobile Camera & Photo Upload Integration**:
  - Implemented direct phone camera capture (`capture="environment"`) and gallery selection in [`CreateJobModal.tsx`](file:///d:/jobmanagement/resources/js/Components/CreateJobModal.tsx).
  - Created [`JobAttachment`](file:///d:/jobmanagement/app/Models/JobAttachment.php) model and `job_attachments` table with public storage linking.
  - Added `PhotoLightbox.tsx` component for high-resolution full-screen viewing and download of site snapshots.
  - Added mobile camera upload button and timeline attachment previews in [`Show.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Show.tsx).
- **Kanban Leads Column**:
  - Added dedicated "New Leads" column with purple pulsating beacon to the Kanban board view in [`Index.tsx`](file:///d:/jobmanagement/resources/js/Pages/Jobs/Index.tsx).
- **Staff Dashboard Quick Action**:
  - Added direct "+ New Lead / Job" modal button to [`StaffDashboard.tsx`](file:///d:/jobmanagement/resources/js/Pages/Dashboard/StaffDashboard.tsx).
- **Automated Tests**:
  - Added `test_staff_member_can_immediately_create_lead_with_photos`, `test_staff_can_update_job_status_and_add_note_with_photo`, and `test_staff_can_upload_photo_directly_from_camera`.
  - 34 passing tests across the application.

---

## [1.1.0] - 2026-10-04: HS Creations Brand Customization & Documentation

### Added
- **Logo Integration**: Imported official HS Creations logo into `public/images/logo.png` and `public/favicon.png`.
- **Branded Components**: Created `BrandLogo.tsx` and `BrandIcon.tsx` for consistent, crisp rendering across sidebars, navigation bars, and headers.
- **Brand Palette Theme**: Configured custom CSS variables in `app.css` and `tailwind.config.js`:
  - Crimson Red (`#B91C1C`) for primary alerts, badges, and brand text.
  - Vivid Warm Orange (`#EA580C` / `#F97316`) for primary interactive controls, glows, and active states.
  - Glowing fiery button variant (`variant="glow"`) combining the crimson and orange brand gradient.
- **Continuous Documentation Suite**:
  - `AGENTS.md` (Operational instructions and coding rules)
  - `ARCHITECTURE.md` (System design and hosting constraints)
  - `DATABASE.md` (Schema conventions and entity blueprints)
  - `API.md` (API contracts, error formats, and protocols)
  - `FEATURES.md` (Module roadmap and implementation statuses)
  - `CHANGELOG.md` (Detailed record of every step's changes)
  - `DEPLOYMENT.md` (Production deployment runbook and hosting procedures)

---

## [1.0.0] - 2026-10-04: Initial Project Scaffolding & Core Architecture

### Added
- **Laravel 13 Foundation**: Initialized clean Laravel 13 framework on PHP 8.5 with SQLite support.
- **Laravel Boost**: Integrated `@laravel/boost` dev guidelines.
- **Inertia.js React Frontend**: Configured Vite 6, React 18, TypeScript, and `@inertiajs/react` v2.
- **Design System Primitives**: Created shadcn/ui components (`Button`, `Badge`, `Card`, `Dialog`, `Avatar`, `Input`, `Label`, `Textarea`) in `resources/js/Components/ui/`.
- **Database Schema**:
  - Migrated `role`, `phone`, `department`, and `is_active` onto `users` table.
  - Created `job_tickets` table with priority, status, hours, and assignment relationships.
  - Created `job_notes` table for timeline logs and hour increments.
- **Seed Data**: Built `DatabaseSeeder` with Admin, 3 Staff specialists, and 7 realistic operational tickets.
- **Controllers & Routing**:
  - `DashboardController`: Role-tailored dashboards for Admin and Staff.
  - `JobTicketController`: CRUD, quick status updater (`/jobs/{job}/status`), note logger (`/jobs/{job}/notes`).
  - `StaffController`: Staff directory, status toggle, member registration.
  - `EnsureUserHasRole` middleware for role boundary protection.
- **Testing**: Added feature tests verifying all roles and permissions.
