<p align="center">
  <img src="public/images/logo.png" width="180" alt="HS Creations Logo" />
</p>

<h1 align="center">HS Creations — Job Management & Field Operations Platform</h1>

<p align="center">
  End-to-end signage, fabrication, and field-service job management system built with <strong>Laravel 13</strong>, <strong>Inertia.js v2</strong>, <strong>React 18</strong>, <strong>TypeScript</strong>, and <strong>shadcn/ui</strong>.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Laravel-13.x-FF2D20?style=flat-square&logo=laravel&logoColor=white" alt="Laravel 13" />
  <img src="https://img.shields.io/badge/PHP-8.3%2B%20%2F%208.5-777BB4?style=flat-square&logo=php&logoColor=white" alt="PHP 8.3+" />
  <img src="https://img.shields.io/badge/React-18.3-61DAFB?style=flat-square&logo=react&logoColor=black" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 5.7" />
  <img src="https://img.shields.io/badge/Inertia.js-2.0-9553E9?style=flat-square" alt="Inertia.js v2" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-3.4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS 3.4" />
  <img src="https://img.shields.io/badge/Tests-246%20Passed%20(1,431%20Assertions)-16A34A?style=flat-square" alt="PHPUnit Tests" />
</p>

---

## Overview

**HS Creations Job Management** is a full-stack operations platform tailored for signage, custom fabrication, and field installation teams. It unifies customer lead capture, mobile site surveys, geospatial travel time estimation, SMS customer dispatch alerts, graphic design proofing, itemized quoting, materials tracking, team chat/calling, and installation scheduling into a single responsive workspace.

The application uses **Laravel 13** as a server-driven API and routing layer connected via **Inertia.js v2** to a **React 18 + TypeScript** SPA styled with **Tailwind CSS**, **Radix UI / shadcn/ui** primitives, and the **HS Creations** 4-color brand palette (`#010736`, `#0D1C42`, `#22396F`, `#FCF1D0`).

---

## Frameworks & Technology Stack

### Backend
| Technology | Version / Package | Purpose |
|---|---|---|
| **PHP** | `^8.3` (tested on `8.5.11`) | Server runtime with strict typing and constructor property promotion |
| **Laravel Framework** | `^13.17` (`laravel/framework`) | Routing, Eloquent ORM, Queues, Mail, Validation, Storage |
| **Inertia.js Laravel** | `^2.0` (`inertiajs/inertia-laravel`) | Server-driven SPA bridge |
| **Laravel Sanctum** | `^4.0` (`laravel/sanctum`) | Token & session authentication |
| **Web Push** | `^11.0` (`minishlink/web-push`) | Browser & mobile PWA push notifications |
| **Ziggy** | `^2.0` (`tightenco/ziggy`) | Named Laravel routes inside TypeScript/React |
| **Laravel Breeze / Pint / Pail** | `^2.4` / `^1.27` / `^1.2.5` | Auth scaffolding, PSR-12/Laravel code formatting, log tailing |
| **PHPUnit** | `^12.5.12` (`phpunit/phpunit`) | Automated feature & unit test suite |

### Frontend
| Technology | Version / Package | Purpose |
|---|---|---|
| **React & React DOM** | `^18.3.1` (`react`, `react-dom`) | Component-based SPA user interface |
| **Inertia.js React** | `^2.0.0` (`@inertiajs/react`) | Client-side navigation, forms, and partial reloads |
| **TypeScript** | `^5.7.3` (`typescript`) | Static type safety across pages, components, and props |
| **Vite** | `^6.1.0` (`vite`, `laravel-vite-plugin`) | HMR dev server and production asset bundling |
| **Tailwind CSS** | `^3.4.17` (`tailwindcss`, `@tailwindcss/forms`) | Utility-first styling with CSS variable design tokens & dark mode |
| **Radix UI & shadcn/ui** | `@radix-ui/react-*` | Accessible Dialog, DropdownMenu, Select, Tabs, Tooltip, Avatar, Slot |
| **Framer Motion** | `^12.4.7` (`framer-motion`) | Spring transitions, drawer animations, and delivery visuals |
| **Lucide React** | `^0.475.0` (`lucide-react`) | Crisp vector iconography |
| **Canvas Confetti** | `^1.9.4` (`canvas-confetti`) | Celebratory feedback on job completion & client approvals |

### External Integrations
- **SMSBroadcast.com.au** (`SmsBroadcastService`): Australian SMS gateway (`api-adv.php`) with AU mobile normalization (`04...` / `+614...`), dynamic Admin UI / `.env` credentials, and delivery logging.
- **OpenStreetMap Nominatim & OSRM** (`TravelTimeService`): Real-time geocoding and driving/walking route calculation from Office Headquarter (`74A Belmore Rd, Riverwood NSW 2210, Australia`).
- **Jitsi Meet** (`ChatCallModal`): Zero-cost group and 1-on-1 audio/video calling directly inside Team & Job chat rooms.

---

## Core Features

### 1. Leads Pipeline & Mobile-First Field Capture
- **Dedicated Leads Directory & Detail View** (`LeadController`, `Leads/Index.tsx`, `Leads/Show.tsx`): Real-time sidebar badge counts, interactive column header filtering/sorting, inline staff dispatch, and side-by-side activity timeline.
- **Mobile Camera Capture & Client-Side Compression** (`imageCompressor.ts`): Direct smartphone camera capture (`capture="environment"`) with automatic HTML5 Canvas resizing/compression (QHD 2560px JPEG @ 0.85 quality) to prevent `413 Content Too Large` errors on mobile networks.
- **1-Tap Lead-to-Job Conversion**: Converts qualified leads into active work orders with confirmed title, duration estimates, automated client confirmation emails, and a unique public tracking link.

### 2. Flexible Non-Linear Workflow Engine
- **17+ Configurable Workflow Stages** (`WorkflowStageController`, `Admin/WorkflowStages/Index.tsx`): Supports Lead, Measurement Required, On Site, Measurement Completed, Quotes, In Design Desk, Design Completed, Design Sent for Approval, Invoicing, Production (`#16A34A`), Riverwood/Rockdale Transfers & Dispatches, Ready to Install / Call Client and Set Date, and Job Completed (`#059669`).
- **Non-Linear Transitions & Audit Trail**: Jobs can skip or repeat stages as operational needs dictate; every transition requires user confirmation, optional client email dispatch (`JobStageUpdatedMail`), and records elapsed duration in `job_stage_histories` (`JobStageHistoryTable.tsx`).
- **Tri-Tab Jobs Directory** (`Jobs/Index.tsx`): Segregates **Active**, **Job Completed**, and **Archived** tickets with accurate independent counts, Kanban board/grid/table views, and direct stage-filtered routing from the Admin Operations Dashboard.

### 3. Field Measurement, On-Site Surveys & SMSBroadcast Dispatch
- **Measurement Task Assignment** (`MeasurementTaskAssignmentCard.tsx`): Assign site measurements to an individual technician, a staff pool, or a team crew with site instructions and targeted notifications.
- **Geospatial Travel Time Estimator** (`TravelTimeController`, `TravelTimeModal.tsx`): Computes live driving and walking durations and distances from headquarter to the customer site, with Google Maps deep links.
- **"On Our Way" SMS with Driving ETA** (`SmsBroadcastService`, `MeasurementSmsModal.tsx`): When a job is in `Measurement Required`, technicians can preview and send a customized SMS via **SMSBroadcast.com.au** containing live driving duration and estimated arrival time (`now + travel seconds`). All dispatches are logged in `job_sms_logs` and recorded as `sms_notification` timeline notes.
- **Stage-Gated "On Site" Survey Accordion** (`OnSiteMeasurementSection.tsx`): Enforces compulsory site photos and on-site labor hours (`job_measurement_logs`) before advancing to `Measurement Completed`.

### 4. Design Desk, Proofing & Customer Approval Portals
- **In Design Desk Atomic Claiming**: Supports individual designer assignment, designer pools, or team crews with race-condition-safe atomic claiming.
- **Design Completed & In-App Artwork Viewer**: Designers upload `.pdf`, `.jpg`, or `.png` production artwork with an in-app full-viewport PDF viewer and image lightbox.
- **Public Customer Portals** (`PublicQuoteController`, `PublicDesignProofController`, `PublicJobTrackingController`): Tokenized (`public_token` / `tracking_token`) unauthenticated portals allowing customers to track live job progress, inspect design proofs, approve quotes, or request revisions with real-time admin alerts.

### 5. Quotations, Materials, Transfers & Installation Scheduling
- **Itemized Quotes** (`JobQuoteController`, `JobQuotesManager.tsx`): Multi-version quotes (`QT-1001-V1`) with line items, GST calculation, discounts, email transmission logs (`job_quote_emails`), and online approval.
- **Materials Management** (`JobMaterialController`, `JobMaterialsManager.tsx`): Track substrates, vinyls, LEDs, fixings, suppliers, quantities, and unit costs per job.
- **Transfer, Dispatch & Installation Scheduling** (`JobTicketController`, `InstallationAssignmentTest`): Single-staff assignment for *Ready to Transfer*, *Ready to Dispatch - Riv*, and *Ready to Dispatch - Rock*; client call logging, target installation date setting, automatic installation team notification, schedule confirmation ("Confirm Schedule"), and rescheduling requests.

### 6. Real-Time Team Chat, Calling, Notifications & Photo Gallery
- **Team, Job & Direct Chat** (`ChatController`, `ChatDrawer.tsx`): Job-bound channels, 1-on-1 direct messages, delivery/read ticks, "Seen by" reader avatars, `@staff` mentions, file/image/location attachments, voice note recording/playback (`ChatVoiceRecorder.tsx`, `ChatVoicePlayer.tsx`), channel archiving, and **Jitsi Meet** audio/video calling (`ChatCallModal.tsx`).
- **Notification Center & Web Push** (`NotificationController`, `NotificationCenter.tsx`, `WebPushService`): Slide-in drawer with role-targeted alerts, Web Audio API chimes, in-place Inertia data sync, and PWA push notifications.
- **Central Photo Gallery** (`PhotoGalleryController`, `Gallery/Index.tsx`): Cross-job photo search with auto-numbered identifiers (`1050.1`, `1050.2`), lightbox viewer (`PhotoLightbox.tsx`), and WhatsApp-style "Show in Job" deep-linking.

### 7. Role-Based Access Control, Granular Duties & Non-Destructive Archival
- **Admin & Staff Roles** (`EnsureUserHasRole`, `StaffController`, `permissions.ts`): Admin command center (`AdminDashboard.tsx`) vs. Staff field portal (`StaffDashboard.tsx`), plus tick-mark granular duty permissions stored in `users.permissions`.
- **Non-Destructive Soft-Delete Vault**: Jobs, leads, clients, teams, and staff accounts use `SoftDeletes` (`withTrashed()`) so historical attribution, timeline notes, and photos are never lost.
- **Admin Settings** (`SettingsController`, `Admin/Settings/Index.tsx`): Manage brand palette colors, company departments, role matrices, and SMSBroadcast credentials directly from the UI.
- **Activity Timeline Timestamps**: Every timeline feed (`Jobs/Show.tsx`, `Leads/Show.tsx`) displays exact date and time timestamps alongside relative durations.

---

## Codebase Structure

```text
├── app/
│   ├── Console/Commands/
│   │   └── CreateAdminUser.php            # Artisan `make:admin` command
│   ├── Http/
│   │   ├── Controllers/                   # 21 domain + 9 auth controllers
│   │   │   ├── ChatController.php
│   │   │   ├── ClientController.php
│   │   │   ├── DashboardController.php
│   │   │   ├── JobMaterialController.php
│   │   │   ├── JobQuoteController.php
│   │   │   ├── JobTicketController.php
│   │   │   ├── LeadController.php
│   │   │   ├── NotificationController.php
│   │   │   ├── PhotoGalleryController.php
│   │   │   ├── PublicDesignProofController.php
│   │   │   ├── PublicJobTrackingController.php
│   │   │   ├── PublicQuoteController.php
│   │   │   ├── PushSubscriptionController.php
│   │   │   ├── SettingsController.php
│   │   │   ├── StaffController.php
│   │   │   ├── TeamController.php
│   │   │   ├── TravelTimeController.php
│   │   │   └── WorkflowStageController.php
│   │   ├── Middleware/
│   │   │   ├── EnsureUserHasRole.php
│   │   │   ├── HandleInertiaRequests.php
│   │   │   └── SecurityHeadersMiddleware.php
│   │   └── Requests/
│   ├── Mail/                              # Branded transactional mailables
│   ├── Models/                            # 18 Eloquent models (JobTicket, User, JobSmsLog, etc.)
│   └── Services/
│       ├── MediaStorageService.php
│       ├── NotificationService.php
│       ├── SmsBroadcastService.php        # SMSBroadcast.com.au HTTP client
│       ├── TravelTimeService.php          # Nominatim + OSRM routing estimator
│       └── WebPushService.php             # VAPID Web Push dispatcher
├── config/                                # App, auth, hashing (Bcrypt 12), services
├── database/
│   ├── migrations/                        # Full incremental schema migrations
│   ├── factories/ & seeders/
│   └── update_schema_latest.sql           # Canonical SQL script for shared hosting
├── resources/
│   ├── css/app.css                        # HS Creations CSS variables & Tailwind layers
│   └── js/
│       ├── Components/                    # Feature modals, cards, chat, & shadcn/ui primitives
│       ├── Layouts/                       # AppLayout, AuthenticatedLayout, GuestLayout
│       ├── Pages/                         # Inertia React pages (Jobs, Leads, Dashboard, Admin, etc.)
│       ├── lib/                           # imageCompressor, permissions, pushNotifications, utils
│       └── types/                         # TypeScript definitions
├── routes/
│   ├── web.php                            # Authenticated, admin, and public portal routes
│   ├── auth.php                           # Breeze session & password routes
│   └── console.php
└── tests/
    └── Feature/                           # 28 PHPUnit feature test suites
```

---

## Getting Started

### Prerequisites
- **PHP** `8.3+` (with `bcmath`, `ctype`, `curl`, `dom`, `fileinfo`, `mbstring`, `openssl`, `pdo_sqlite` / `pdo_mysql`, `tokenizer`, `xml`)
- **Composer** `2.x`
- **Node.js** `20+` & **npm**

### Local Installation

1. **Clone the repository and install dependencies**:
   ```bash
   git clone https://github.com/simantp/jobmanagement.git
   cd jobmanagement
   composer install
   npm install
   ```

2. **Configure environment variables**:
   ```bash
   cp .env.example .env
   php artisan key:generate
   ```
   Update `.env` as needed for your database (`DB_CONNECTION=sqlite` by default locally, or `mysql` for production), `OFFICE_HEADQUARTER_ADDRESS`, and SMSBroadcast credentials:
   ```env
   OFFICE_HEADQUARTER_ADDRESS="74A Belmore Rd, Riverwood NSW 2210, Australia"
   SMSBROADCAST_USERNAME=your_username
   SMSBROADCAST_PASSWORD=your_password
   SMSBROADCAST_FROM=HSCreations
   ```
   *(SMSBroadcast credentials can also be configured at runtime from **Admin → Settings**.)*

3. **Run database migrations and link storage**:
   ```bash
   php artisan migrate
   php artisan storage:link
   ```

4. **Create an Administrator account**:
   ```bash
   php artisan make:admin --name="System Admin" --email="admin@hscreations.com.au" --password="YourStrongPassword1!"
   ```

5. **Run the development servers**:
   ```bash
   npm run dev
   php artisan serve
   ```
   Or build production assets:
   ```bash
   npm run build
   ```

---

## Testing & Code Quality

Run the full automated PHPUnit test suite (246 tests, 1,431 assertions):
```bash
php artisan test
```

Format PHP code using Laravel Pint:
```bash
vendor/bin/pint app database routes tests
```

---

## Additional Documentation

- [System Architecture](ARCHITECTURE.md) — High-level architecture diagrams, RBAC design, and workflow engine specs
- [Database Schema](DATABASE.md) — Entity-relationship diagram, table columns, and performance indexes
- [API & Route Reference](API.md) — Web, Inertia, and JSON endpoints
- [Feature Matrix](FEATURES.md) — Detailed feature tracking and roadmap
- [Deployment Runbook](DEPLOYMENT.md) — Production & shared hosting deployment instructions
- [Changelog](CHANGELOG.md) — Versioned step-by-step release history

---

## License

This project is built on the [Laravel Framework](https://laravel.com), open-sourced software licensed under the [MIT License](https://opensource.org/licenses/MIT).
