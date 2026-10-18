# API & Routing Contracts (API.md)

## 1. Protocol Architecture & Conventions

The application leverages the **Inertia.js Protocol** on top of Laravel's HTTP routing engine. Requests made from the React frontend include the `X-Inertia: true` header.

- **Standard HTTP Methods**: `GET`, `POST`, `PATCH`, `DELETE`.
- **Multipart Form Data**: Used for lead creation and photo uploads (`multipart/form-data`).
- **CSRF Protection**: All state-modifying requests (`POST`, `PATCH`, `DELETE`) require the `X-XSRF-TOKEN` cookie/header handled automatically by Ziggy and Inertia.
- **Success Responses**: Form submissions return HTTP `302 Redirect` back to the referring page with flash session data (`flash.success`, `flash.error`).
- **Validation Errors**: Return HTTP `422 Unprocessable Content` with field-level error messages attached to `errors`.
- **Authorization Failures**: Return HTTP `403 Forbidden` if a user attempts unauthorized administrative actions.

---

## 2. Authentication Endpoints

### `POST /login`
Authenticates a user into an active session.
- **Access**: Guest
- **Payload**:
  ```json
  {
    "email": "admin@jobpulse.com",
    "password": "password",
    "remember": true
  }
  ```
- **Responses**:
  - `302 Redirect` to `/dashboard` on success.
  - `422 Unprocessable Content` with `errors.email` on invalid credentials.

### `POST /logout`
Terminates the authenticated user session.
- **Access**: Authenticated (`auth`)
- **Responses**:
  - `302 Redirect` to `/login`.

---

## 3. Lead & Job Ticket Endpoints

### `GET /jobs`
Lists leads and job work orders with search, status, priority, and assignment filters.
- **Access**: Authenticated (`auth`)
- **Query Parameters**:
  - `search` (string, optional): Search keyword against job number, title, client name, contact person, or location.
  - `status` (string, optional): `'lead' | 'pending' | 'in_progress' | 'completed' | 'on_hold' | 'cancelled'`.
  - `priority` (string, optional): `'low' | 'medium' | 'high' | 'urgent'`.
  - `assigned_to` (integer, optional): Filter by user ID.
  - `scope` (string, optional): `'mine' | 'all'`.

### `GET /leads`
Lists inbound unconfirmed leads awaiting qualification and dispatch in a compact list format.
- **Access**: Authenticated (`auth`)
- **Query Parameters**:
  - `search` (string, optional): Keyword search across client, contact, phone, service, or location.
  - `priority` (string, optional): `'urgent' | 'high' | 'medium' | 'low'`.
  - `assigned_to` (integer, optional): Filter by user ID.
  - `scope` (string, optional): `'mine' | 'all'`.
- **Responses**:
  - `200 OK` (Inertia component `Leads/Index`).

### `GET /leads/{job}`
Displays the full lead details section with back navigation and timeline updates in the side section.
- **Access**: Authenticated (`auth`)
- **Responses**:
  - `200 OK` (Inertia component `Leads/Show`).

### `PATCH /leads/{job}/convert`
Converts an unconfirmed lead into an active work order with confirmed title, hours, and due date.
- **Access**: Authenticated (`auth`)
- **Payload Parameters**:
  - `confirmed_title` (string, optional): Finalized work order title.
  - `status` (string, required): `'pending' | 'in_progress'`.
  - `assigned_to` (integer, optional): Assigned technician ID.
  - `estimated_hours` (numeric, optional): Estimated completion hours.
  - `due_date` (date, optional): Target completion date (`YYYY-MM-DD`).
  - `notes` (string, optional): Dispatch or confirmation notes.
### `PATCH /leads/{job}/assign`
Reassigns or updates the assigned staff member on an unconfirmed lead.
- **Access**: Authenticated (`auth`, with `leads.manage` or `jobs.edit` permission or admin)
- **Payload Parameters**:
  - `assigned_to` (integer, optional): Staff member user ID, or null/empty string to unassign.
- **Responses**:
  - `302 Redirect` back with success flash message and logs an audit note on the timeline.

### `PATCH /leads/{job}`
Updates lead information, scope, customer details, or assigned staff.
- **Access**: Authenticated (`auth`, with `leads.manage` or `jobs.edit` permission or admin)
- **Responses**:
  - `302 Redirect` back with success flash message.

### `POST /jobs`
Creates a new lead or work order. Accessible by **both Admin and Staff members**.
- **Access**: Authenticated (`auth`)
- **Content-Type**: `multipart/form-data`
- **Payload Parameters**:
  - `client_id` (integer, optional): ID of an existing client selected from the database directory.
  - `client_name` (string, required): Customer/company name.
  - `contact_person` (string, optional): Contact person on site.
  - `client_phone` (string, required): Contact phone number.
  - `client_email` (string, optional): Email address.
  - `location` (string, optional): Site address.
  - `service_type` (string, optional): Preset or custom written service name.
  - `title` (string, optional): Short descriptive title (auto-generated as `"{service_type} - {client_name}"` if omitted).
  - `description` (string, optional): Technical measurements and notes.
  - `priority` (string, required): `'low' | 'medium' | 'high' | 'urgent'`.
  - `status` (string, required): `'lead' | 'pending' | 'in_progress' | 'on_hold'`.
  - `assigned_to` (integer, optional): User ID or unassigned.
  - `team_id` (integer, optional): Team/crew ID or unassigned.
  - `assign_to_self` (boolean, optional): Staff self-assignment flag.
  - `photos[]` (array of image files, optional): Photos taken from mobile camera or uploaded from gallery.
- **Responses**:
  - `302 Redirect` with flash message: `"Lead JOB-XXXX created successfully!"`.

### `POST /jobs/{job}/photos`
Direct upload endpoint for taking photos directly from a smartphone on-site and attaching to the lead/job timeline.
- **Access**: Authenticated (`auth`)
- **Content-Type**: `multipart/form-data`
- **Payload**:
  - `photos[]` (array of image files, required): Captured photos.
  - `caption` (string, optional): Short description of photo.
- **Responses**:
  - `302 Redirect` with success flash message.

### `POST /jobs/{job}/notes`
Appends a field progress note, uploads on-site evidence photos, and/or increments logged work hours.
- **Access**: Authenticated (`auth`)
- **Content-Type**: `multipart/form-data`
- **Payload**:
  - `content` (string, optional): Note text. Auto-generated fallback provided if photos or hours are submitted without text (*"Uploaded on-site photos."*, *"Logged X work hours."*).
  - `type` (string, optional): `'note' | 'time_log'`. Defaults to `'note'` or `'time_log'` if hours are present.
  - `additional_hours` (numeric, optional): Billable/actual hours to add (`min:0, max:24`).
  - `photos[]` (array of image files, optional): Attached photos up to 25MB each (`jpeg, jpg, png, webp, heic, heif, pdf`).

### `POST /jobs/{job}/assign-measurement`
Assigns the on-site measurement task to an individual staff member, group of staff, or team crew.
- **Access**: Authenticated (`auth`, with `jobs.edit` or `workflow.change_stage` permission or admin)
- **Payload**:
  - `assignment_type` (string, required): `'staff' | 'group' | 'team'`
  - `staff_id` (integer, optional): Required if `assignment_type === 'staff'`. User ID of the assigned staff member.
  - `staff_ids` (array of integers, optional): Required if `assignment_type === 'group'`. Array of User IDs.
  - `team_id` (integer, optional): Required if `assignment_type === 'team'`. Team ID of the assigned crew.
  - `instructions` (string, optional): Specific site measurement instructions (up to 1000 characters).
- **Responses**:
  - `302 Redirect` back with flash success message.
  - Emits in-app `AppNotification` records (`type: 'measurement_assigned'`) to assignees and admin notifications.
  - Records a `JobNote` (type `'status_change'`) on the job timeline.

### `POST /jobs/{job}/assign-design`
Assigns the design task to an individual staff member, group of graphic designers, or design team crew.
- **Access**: Authenticated (`auth`, with `jobs.edit_schedule` or admin)
- **Payload**:
  - `design_assign_type` (string, required): `'staff' | 'group' | 'team'`
  - `design_staff_id` (integer, optional): Required if `design_assign_type === 'staff'`.
  - `design_staff_ids` (array of integers, optional): Required if `design_assign_type === 'group'`.
  - `design_team_id` (integer, optional): Required if `design_assign_type === 'team'`.
  - `design_instructions` (string, optional): Specific creative brief or artwork instructions (up to 1000 characters).
- **Responses**:
  - `302 Redirect` back with flash success message.
  - Emits in-app `AppNotification` records (`type: 'design_assigned'`) to target designer(s).
  - Automatically sets `design_claimed_by` and `design_claimed_at` if single staff is selected.

### `POST /jobs/{job}/claim-design`
Atomically claims an unclaimed design task that is assigned to a designer group pool or design team. Enforces database-level race condition protection.
- **Access**: Authenticated (`auth`, member of the assigned group/team or admin)
- **Responses**:
  - `302 Redirect` back with `flash.success` if successfully claimed.
  - `302 Redirect` back with `flash.error` if already claimed in real time by another designer (includes claimer's name).
  - Emits in-app `AppNotification` record (`type: 'design_claimed'`) to administrators.
  - Records a `JobNote` (type `'status_change'`) on the job timeline.

### `POST /jobs/{job}/assign-installation`
Assigns the installation & delivery task to an individual staff member, group of installers, or installation team crew.
- **Access**: Authenticated (`auth`, with `jobs.edit_schedule`, `workflow.change_stage` permission or admin)
- **Payload**:
  - `assignment_type` (string, required): `'staff' | 'group' | 'team'`
  - `staff_id` (integer, optional): Required if `assignment_type === 'staff'`.
  - `staff_ids` (array of integers, optional): Required if `assignment_type === 'group'`.
  - `team_id` (integer, optional): Required if `assignment_type === 'team'`.
  - `instructions` (string, optional): Specific installation instructions, site access notes, or gear requirements.
  - `scheduled_date` (date, optional): Target installation date (`YYYY-MM-DD`).
- **Responses**:
  - `302 Redirect` back with flash success message.
  - Emits in-app `AppNotification` records (`type: 'installation_assigned'`) to target installers.
  - Automatically sets `installation_claimed_by` and `installation_claimed_at` if single staff is selected.

### `POST /jobs/{job}/claim-installation`
Atomically claims an unclaimed installation task assigned to an installer group pool or installation team. Enforces database-level race condition protection.
- **Access**: Authenticated (`auth`, member of the assigned group/team or admin)
- **Responses**:
  - `302 Redirect` back with `flash.success` if successfully claimed.
  - `302 Redirect` back with `flash.error` if already claimed in real time by another crew member.
  - Emits in-app `AppNotification` record (`type: 'installation_claimed'`) to administrators.
  - Records a `JobNote` (type `'status_change'`) on the job timeline.

### `POST /jobs/{job}/complete-on-site`
Submits on-site measurement images and notes, logs labor time, verifies confirmation, optionally dispatches client notification email, and advances the job directly to the "Measurement Completed" workflow stage.
- **Access**: Authenticated (`auth`, with `workflow.change_stage` or `notes.create` permission or admin)
- **Content-Type**: `multipart/form-data`
- **Payload**:
  - `note` (string, optional): On-site survey findings and dimension specifications (up to 3000 characters).
  - `photos[]` (array of image files, compulsory if no existing site photos on job): Photos taken from camera or uploaded from gallery up to 25MB each (`jpeg, jpg, png, webp, heic, heif, pdf`). Must have at least 1 photo either staged or already confirmed on job.
  - `measurement_hours` (numeric, required): Decimal labor hours spent on site (`min:0.01, max:999.99`). Compulsory.
  - `measurement_staff_id` (integer, optional): User ID of the technician who measured on site (defaults to assigned technician).
  - `measurement_date` (date, optional): Date of the site visit.
  - `confirmed` (boolean, optional): Authentication confirmation flag (`1` or `true`).
  - `confirmed_by_name` (string, optional): Name of the user confirming completion.
  - `send_email` (boolean, optional): Whether to dispatch a completion notification email to the client.
  - `recipient_email` (string, required if `send_email` is true): Customer email address.
  - `recipient_name` (string, optional): Customer contact name.
  - `email_subject` (string, required if `send_email` is true): Email subject line.
  - `email_body` (string, required if `send_email` is true): Message content.
- **Responses**:
  - `302 Redirect` back with flash success message.
  - Automatically advances job stage to `Measurement Completed`.
  - Dispatches optional client email via `JobStageUpdatedMail` and creates `JobStageEmail` record.
  - Dispatches `photo_uploaded` and `stage_changed` notifications.
  - Creates a `status_change` timeline note linked to all uploaded photo attachments.

### `POST /jobs/{job}/redo-on-site`
Reopens an on-site survey for a job that has already completed measurement or advanced to subsequent stages. Transitions the job back to the `On Site` workflow stage.
- **Access**: Admin only (`auth`, `role: admin`)
- **Responses**:
  - `302 Redirect` back with flash success message.
  - Returns current workflow stage to `On Site`.
  - Logs a `status_change` note on the timeline detailing the admin who reopened the survey.
  - Dispatches `stage_changed` notification.

### `PATCH /jobs/{job}/status`
Lightweight endpoint for instant 1-click status transitions (`lead` → `pending` → `in_progress` → `completed`).
- **Access**: Authenticated (`auth`)
- **Payload**:
  ```json
  {
    "status": "completed"
  }
  ```

### `PATCH /jobs/{job}/stage`
Updates the job or lead's current flexible workflow stage, verified with user identity confirmation tick, optional client notification email with sent mail logging, and creating an immutable audit trail entry in `job_notes`.
- **Access**: Authenticated (`auth`) with `workflow.change_stage` permission, or the claimed graphic designer (`job.design_claimed_by === auth.user.id`).
- **Payload**:
  - `stage_id` (integer, required): ID of target workflow stage.
  - `confirmed` (boolean, required): User confirmation tick (`true`/`1`).
  - `confirmed_by_name` (string, required): Full name of the authenticated user performing the change.
  - `notes` (string, optional): Transition reason or context.
  - `send_email` (boolean, optional): Whether to dispatch a status notification to the client.
  - `recipient_email` (string, required if `send_email` is true): Client email address.
  - `recipient_name` (string, optional): Client recipient name.
  - `email_subject` (string, required if `send_email` is true): Customized email subject line.
  - `email_body` (string, required if `send_email` is true): Customized email message content.
  - `design_title` (string, optional): Title for design artwork when moving to `design-completed` or `design-sent-for-approval`.
  - `design_files` (array of files, optional): Production artwork files (`.pdf,.jpg,.jpeg,.png`, max 35MB).
  - `measurement_hours` (numeric, optional): Decimal work hours spent on site (e.g. `1.50`, `2.75`) when advancing to `measurement-completed`.
  - `measurement_staff_id` (integer, optional): ID of staff member / field technician who took measurements.
  - `measurement_date` (date, optional): Date when site survey was performed.
  - `measurement_notes` (string, optional): Site findings, dimensions summary, and access requirements.
- **Actions**:
  - Updates `job_tickets.current_stage_id`.
  - Invokes `JobTicket::transitionToStage()`, timestamping exit on the prior stage history record, computing elapsed seconds and hours (`duration_hours`), and inserting a new active entry in `job_stage_histories`.
  - If advancing to `design-completed` or `design-sent-for-approval` with `design_files`: creates `JobDesignProof`, stores files with PDF/image detection in `JobDesignProofFile` and `JobAttachment`, and dispatches `notifyDesignCompleted` notification to administrators.
  - If `measurement_hours` provided: creates record in `job_measurement_logs`, increments `job_tickets.actual_hours`, and logs dedicated `time_log` entry in `job_notes`.
  - Logs `status_change` audit trail in `job_notes`.
  - Dispatches email notification to client if requested and logs in `job_stage_emails`.
- **Responses**:
  - `302 Redirect` with success flash message.

### `POST /jobs/{job}/materials`
Logs a raw material, substrate, hardware, or electrical component allocated or used for the work order.
- **Access**: Authenticated (`auth`)
- **Payload**:
  - `name` (string, required): Material name/description (e.g. "3mm Opal Acrylic Sheet").
  - `category` (string, optional): Material classification (e.g. "Acrylic & Substrates", "LED & Electrical").
  - `quantity` (numeric, required): Quantity consumed/needed (`min:0.01`).
  - `unit` (string, required): Unit of measure (e.g. "pcs", "sheet", "meters", "sqm").
  - `unit_cost` (numeric, optional): Unit purchase cost in AUD ($).
  - `supplier` (string, optional): Brand or supplier name.
  - `status` (string, required): `'allocated' | 'in_stock' | 'ordered' | 'used'`.
  - `notes` (string, optional): Cutting dimensions, specifications, or location notes.
- **Responses**:
  - `302 Redirect` with success flash message.

### `PATCH /jobs/{job}/materials/{material}`
Updates an existing material's specifications, quantity, cost, or usage status.
- **Access**: Authenticated (`auth`)
- **Payload**: Same fields as `POST /jobs/{job}/materials`.
- **Responses**:
  - `302 Redirect` with success flash message.

### `DELETE /jobs/{job}/materials/{material}`
Removes a logged material item from the work order.
- **Access**: Authenticated (`auth`)
- **Responses**:
  - `302 Redirect` with success flash message.

---

## 4. Central Photo Gallery Endpoints

### `GET /gallery`
Browses, searches, and filters on-site photos and work order snapshots across all jobs.
- **Access**: Authenticated (`auth` - Admin and Staff)
- **Query Parameters**:
  - `search` (string, optional): Full-text search across photo identifier (`1050.1`), job number (`JOB-1050`), client name, job title, site location, caption, filename, or uploader name.
  - `job_id` (integer, optional): Filters gallery to a specific job work order.
  - `user_id` (integer, optional): Filters photos by uploading staff member.
  - `date_range` (string, optional): `'all' | 'today' | 'week' | 'month' | 'year'`.
  - `sort` (string, optional): `'newest' | 'oldest' | 'photo_number_asc' | 'photo_number_desc' | 'job_number_asc' | 'job_number_desc'`.
- **Responses**:
  - `200 OK` (Inertia view `Gallery/Index` with paginated photo records, stats, connected jobs list, and uploaders list).

---

## 5. Quote Management Endpoints

### `POST /jobs/{job}/quotes`
Generates an itemized quotation for the job order.
- **Access**: Authenticated with `quotes.manage` permission (or `admin` role)
- **Payload**:
  - `title` (string, optional)
  - `valid_until` (date, optional)
  - `tax_rate` (numeric, default 10%)
  - `discount_amount` (numeric, default 0)
  - `notes` (string, optional)
  - `items` (array, required): Line items with `description`, `quantity`, `unit`, `unit_price`.
- **Responses**:
  - `302 Redirect` with success flash and action logged in `job_notes`.
  - `403 Forbidden` if unauthorized.

### `PATCH /jobs/{job}/quotes/{quote}`
Updates quote details, re-computes subtotal, tax and grand total, and updates line items.
- **Access**: Authenticated with `quotes.manage` permission (or `admin` role)
- **Payload**: Same as `POST /jobs/{job}/quotes` + `status` (`'draft' | 'sent' | 'approved' | 'changes_requested' | 'rejected'`).
- **Responses**:
  - `302 Redirect` on success.
  - `403 Forbidden` if unauthorized.

### `POST /jobs/{job}/quotes/{quote}/send-email`
Sends quotation email to customer with custom subject and editable body, records transmission log in `job_quote_emails`, updates status to `sent`, and logs action in `job_notes`.
- **Access**: Authenticated with `quotes.manage` permission (or `admin` role)
- **Payload**:
  - `recipient_email` (string, required): Customer email address.
  - `recipient_name` (string, optional): Customer contact name.
  - `subject` (string, required): Email subject line.
  - `message_body` (string, required): Customized email content.
- **Responses**:
  - `302 Redirect` on success.
  - `403 Forbidden` if unauthorized.

### `PATCH /jobs/{job}/quotes/{quote}/admin-approve`
Manually marks quote as approved by administrator or authorized quote manager (verbal/in-person confirmation).
- **Access**: Authenticated with `quotes.approve` permission (or `admin` role)
- **Payload**:
  - `approved_by_name` (string, optional)
  - `notes` (string, optional)
- **Responses**:
  - `302 Redirect` on success.
  - `403 Forbidden` if unauthorized.

### `DELETE /jobs/{job}/quotes/{quote}`
Soft-deletes quotation and logs action in `job_notes`.
- **Access**: Admin only (`role:admin`) or staff with `quotes.manage` permission

---

## 5. Public Customer Quote Portal Endpoints

### `GET /quotes/view/{token}`
Public customer page to review quotation itemized deliverables, totals, and terms.
- **Access**: Public (unauthenticated)

### `POST /quotes/view/{token}/approve`
Customer online approval of quotation.
- **Access**: Public
- **Payload**:
  - `name` (string, required): Authorized representative name.
  - `email` (string, optional): Contact email.
  - `notes` (string, optional): PO number or order notes.
  - `accept_terms` (boolean, required): Acceptance checkbox.
- **Actions**:
  - Updates quote status to `approved`.
  - Advances job workflow stage to `Quote Approved`.
  - Dispatches email notification to system admin.
  - Logs approval in `job_notes` activity history.

### `POST /quotes/view/{token}/changes`
Customer submits questions or requests revisions.
- **Access**: Public
- **Payload**:
  - `name` (string, required)
  - `email` (string, optional)
  - `feedback` (string, required)
- **Actions**:
  - Updates quote status to `changes_requested`.
  - Dispatches email notification to system admin.
  - Logs feedback in `job_notes` activity history.

---

## 6. Public Customer Design Proof Portal Endpoints

### `GET /design-proofs/view/{token}`
Public customer page to view high-resolution design artwork mockups, download specification attachments, inspect full-screen previews, and provide design sign-off.
- **Access**: Public (unauthenticated, rate-limited at 60 req/min via `throttle:60,1`)

### `POST /design-proofs/view/{token}/approve`
Customer online approval of artwork/design proof.
- **Access**: Public (rate-limited at 15 req/min via `throttle:15,1`)
- **Payload**:
  - `name` (string, required): Authorized representative name.
  - `email` (string, optional): Contact email.
  - `notes` (string, optional): Sign-off comments or color approvals.
  - `accept_terms` (boolean, required): Confirmation checkbox.
- **Actions**:
  - Updates design proof status to `approved`.
  - Advances job workflow stage to `Design Approved`.
  - Dispatches `DesignProofStatusAdminMail` to team.
  - Logs `JobNote` status change.

### `POST /design-proofs/view/{token}/changes`
Customer requests artwork adjustments or revisions.
- **Access**: Public
- **Payload**:
  - `name` (string, required)
  - `email` (string, optional)
  - `feedback` (string, required): Detailed revision feedback.
- **Actions**:
  - Updates design proof status to `changes_requested`.
  - Advances job workflow stage to `Design Revision Required`.
  - Dispatches `DesignProofStatusAdminMail` to team.
  - Logs revision feedback in `job_notes`.

### `GET /design-proofs/view/{token}/download/{fileId}`
Secure direct download of high-resolution design proof files and specifications.
- **Access**: Public (authenticated by valid proof token)

### `PATCH /jobs/{job}/design-proofs/{proof}/admin-approve`
Admin or authorized staff manually marks design proof as approved (e.g. phone verbal sign-off).
- **Access**: Authenticated with `workflow.change_stage` permission (or `admin` role)
- **Payload**:
  - `approved_by_name` (string, optional)
  - `notes` (string, optional)

---

### `DELETE /jobs/{job}`
Archives a job order (soft delete). Zero data loss: all attachments, materials, timeline notes, and history remain intact.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` to `/jobs` with success flash message.

### `PATCH /jobs/{job}/restore`
Restores / unarchives a previously archived job ticket, immediately making it active with all history and attachments visible.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` back with success flash message.

### `DELETE /leads/{job}`
Archives a lead (soft delete). All contact details, initial photos, and notes are preserved.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` to `/leads` with success flash message.

### `PATCH /leads/{job}/restore`
Restores / unarchives a previously archived lead ticket back to the active leads pipeline.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` back with success flash message.

---

## 4. Workflow Stages Administration Endpoints (Admin Only)

### `GET /admin/workflow-stages`
Returns the listing of all configured workflow stages with active job counts, ordering indices, and colors.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `200 OK` (Inertia component `Admin/WorkflowStages/Index`).

### `POST /admin/workflow-stages`
Creates a new custom workflow stage.
- **Access**: Admin only (`role:admin`)
- **Payload**:
  - `name` (string, required): Stage title.
  - `color` (string, optional): Hex color token (e.g. `'#EA580C'`).
  - `description` (string, optional): Operational notes.
  - `is_active` (boolean, optional): Active flag (default `true`).

### `PATCH /admin/workflow-stages/reorder`
Reorders stages by updating sequential `sort_order` indices.
- **Access**: Admin only (`role:admin`)
- **Payload**:
  ```json
  {
    "stage_ids": [1, 2, 3, 5, 4, 6]
  }
  ```

### `PATCH /admin/workflow-stages/{stage}`
Updates stage title, color, description, or active status.
- **Access**: Admin only (`role:admin`)

### `DELETE /admin/workflow-stages/{stage}`
Removes a workflow stage. Safeguarded against deleting default initial stages or stages with active jobs.
- **Access**: Admin only (`role:admin`)

---

## 5. Notification Center & Real-Time Sync Endpoints

### `GET /notifications`
Displays paginated notifications for the authenticated user with activity type, search, and read status filters.
- **Access**: Authenticated (`auth`)
- **Query Parameters**:
  - `filter` (string, optional): `'all' | 'unread' | 'read'`
  - `type` (string, optional): Specific event type (e.g. `'note_added'`, `'photo_uploaded'`, `'stage_changed'`, `'quote_approved'`)
  - `search` (string, optional): Keyword search matching notification title or message
- **Responses**:
  - `200 OK` (Inertia component `Notifications/Index`)

### `GET /api/notifications/unread`
Real-time polling API invoked by the background poller every 4–5 seconds. Returns unread count and latest unread notifications.
- **Access**: Authenticated (`auth`)
- **Responses**:
  - `200 OK` (JSON):
    ```json
    {
      "unread_count": 3,
      "notifications": [ ... ],
      "latest_id": 42,
      "server_time": "2026-10-05T05:35:00+00:00"
    }
    ```

### `PATCH /notifications/{notification}/read`
Marks a specific notification as read (`read_at` timestamp).
- **Access**: Authenticated (`auth`, must own notification)
- **Responses**:
  - `302 Redirect` back

### `POST /notifications/mark-all-read`
Marks all unread notifications belonging to the authenticated user as read.
- **Access**: Authenticated (`auth`)
- **Responses**:
  - `302 Redirect` back

### `DELETE /notifications/{notification}`
Deletes a notification item permanently.
- **Access**: Authenticated (`auth`, must own notification)
- **Responses**:
  - `302 Redirect` back

---

## 6. Staff & Permission Management Endpoints (Admin Only)

### `GET /staff`
Lists team members in an interactive list directory with pagination, role filter, active vs archived vault filter, search, job statistics, and department/duty counts.
- **Access**: Admin only (`role:admin`)
- **Query Parameters**:
  - `role` (string, optional): `'all' | 'admin' | 'staff'`
  - `search` (string, optional): Keyword matching name, email, or department
  - `archived` (boolean, optional): Set to `true` to view the archived vault directory
- **Props Delivered to Inertia**:
  - `staffMembers`: Paginated list of users with active and completed job counts
  - `filters`: Active filters object (`role`, `search`, `archived`)
  - `counts`: Counter object (`total`, `admins`, `staff`, `active`, `archived`)
  - `availablePermissions`: 11 system duty objects grouped by domain
  - `defaultPermissions`: Default duty keys array for staff specialists
  - `departmentPresets`: Preconfigured department suggestions loaded from system settings

### `POST /staff`
Registers a new user account with role, department, duties checklist, and hashed password.
- **Access**: Admin only (`role:admin`)
- **Payload**:
  - `name` (string, required)
  - `email` (string, required, unique:users)
  - `password` (string, required, min:8 characters)
  - `role` (string, required): `'admin' | 'staff'`
  - `department` (string, optional)
  - `phone` (string, required): Contact phone number (compulsory)
  - `permissions` (array of strings, optional): Allocated duty permission keys
- **Responses**:
  - `302 Redirect` to `/staff` with success flash message.

### `GET /staff/{user}`
Displays a specific staff member's detail and live management page (supports archived users via `withTrashed`).
- **Access**: Admin only (`role:admin`)
- **Props Delivered to Inertia**:
  - `staffMember`: Staff member record with job counts (`total_jobs`, `active_jobs`, `completed_jobs`, `is_archived`)
  - `assignedJobs`: Up to 20 recently assigned work orders with workflow stages
  - `availablePermissions`: System permission definitions grouped by functional domain
  - `defaultPermissions`: Standard default staff duties
  - `departmentPresets`: Configured company departments

### `PATCH /staff/{user}`
Updates team member profile, role, department, and duty permissions (supports archived users via `withTrashed`).
- **Access**: Admin only (`role:admin`)
- **Payload**:
  - `name` (string, required)
  - `email` (string, required, unique:users)
  - `phone` (string, required): Contact phone number (compulsory)
  - `role` (string, required): `'admin' | 'staff'`
  - `department` (string, optional)
  - `permissions` (array of strings, optional)
- **Responses**:
  - `302 Redirect` to `/staff` with success flash message.

### `PATCH /staff/{user}/toggle`
Toggles active / inactive status of a staff member (prevented on self).
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` back.

### `DELETE /staff/{user}`
Safely archives a team member account using soft delete (`SoftDeletes`) ensuring **Zero Data Loss** (prevented on current authenticated admin).
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` to `/staff` with flash success: `"Team member '{name}' has been archived. All history and job records are safely preserved."`

### `PATCH /staff/{user}/restore`
Unarchives and restores a previously archived staff member, restoring full active status, duties, credentials, and job history.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` back with flash success: `"Team member '{name}' was unarchived and fully restored with all details and history."`

---

## 7. Admin Settings & Department Configuration Endpoints (Admin Only)

### `GET /admin/settings`
Delivers system configuration parameters: workflow stages, company profile, role statistics, and managed departments.
- **Access**: Admin only (`role:admin`)
- **Props Delivered to Inertia**:
  - `stages`: Configured workflow stages with associated job counts
  - `company`: Company operations branding and contact info
  - `departments`: Managed company departments list
  - `departmentCounts`: Breakdown of staff count assigned to each department
  - `roleStats`: Counter object containing `admin_count`, `staff_count`, and `active_count`

### `PATCH /admin/settings/departments`
Updates the company departments list.
- **Access**: Admin only (`role:admin`)
- **Payload**:
  - `departments` (array of strings, required, min:1)
- **Responses**:
  - `302 Redirect` back with success flash message.

---

## 8. Teams & Crews Endpoints (Admin Only)

### `GET /teams`
Lists all teams with filters for classification (`job_specific` vs `task_specific`), search query, and archived status.
- **Access**: Admin only (`role:admin`)
- **Query Parameters**:
  - `type` (string, optional): `'task_specific' | 'job_specific' | 'all'`
  - `search` (string, optional): Search keyword against team name, specialty, description, lead, or member
  - `archived` (boolean, optional): Set to `true` to view soft-deleted teams
- **Responses**:
  - Renders `Teams/Index` with `teams`, `counts`, `teamTypes`, `defaultSpecialties`, `availableStaff`, and `recentJobs`.

### `POST /teams`
Creates a new specialized team or job squad.
- **Access**: Admin only (`role:admin`)
- **Payload**:
  - `name` (string, required, max:255)
  - `type` (string, required): `'task_specific' | 'job_specific'`
  - `specialty` (string, optional, max:255)
  - `description` (string, optional, max:1000)
  - `leader_id` (integer, optional, exists:users,id)
  - `job_ticket_id` (integer, optional, exists:job_tickets,id)
  - `color` (string, optional, max:30)
  - `member_ids` (array of integers, optional)
- **Responses**:
  - `302 Redirect` back with success flash message.

### `GET /teams/{team}`
Displays detailed team information, designated foreperson, full roster, and assigned work orders.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - Renders `Teams/Show` with `team`, `assignedJobs`, `availableStaff`, and recent jobs.

### `PATCH /teams/{team}`
Updates team attributes, leader, and personnel roster.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` back with success flash message.

### `DELETE /teams/{team}`
Safely archives a team using soft deletes without deleting any past job history.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` to `/teams` with success flash message.

### `PATCH /teams/{team}/restore`
Restores a previously archived team.
- **Access**: Admin only (`role:admin`)
- **Responses**:
  - `302 Redirect` back with success flash message.

### `PATCH /jobs/{job}/assign-team`
Directly tags or removes an assigned team/crew on a work order ticket.
- **Access**: Admin only (`role:admin`)
- **Payload**:
  - `team_id` (integer, nullable, exists:teams,id)
- **Responses**:
  - `302 Redirect` back with success flash message.

---

## 14. Client Directory & Autocomplete Endpoints

### `GET /api/clients/search`
Searches active client records for autocompletion and dropdown selection during lead and job ticket creation.
- **Access**: Authenticated (`auth` - both Admin and Staff)
- **Query Parameters**:
  - `q` (string, optional): Search keyword matched against `name`, `company_name`, `contact_person`, `phone`, and `email`. If omitted, returns the first 20 active clients.
- **Responses**:
  - `200 OK`:
    ```json
    {
      "clients": [
        {
          "id": 12,
          "name": "Summit Bistro",
          "company_name": "Summit Bistro & Bar Pty Ltd",
          "contact_person": "Jason Reynolds",
          "email": "jason@summitbistro.com",
          "phone": "+1 555-014-9921",
          "address": "420 North Michigan Ave"
        }
      ]
    }
    ```





---

## 15. Real-Time Group & Team Chat Endpoints

### `GET /api/chat/channels`
Retrieves all accessible chat channels for the authenticated user (General Announcements, Team squad channels, and Job-specific chat rooms) along with unread counters and latest message preview.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK`

### `GET /api/chat/channels/{channel}/messages`
Fetches conversation history for the specified channel and immediately marks messages as read for the current user.
- **Access**: Authenticated (`auth` - channel member or admin)
- **Responses**: `200 OK`

### `POST /api/chat/channels/{channel}/messages`
Posts a new text message and/or file attachment to the channel. Automatically dispatches lock-screen push notifications to other members, giving high-priority notification to tagged colleagues.
- **Access**: Authenticated (`auth` - channel member or admin)
- **Content-Type**: `multipart/form-data`
- **Payload Parameters**:
  - `message` (string, optional, max:5000): Message text (supports `@Name` mention tagging).
  - `attachment` (file, optional, max:25MB): Supported formats include images (`jpeg, png, jpg, webp, gif, svg`) and files/documents (`pdf, doc, docx, xls, xlsx, csv, txt, zip, rar, 7z, ai, eps, psd`).
  - `mentions` (array of user IDs, optional): User IDs tagged via `@` mention.
- **Responses**: `200 OK` with created message object including `seen_by` array and `mentions`.

### `PATCH /api/chat/channels/{channel}`
Renames the chat tab / channel title for all members. Automatically records an audit announcement in the conversation.
- **Access**: Authenticated (`auth` - channel member or admin)
- **Payload Parameters**:
  - `name` (string, required, min:1, max:100): New channel/tab title.
  - `description` (string, optional, max:255): Channel purpose description.
- **Responses**: `200 OK`

### `POST /api/chat/channels/{channel}/archive`
Archives or restores a chat channel for the authenticated user. Note: The company-wide General Announcements channel (`type === 'general'`) cannot be archived. Archived channels automatically reactivate when a new unread message arrives.
- **Access**: Authenticated (`auth`)
- **Payload Parameters**:
  - `archive` (boolean, optional): Set `true` to archive, `false` to unarchive. If omitted, toggles current state.
- **Responses**:
  - `200 OK` with `{ "success": true, "channel_id": 12, "is_archived": true, "message": "Channel archived." }`
  - `422 Unprocessable Content` if attempting to archive the main general announcements channel.

### `POST /api/chat/channels/{channel}/read`
Explicitly marks all messages in the channel as read.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK`

### `POST /api/chat/jobs/{job}/room`
Creates or retrieves a dedicated, on-the-fly collaboration room for a specific job ticket.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK`

### `GET /api/chat/channels/{channel}/members`
Lists all members in the channel along with all active staff eligible to be added.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK`

### `POST /api/chat/channels/{channel}/members`
Adds a staff member to the channel.
- **Access**: Admin or channel creator
- **Payload**:
  - `user_id` (integer, required, exists:users,id)
- **Responses**: `200 OK`

### `POST /api/chat/direct/{user}`
Gets or creates a private 1-to-1 direct conversation channel between the authenticated user and another colleague.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK` with `channel` object, direct user presence, and unread counts.

### `GET /api/chat/channels/{channel}/sync`
Low-latency real-time heartbeat and synchronization endpoint. Delivers incoming messages, ephemeral typing events, online member statuses, WhatsApp delivery states (`sent`, `delivered`, `read`), and live `updated_seen_by` readers map with user profile images.
- **Access**: Authenticated (`auth` - channel member or admin)
- **Query Parameters**:
  - `after_id` (integer, optional): Only fetch messages newer than this message ID.
- **Responses**: `200 OK`
  ```json
  {
    "messages": [],
    "typing": [{ "id": 2, "name": "John Doe", "avatar": "/storage/avatars/john.jpg", "time": 1728876000 }],
    "online_members": { "2": { "id": 2, "name": "John Doe", "is_online": true } },
    "message_statuses": { "104": "read", "105": "delivered" },
    "updated_seen_by": { "104": [{ "id": 2, "name": "John Doe", "avatar": "/storage/avatars/john.jpg", "role": "technician", "seen_at": "2026-10-14T03:00:00Z" }] },
    "server_time": "2026-10-14T03:00:00Z"
  }
  ```

### `POST /api/profile/avatar`
Uploads or replaces the authenticated user's profile picture.
- **Access**: Authenticated (`auth`)
- **Content-Type**: `multipart/form-data`
- **Payload Parameters**:
  - `avatar` (file, required, image|mimes:jpeg,png,jpg,webp,gif|max:5120)
- **Responses**: `200 OK` with `{ "success": true, "avatar": "/storage/avatars/..." }`

### `DELETE /api/profile/avatar`
Removes the authenticated user's profile picture and restores brand initials fallback.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK` with `{ "success": true }`

### `POST /api/chat/channels/{channel}/typing`
Broadcasts an ephemeral typing presence ping (cached for 5 seconds) so channel members see live animated typing dots.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK` (`{"success": true}`)

### `POST /api/chat/upload`
Presigned-style direct upload endpoint for large photos, job site proofs, audio notes, and documents to prevent backend JSON bottlenecks.
- **Access**: Authenticated (`auth`)
- **Content-Type**: `multipart/form-data`
- **Payload**:
  - `file` (file, required, max:50MB): Supported formats: `jpeg, png, jpg, webp, gif, svg, pdf, doc, docx, xls, xlsx, csv, txt, zip, rar, 7z, ai, eps, psd, webm, weba, mp3, wav, ogg, m4a`.
- **Responses**: `200 OK` with `url`, `name`, `type`, `size`, and `mime`.

### `PATCH /api/chat/channels/{channel}/customer-access`
Toggles whether a Job-bound chat room's messages and attachments are accessible to the customer in their Public Tracking Portal.
- **Access**: Admin or staff with `jobs.manage` permission
- **Responses**: `200 OK` with updated `is_customer_accessible` boolean.

### `POST /api/chat/channels/{channel}/call/start`
Initiates a voice or video call in a channel, or joins an existing active call room. Emits an in-channel event message and dispatches notifications to participants.
- **Access**: Authenticated (`auth` - channel member or admin)
- **Payload**:
  ```json
  {
    "call_type": "audio" // or "video"
  }
  ```
- **Responses**: `200 OK`
  ```json
  {
    "success": true,
    "room": "HSCreations_Job_JOB-01001_a9fbc123",
    "call_type": "video",
    "started_at": "2026-10-14T03:30:00Z",
    "user": { "id": 1, "name": "Darcy", "avatar": "..." }
  }
  ```

### `POST /api/chat/channels/{channel}/call/end`
Terminates the active call in a channel, clears active call room metadata, calculates total conference duration, and posts an automated *"📞 Call ended • Duration: Xm Ys"* message.
- **Access**: Authenticated (`auth` - channel member or admin)
- **Responses**: `200 OK` (`{"success": true}`)

### `GET /api/chat/channels/{channel}/call/status`
Fetches current active call room metadata for a channel.
- **Access**: Authenticated (`auth`)
- **Responses**: `200 OK` with `active_call` object or `null`.

### `DELETE /api/chat/channels/{channel}/members/{targetUser}`
Removes a staff member from the channel or allows a member to leave.
- **Access**: Admin, channel creator, or target user leaving
- **Responses**: `200 OK`

---

## 13. Geospatial Travel Time & Route Estimation Endpoints

### `POST /api/travel-time/estimate`
Calculates real-world driving and walking routes, distances, and travel durations from the office headquarters to a destination site address.
- **Access**: Authenticated (`auth` - Admin and Staff)
- **Payload Parameters**:
  - `destination` (string, required, max:255): Street address, suburb, landmark, or GPS coordinates (`lat, lon`).
  - `origin` (string, optional, max:255): Custom starting address (defaults to configured Office Headquarter Address).
- **Responses**:
  - `200 OK`:
    ```json
    {
      "success": true,
      "office_address": "74A Belmore Rd, Riverwood NSW 2210, Australia",
      "origin": {
        "address": "74A Belmore Rd, Riverwood NSW 2210, Australia",
        "lat": -33.9521109,
        "lon": 151.0522176,
        "display_name": "74A Belmore Rd, Riverwood NSW 2210, Australia"
      },
      "destination": {
        "address": "Hurstville NSW 2220",
        "lat": -33.9649001,
        "lon": 151.0994119,
        "display_name": "2220, Hurstville, St George, Sydney, New South Wales, Australia"
      },
      "driving": {
        "duration_seconds": 473,
        "duration_text": "8 mins",
        "distance_meters": 5531,
        "distance_km": 5.53,
        "distance_text": "5.5 km",
        "summary": "Via Road Network",
        "is_estimated": false,
        "google_maps_url": "https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=driving"
      },
      "walking": {
        "duration_seconds": 4128,
        "duration_text": "1 hr 9 mins",
        "distance_meters": 5161,
        "distance_km": 5.16,
        "distance_text": "5.2 km",
        "summary": "Via Pedestrian Pathways",
        "is_estimated": false,
        "google_maps_url": "https://www.google.com/maps/dir/?api=1&origin=...&destination=...&travelmode=walking"
      },
      "crow_flies_distance_km": 4.58,
      "calculated_at": "2026-10-08T15:09:21+00:00"
    }
    ```
  - `422 Unprocessable Content`:
    ```json
    {
      "success": false,
      "message": "Could not locate customer site address: '...'. Please verify or enter a specific street, suburb, or postal code.",
      "office_address": "74A Belmore Rd, Riverwood NSW 2210, Australia"
    }
    ```

### `GET /api/travel-time/office-address`
Retrieves the active company office headquarter address.
- **Access**: Authenticated (`auth`)
- **Responses**:
  - `200 OK`:
    ```json
    {
      "office_address": "74A Belmore Rd, Riverwood NSW 2210, Australia"
    }
    ```
