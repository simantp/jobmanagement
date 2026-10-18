# System Architecture & Hosting Constraints (ARCHITECTURE.md)

## 1. High-Level Architecture Overview

**HS Creations Job Management** is architected as a modern, reactive web application combining the developer velocity and security of a **Laravel 13** backend with the fluid interactivity of a **React 18** Single-Page Application (SPA) powered by **Inertia.js v2**.

```mermaid
graph TD
    Client["Mobile / Desktop Browser (React 18 + shadcn/ui + Framer Motion)"]
    Camera["Mobile Camera / HTML5 File API"]
    Vite["Vite 6 Dev Server / Compiled Assets (HMR)"]
    Inertia["Inertia.js Protocol Bridge"]
    Router["Laravel 13 Routing Engine"]
    AuthMiddleware["Role Middleware (EnsureUserHasRole)"]
    Controllers["Application Controllers (Dashboard, JobTicket, Lead, JobMaterial, Staff)"]
    Eloquent["Eloquent ORM (User, JobTicket, JobNote, JobAttachment, JobMaterial, WorkflowStage)"]
    StorageDisk[("Public Storage Disk (job_photos)")]
    DB[("Database (SQLite / MySQL)")]

    Camera -->|Direct Snap / Gallery| Client
    Client <--> Vite
    Client <-->|Multipart Form Data / Inertia Visits| Inertia
    Inertia <--> Router
    Router --> AuthMiddleware
    AuthMiddleware --> Controllers
    Controllers --> StorageDisk
    Controllers --> Eloquent
    Eloquent <--> DB
```

---

## 2. Technology Stack

### Backend
- **Framework**: Laravel 13.x
- **Runtime**: PHP 8.5+
- **Protocol**: Inertia.js 2.x protocol (server-side routing with client-side SPA rendering)
- **Media & File Handling**: Laravel Storage disk linked to `public/storage` via `php artisan storage:link`
- **Database Layer**: Eloquent ORM supporting SQLite (default local) and MySQL / PostgreSQL (production)
- **Authentication**: Laravel Session-based State with Argon2id / Bcrypt password hashing
- **Authorization**: Custom role middleware `EnsureUserHasRole` (`role:admin`, `role:staff`)

### Frontend
- **Library**: React 18.3+ with TypeScript 5.7+
- **Bundler & Dev Server**: Vite 6.4+
- **Mobile Hardware Integration**: Direct mobile camera capture via `<input type="file" accept="image/*" capture="environment" />`
- **Styling & Design System**: Tailwind CSS v3.4+ configured with custom HSL design tokens matching the **HS Creations** brand palette (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`), modern SaaS shell with edge-to-edge top bar, light elevated sidebar with top user profile card, modular separated section cards, and strict zero-gradient enforcement.
- **UI Components**: shadcn/ui component primitives built on Radix UI (`@radix-ui/react-*`)
- **Animation Suite**: Framer Motion 12.x (spring animations, card hovers, layout transitions) + Canvas Confetti for task celebrations
- **Iconography**: Lucide React 0.475+

---

## 3. Role-Based Access Control, Strong Authentication & Duty Permissions

The application enforces a dual-role access control model hardened with strong authentication and a simplified, tick-mark duty allocation system:

| Role | Permissions & Access Scope |
|---|---|
| **Admin** | • Full operations command center access<br>• Create, dispatch, edit, and delete any lead or job ticket<br>• **Workflow Stages Configuration**: Add, edit, remove, reorder, or customize lifecycle stages<br>• **Staff & Duty Management**: Allocate roles (`admin` / `staff`), assign department presets or custom departments, and configure duty checklist permissions<br>• Review site photos, timeline updates, materials, and actual hours |
| **Staff** | • **Field Lead Creation**: Staff can immediately create a lead when approached by a customer on-site<br>• **Mobile Camera Capture**: Snap site photos, existing signs, or building facades directly from mobile phones<br>• **Flexible Workflow Navigation**: Transition leads and jobs between active workflow stages (skipping or repeating stages as needed)<br>• Personal assigned job queue and work order management<br>• Fast status progression (`lead` → `pending` → `in_progress` → `completed` / `on_hold`)<br>• Log billable/actual work hours and timestamped field notes with photos<br>• **Granular Duty Authorization**: Access to actions governed simply by allocated tick-mark permissions (`users.permissions` JSON array) or safe defaults |

### Strong Authentication & Storage Hashing Architecture
1. **Password Rule Enforcement (`Password::defaults()`)**: All user account passwords require a minimum of 8 characters, containing uppercase and lowercase letters, numbers, and symbols.
2. **Cryptographic Storage Hashing**: Passwords stored in the database are hashed with Bcrypt using 12 algorithmic cost rounds (`config/hashing.php`). Automatic rehashing on login (`rehash_on_login => true`) guarantees transparent credential upgrades.
3. **Simple Duty Permission Model & Strict Operational Enforcement**:
   - Rather than relying on heavyweight external ACL packages with many pivot tables, user duty permissions are stored as a clean JSON array in `users.permissions`.
   - `User::hasPermission(string $permission)` provides straightforward, reliable permission checks:
     - Administrators automatically return `true` for all checks (unconditional all-access).
     - Staff specialists are validated against their allocated permissions array (or default staff duties if unassigned).
     - Quotation capabilities (`quotes.manage`, `quotes.approve`) are strictly excluded from default staff permissions; staff members cannot create, edit, approve, or email quotes unless explicitly granted by an administrator.
   - **Full-Stack Enforcement**:
     - **Backend Gateways**: Every operational controller method (`JobQuoteController`, `JobMaterialController`, `JobTicketController`, `LeadController`) strictly verifies permissions via `abort_unless($user->hasPermission('...'), 403)`.
     - **Frontend Gateways**: `HandleInertiaRequests` supplies `auth.user.permissions` computed by `effectivePermissions()`, and React components utilize `resources/js/lib/permissions.ts` to hide or disable actions when the user lacks authority.
   - Admin UI provides a clean checklist with tick marks grouped by operational domain, with "Select All", "Clear", and "Default" controls.

---

## 4. Flexible Non-Linear Workflow Engine

Unlike rigid linear state machines, **HS Creations** operates on a **flexible, non-linear pipeline architecture**:
1. **Configurable Stages (`workflow_stages`)**: Stored in the database with custom names, slugs, color tokens, sort orders, active flags, and default initial flags.
2. **Dynamic Traversal**: A job or lead can transition to *any* active stage at *any* time without rigid predecessor constraints. Stages can be:
   - **Skipped**: (e.g., skip measurement if client provided architectural blueprints).
   - **Repeated**: (e.g., re-enter *Design Revision Required* multiple times).
   - **Bypassed / Custom**: (e.g., different customer orders follow different branch steps).
3. **Audit Trail**: Every stage transition creates an immutable `JobNote` of type `status_change` recording who transitioned the ticket, from which stage, to which stage, and an optional explanation note.

---

## 5. Non-Destructive Archival & Restoration Engine

To ensure operational safety and zero data loss across work orders, customer leads, and staff accounts:
1. **Permanent Delete Elimination**: Tickets and staff member accounts cannot be permanently deleted. Physical database row deletion has been replaced by Laravel's `SoftDeletes` pattern (`deleted_at` timestamp).
2. **Archival Isolation**: Soft-deleted tickets and archived staff members are automatically excluded from primary operational queues and dispatch assignment dropdowns, while preserving all credentials, profile records, materials, timeline notes, uploaded photos, and duty configurations intact in the database.
3. **Staff Relationship Preservation (`withTrashed`)**: Past job tickets (`assigned_to`, `created_by`), timeline notes (`user_id`), and photo attachments (`user_id`) load with `->withTrashed()` so historical attribution remains completely intact without broken user associations.
4. **Audit Trail Logging**: Archiving and restoring operations log status changes and flash notifications.
5. **Instant 1-Click Restoration**: Any archived job, lead, or staff member can be reviewed on their dedicated view or from the Archived Vault filter and restored instantly with 100% of their details, history, permissions, and records intact.

---

## 6. Quotation & Customer Self-Service Approval Architecture

To streamline client pricing and sign-offs directly associated with jobs:
1. **Quote Association & Multi-Revision Versioning**: Quotes (`job_quotes`) belong directly to work orders (`job_tickets`), with auto-incrementing versions and sequential quote numbers (e.g. `QT-1001-V1`).
2. **Itemized Line Item Calculation**: Supported by `job_quote_items`, recalculating subtotal, tax rate (GST 10%), discounts, and grand totals automatically on the fly.
3. **Transmission & Email Logging**: Quotes are emailed to customers using customized email templates (`QuoteSentMail`) with user-editable message text. Every transmission is recorded in `job_quote_emails` with the sender, recipient, and body text preserved.
4. **Secure Public Customer Portal**: Each quote features a unique 64-character token (`public_token`) allowing customers to review itemized deliverables, download/print quotes, submit revision questions, or authorize approval without requiring an application account.
5. **Real-time Admin Notifications & Action Logging**: Online customer approvals automatically advance the workflow stage to "Quote Approved", alert administrators via email (`QuoteApprovedAdminMail`), and record an audit log in `job_notes` with author attribution.

---

## 7. Central Job Photo Gallery & WhatsApp-Style Navigation Architecture

1. **Auto-Numbered Sequential Identification**: Photos inherit their job number and calculate sequential identifiers (`1050.1`, `1050.2`, `1050.3`) via Eloquent boot hooks and backfills.
2. **Central Multi-Job Repository**: `PhotoGalleryController` aggregates site survey photos, measurements, and progress snapshots across all active and completed jobs.
3. **WhatsApp-Style Job Linking**: Direct deep-linking from any photo back to its parent work order (`/jobs/{id}?focus_photo={photo_id}#photo-{photo_id}`) with automatic DOM element scrolling and 4-second glowing pulse animation.

---

## 8. Real-Time Notification Center & Audience Targeting Architecture

1. **Targeted Audience Dispatch Engine (`NotificationService.php`)**:
   - **Administrators**: Receive every notification across all jobs, leads, and operational events.
   - **Staff Specialists**: Receive only notifications for jobs/leads where they are either assigned (`assigned_to`) or the creator (`created_by`).
   - **Self-Exclusion**: The acting user who performed the task is automatically excluded from their own notifications.
   - **External Customer Events**: Online customer quote approvals and change requests immediately notify all active administrators and assigned staff.
2. **Floating Trigger & Slide-In Drawer Architecture (`NotificationCenter.tsx`)**:
   - **Floating Action Button (FAB)**: Radiant circular button fixed at the bottom-right of the screen (`bottom-20 right-4 sm:bottom-6 sm:right-6 md:bottom-7 md:right-7 z-40`) with an animated ringing bell, pulsing halo, and live unread counter badge.
   - **Slide-In Drawer (Framer Motion)**: Full-height side drawer sliding smoothly from the right edge (`x: '100%' -> 0`) with semi-transparent backdrop blur overlay, Escape key dismissal, and outside click detection.
   - **Integrated Controls**: Real-time client-side search, status tabs (All / Unread), activity type filter dropdown, quick "Show in Job" direct deep-linking, mark as read, delete, and sound chime toggle.
3. **Live Synchronization Without Manual Page Refreshes**:
   - **Background Polling Protocol**: Client-side hook polls `GET /api/notifications/unread` every 4–5 seconds.
   - **Active Job Detection & In-Place Reload**: If a received notification relates to the job or lead currently viewed in the user's browser, `router.reload({ preserveScroll: true, preserveState: true })` automatically synchronizes notes, photos, and status without disrupting form states or scroll position.
   - **Audio & Visual Alerts**: Web Audio API synthesizes two-tone pleasant chimes (muteable via persistent user preference) and Framer Motion renders floating interactive toast alerts when the drawer is closed.

---

## 9. Brand Design System Architecture

- **Logo Location**: `public/images/logo.png`
- **Color Variables (`resources/css/app.css`)**:
  - `--primary`: HSL `24 95% 50%` (Vibrant Brand Orange)
  - `--destructive`: HSL `0 78% 48%` (Brand Crimson Red)
  - `--accent`: HSL `24 85% 94%` (Soft Amber Orange wash)
- **Dark Mode Strategy**: Class-based dark mode (`.dark`) stored in `localStorage` with inline anti-FOUC script in `app.blade.php`.

---

## 10. Geospatial Travel Estimation Architecture

1. **Office Headquarter Configuration**:
   - The primary origin is determined via `TravelTimeService::getOfficeAddress()`, which reads from cached company settings (`hs_company_settings`), application configuration (`config('app.office_address')`), or `.env` (`OFFICE_HEADQUARTER_ADDRESS`: `74A Belmore Rd, Riverwood NSW 2210, Australia`).
   - Fast-path cached coordinates for headquarters (`lat: -33.9521109, lon: 151.0522176`) ensure zero-latency resolution for default routes.
2. **Geocoding & Address Resolution Pipeline**:
   - Uses OpenStreetMap **Nominatim** API with custom User-Agent headers, automated address sanitization (stripping suite/unit/floor tokens that confuse geocoders), and 7-day memory cache.
   - Supports direct GPS coordinate input (`lat, lon`).
3. **Multi-Modal Routing Engine**:
   - **Driving**: Open Source Routing Machine (OSRM) driving network calculating accurate road vector duration, distance, and road summary.
   - **Walking**: OpenStreetMap Foot router calculating dedicated pedestrian pathways and sidewalk duration.
   - **Fault-Tolerant Fallbacks**: Automatic mathematical road network circuity models and standard 4.8 km/h pedestrian pace if remote routing services time out.
   - **Navigation Deep-Linking**: Live dynamic links to Google Maps driving and walking directions.

---

## 12. Workflow Stage Transition Auditing & Real-Time Sydney Clock Architecture

1. **Workflow Stage Transition Tracking (`JobStageHistory.php`)**:
   - **Lifecycle Management**: Whenever a job advances or updates workflow stages (`JobTicket::transitionToStage()`), the currently open stage history record is automatically closed with an `exited_at` timestamp and calculated duration in seconds (`duration_seconds`) and hours (`duration_hours`).
   - **Immediate Inception**: When any new job ticket is created, an Eloquent `created` hook seeds the initial stage history record, guaranteeing contiguous historical coverage for every job.
   - **Eager-Loaded Timeline**: `JobTicketController::show` eager-loads `stageHistories.stage` and `stageHistories.user` chronologically, supplying `JobStageHistoryTable.tsx` with all timestamps, active/elapsed duration calculations, author notes, and cumulative project lifecycle hours.

2. **Real-Time Sydney, Australia Topbar Clock (`SydneyClock.tsx`)**:
   - **Timezone Native**: Operates using `Intl.DateTimeFormat` configured with `'Australia/Sydney'`, automatically handling Australian Eastern Standard Time (AEST, UTC+10) and Australian Eastern Daylight Time (AEDT, UTC+11) transitions.
   - **Sub-Second Tick**: `setInterval` updates state every 1000ms with monospace font tokens preventing horizontal layout shifts.
   - **Brand Cohesion**: Encased in solid high-contrast brand styling with live pulsing status indicator on both desktop and mobile app headers.

---

## 13. Hosting & Infrastructure Constraints

1. **PHP Environment**: Requires PHP 8.5+ with `pdo_sqlite` or `pdo_mysql`, `mbstring`, `fileinfo`, `openssl`, and `tokenizer` extensions.
2. **File Storage**: `storage/app/public` must be symbolically linked to `public/storage` via `php artisan storage:link`.
3. **Web Server**: Nginx, Apache (mod_rewrite enabled), or Laravel Cloud / Forge Caddy. Document root must point strictly to `public/`.
4. **Storage & Permissions**: Write permissions required for `storage/` and `bootstrap/cache/`.
5. **Vite Asset Deployment**: In production, frontend assets must be pre-compiled using `npm run build` into `public/build/manifest.json`.

---

## 14. Security Architecture & Threat Mitigation Framework

1. **Storage Fallback Canonical Isolation**:
   - The `/storage/{path}` fallback route is fortified with multi-layered path traversal prevention: immediately aborts on directory traversal sequences (`..`) and null bytes (`\0`).
   - Uses `realpath()` assertion against `realpath(storage_path('app/public'))` and confirms regular file existence, stopping arbitrary file read vulnerabilities.
   - Restricts MIME handling with `X-Content-Type-Options: nosniff` and sandbox CSP for vector images.
2. **Self-Registration Elimination**:
   - Public self-registration (`/register`) is permanently blocked. GET requests redirect to `/login` and POST requests abort with `403 Forbidden`.
   - User account provisioning is restricted exclusively to authenticated Super Administrators via `/staff` (`StaffController`).
3. **Maintenance Endpoint Protection**:
   - `/shared-hosting-setup` is deactivated in production unless explicitly enabled via `ALLOW_WEB_SETUP=true` or invoked by an authenticated Super Administrator.
   - Authentication tokens are verified with timing-safe `hash_equals()`.
4. **Stored XSS Elimination in File Uploads**:
   - Chat attachment processing in `ChatController` actively scans SVG XML content for embedded `<script>` tags, inline JavaScript handlers (`onload`, `onerror`, etc.), and executable URI schemes. Malicious files are rejected with `422 Unprocessable Entity`.
5. **Rate Limiting & Abuse Prevention**:
   - Public action endpoints (`/quotes/view/{token}/approve`, `/quotes/view/{token}/changes`, `/design-proofs/view/{token}/changes`) are throttled at 15 requests/minute (`throttle:15,1`).
   - Tracking and view routes are throttled at 60 requests/minute (`throttle:60,1`).
   - Authentication and password reset endpoints are guarded with `throttle:5,1` and `throttle:10,1`.
6. **Defensive HTTP Security Headers**:
   - `SecurityHeadersMiddleware` attaches `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` to all web responses.

---

## 15. WhatsApp-Style Real-Time Team & Job Chat Architecture

1. **Job-Context Binding & Dual Channel Modes**:
   - **Job Channels (`type: 'job'`)**: Auto-created on-demand for work orders (`chat_channels.job_ticket_id`). Equipped with direct job ticket link deep-linking and a customer portal access toggle (`is_customer_accessible`).
   - **Direct 1-on-1 Channels (`type: 'direct'`)**: Peer-to-peer conversations between team members using deterministic slugs (`direct-min(id1,id2)-max(id1,id2)`) to ensure singletons.
   - **Squad Channels (`type: 'team'`)**: Tied to operational task teams and installation crews.
   - **General Channel (`type: 'general'`)**: System-wide announcements.
2. **Real-Time Delivery & Message States (WhatsApp Ticks)**:
   - **Delivery State Lifecycle**:
     - `sending`: Optimistic UI state rendered immediately with animated clock icon.
     - `sent`: Message stored in database (single tick).
     - `delivered`: Evaluated when any other member has active presence or opens channel (double tick).
     - `read`: Evaluated when all other channel members (or the direct chat peer) have `last_read_at >= created_at` (highlighted double tick in `#FCF1D0`).
   - **Heartbeat & Ephemeral Event Engine (`ChatController::syncChannel`)**: Low-latency 2.5s polling heartbeat delivering incoming messages, typing events (*"User is typing..."*), online presence dots, and updated message statuses without requiring complex external WebSocket daemons on shared hosting.
3. **Rich Media & In-Chat Attachment Pipeline**:
   - **Voice Notes**: Recorded directly in browser using HTML5 `MediaRecorder` API with waveform scrubber playback component (`ChatVoicePlayer.tsx` and `ChatVoiceRecorder.tsx`).
   - **GPS Location Pins**: Real-time geolocation capture (`navigator.geolocation`) rendered via interactive cards (`ChatLocationPin.tsx`) with Google Maps directions link and coordinate copying.
   - **Direct Media Uploads**: `/api/chat/upload` endpoint allowing direct pre-uploading of photos, documents, and CAD files with strict SVG script scanning.
4. **Offline Resilience & Caching Architecture (`chatStorage.ts`)**:
   - **Local Cache**: Caches recent channel conversations in `localStorage` so technicians on job sites with spotty mobile reception can immediately view history.
   - **Outgoing Queue**: When offline or network fails, messages are enqueued locally with `client_temp_id` and displayed optimistically. An automatic listener on `window.addEventListener('online')` flushes and sends queued messages once reconnected.
5. **Zero-Cost Voice & Video Conference Integration (Jitsi Meet External API)**:
   - **Architecture**: Integrates open-source Jitsi Meet External API (`meet.jit.si/external_api.js`) seamlessly inside an HS Creations styled modal frame (`ChatCallModal.tsx`).
   - **Cost & Zero Infrastructure Overhead**: 100% free with no monthly subscription fees, external API keys, or media server costs. Offloads heavy video mixing/encoding from shared hosting CPU.
   - **Session Signaling**: Collision-resistant room names generated on demand by Laravel backend (`chat_channels.active_call_room`). Active calls sync automatically to all channel participants via the sync heartbeat (`/api/chat/channels/{channel}/sync`).
   - **Picture-in-Picture Minimizer**: Technicians can collapse live calls into a floating pill widget at the bottom right corner of the screen, continuing their voice/video discussion while simultaneously viewing job ticket specs, measurement logs, or attachments.

---

## 16. Installation Task Assignment & Job Completion Lifecycle Architecture

1. **Multi-Mode Installation Assignment Engine**:
   - **Trigger Stage**: "Ready to Install / Call Client and Set Date" (`ready-to-install-call-client-and-set-date`).
   - **Assignment Models**:
     - `staff`: Direct assignment to a single specialist, automatically designating them as the assigned user and claimer.
     - `group`: Assignment to an installer pool (`installation_staff_ids`), enabling any eligible specialist to claim the task on their dashboard.
     - `team`: Assignment to an operational team crew (`installation_team_id`).
   - **Target Date & Site Instructions**: Captures `installation_scheduled_date` and site access details `installation_instructions` which display in the persistent Work Order Scope card.
2. **Atomic Claiming with Race-Condition Prevention**:
   - `JobTicketController::claimInstallation` uses database-level atomic lock updates (`WHERE id = ? AND installation_claimed_by IS NULL`) to eliminate race conditions if two technicians attempt to claim the job simultaneously.
3. **Automated Final Job Completion Synchronization**:
   - Transitioning to the final "Job Completed" workflow stage (`slug: 'job-completed'`, `#059669`) automatically triggers `JobTicket::transitionToStage()`, which synchronizes the overarching ticket status (`job_tickets.status`) to `'completed'`.



