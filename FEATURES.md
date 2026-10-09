# Module Roadmap & Feature Tracking (FEATURES.md)

## 1. Feature Status Matrix

| Module / Feature | Description | Status | Target Audience |
|---|---|---|---|
| **Role-Based Authentication** | Multi-role login (`admin` and `staff`) with 1-click quick demo buttons | ✅ Completed | All Users |
| **Brand Identity (HS Creations)** | Custom theme with crimson `#B91C1C` & orange `#EA580C`, logo assets | ✅ Completed | All Users |
| **Dark / Light Theme Engine** | Instant theme switcher with localStorage persistence & zero-FOUC | ✅ Completed | All Users |
| **Dedicated Leads Pipeline** | Live sidebar & mobile drawer "Leads" tab with real-time count badge & responsive table view matching Jobs layout | ✅ Completed | All Users |
| **Lead Details Section & Side Timeline** | Dedicated lead details view with back navigation, live timeline updates on side, and interactive inline editable Assigned Staff dispatch | ✅ Completed | Staff & Admin |
| **Streamlined Lead Creation Modal** | Pure lead capture omitting title and status (defaults to New Lead) with custom service | ✅ Completed | Staff & Admin |
| **Jobs Directory & Table View** | High-density data table with dedicated columns for Priority, Workflow Stage, and Days Created + whole-row clickable navigation | ✅ Completed | All Users |
| **Interactive Dropdown Table Headers** | Embedded column header dropdowns for instant filtering and automatic multi-criteria sorting across both Jobs and Leads | ✅ Completed | All Users |
| **Hybrid Service Selector** | Instant selection of popular service presets or dynamic custom written service input | ✅ Completed | Staff & Admin |
| **Lead-to-Job Conversion Workflow** | 1-tap conversion of unconfirmed lead into active work order with confirmed title & hours | ✅ Completed | Staff & Admin |
| **Mobile-First Responsive UX** | Thumb-friendly bottom navigation bar, safe tap targets (44px), 1-tap dial/map | ✅ Completed | Field Staff & Mobile |
| **Mobile Camera Photo Capture** | Direct camera integration on smartphones (`capture="environment"`) to upload site photos | ✅ Completed | Staff & Admin |
| **Photo Lightbox & Gallery** | Full-screen interactive site photo viewer with download capabilities | ✅ Completed | All Users |
| **Detailed Activity Timeline** | Chronological feed showing notes, status changes, and photo attachments | ✅ Completed | All Users |
| **Admin Operations Command** | KPI cards, urgent alert counts, recent dispatches, staff capacity stats, and interactive Workflow Stages Pipeline breakdown showing all 17 stages with live job counts, distribution bar, and 1-click filter links | ✅ Completed | Admin |
| **Staff Field Portal** | Personal assigned tickets, quick lead creation modal, status progression | ✅ Completed | Staff |
| **Interactive Job Cards & Table Rows** | Whole-row and whole-card clickable routing, priority badges, workflow stage pills, confetti celebrations | ✅ Completed | All Users |
| **Kanban Board & Grid View** | Switch between multi-column Kanban board, cards grid, and compact list | ✅ Completed | All Users |
| **Interactive Celebrations** | Satisfying confetti animation on ticket completion and lead conversion | ✅ Completed | All Users |
| **Configurable Workflow Stages** | Admin setting with 17 initial stages (Lead, Measurements, Quotes, Design Desk, Invoicing, Production, Riverwood/Rockdale Pickups & Transfers, Dispatches, and Installation) | ✅ Completed | Admin |
| **Workflow Stage Dropdown & Confirmation Modal** | Prominent controller with mandatory confirmation modal, user authentication tick, optional audit notes, client email dispatch, and sent mail viewer | ✅ Completed | All Users |
| **Workflow Stages Admin Management** | Dedicated Admin panel to add, edit, reorder via up/down controls, delete with active job safeguards | ✅ Completed | Admin |
| **Full Team & User Access Control** | Manage both Administrators and Staff Specialists, create admins, promote/demote roles, reset passwords, delete users, and search | ✅ Completed | Admin |
| **Optimized 115% Zoom Display Engine** | Calibrated 115% root font scaling matching 115% browser zoom view as default across all rem-based typography, components, tables, sidebars, and cards | ✅ Completed | All Users |
| **Universal Ticket Assignment** | Both Administrators and Staff can be assigned to jobs and leads, self-assign, and toggle My Jobs vs All Jobs | ✅ Completed | All Users |
| **Resilient Timeline Updates Engine** | Nullable note text with smart auto-caption fallbacks for photo-only and hours-only submissions, 25MB photo support, and inline error feedback | ✅ Completed | All Users |
| **Streamlined Job Action Header** | Clean header action bar focusing exclusively on Workflow Stage Dropdown, Edit, and Delete | ✅ Completed | All Users |
| **Job Materials Management Engine** | Interactive tracking of substrates, vinyls, LEDs, fixings, suppliers, quantities, units, and unit costs with live calculation and high-density responsive data table display | ✅ Completed | Staff & Admin |
| **Non-Destructive Archival & Restoration** | Elimination of permanent deletion; soft-delete archival with zero data loss, active/archived toggle filters, archived warning banners, and 1-click restoration of all ticket details, notes, materials, and photos | ✅ Completed | Admin & All Users |
| **User Account Sidebar Dropdown Menu** | Bottom sidebar user card triggers accessible dropdown menu with User Header, in-place Profile Modal, Light/Dark theme selection, and Sign Out | ✅ Completed | All Users (Admin & Staff) |
| **Quote Management & Customer Portal** | Quotes associated with jobs, itemized deliverable builder, editable email sender with transmission logs, public customer approval & feedback portal, admin approval notifications, quote status badges, and full job history logging | ✅ Completed | All Users & Customers |
| **Design Proof Mockups & Customer Approval Portal** | Attach design mockups, artwork drawings, and specification files when advancing to "Design Sent for Approval"; unauthenticated customer review portal with high-res lightbox, file downloads, approval modal (with confetti), revision request modal; auto-advances job stage to Design Approved or Revision Required; full email notifications & activity logging | ✅ Completed | All Users & Customers |
| **Field Measurement Labor Time Tracking & History** | Dedicated field time entry when advancing workflow stage to "Measurement Completed"; quick preset steppers (30m to 4h), technician selection, site visit date, and findings notes; persists structured records in `job_measurement_logs`, auto-increments cumulative job `actual_hours`, logs dedicated timeline `time_log`, and renders measurement history card on job details | ✅ Completed | Staff & Admin |
| **Real-Time Geospatial Travel Time Estimator (Driving & Walking)** | Live navigation and travel time calculation from Office Headquarter (74A Belmore Rd, Riverwood) to customer site addresses via OpenStreetMap Nominatim and OSRM/OSM-Foot routing networks. High-contrast modal in Leads and Jobs Customer Details with side-by-side Driving & Walking duration cards, kilometers, road/pathway summaries, Google Maps directions deep-links, and clipboard copy | ✅ Completed | Staff & Admin |
| **Status Confirmation & Client Email Dispatch** | Mandatory authentication confirmation tick with user's name, editable client email notification with branded template, centralized sent mail accordion viewer consolidating lead confirmations, status updates, and quotes, and complete job notes timeline auditing | ✅ Completed | All Users |
| **Images Gallery & Photo ↔ Job Linking** | Unified cross-job "Images" gallery with default compact high-density grid, clickable photo previews, full-text search, auto-numbering (`1050.1`, `1050.2`), WhatsApp-style "Show in Job" direct jumping with glowing highlight pulse, job detail cards, right-click context menu, and rich lightbox inspector | ✅ Completed | All Users |
| **Real-Time Notification Center & Slide-in Drawer** | Role-targeted live updates (admin receives all, staff receives related), bottom-right floating trigger with unread badge counter, slide-in right drawer with real-time search & type filters, Web Audio API chimes, floating toast popups, auto-refresh on active job view without manual reload, and universal hooks for notes, photos, stages, statuses, and quotes | ✅ Completed | All Users |
| **Strong Authentication & Password Security** | System-wide strong password enforcement (min 8 chars, uppercase/lowercase letters, numbers, symbols) with Bcrypt 12 rounds and automatic rehashing on login | ✅ Completed | All Users |
| **Simple Staff & Granular Permission Management** | Admin assignment of roles (`admin` vs `staff`), department presets, complete duties checklist across 7 operational domains, wide 2-column non-clipping modal dialogs with password visibility toggles and streamlined min 8 char password validation, staff card authorization badges, and strict end-to-end server & UI enforcement (quotes, materials, workflows, notes, photos, and leads) | ✅ Completed | Admin |
| **Staff Directory & Detail Management Page** | Enterprise list directory where clicking any staff member navigates directly to their dedicated Staff Detail & Management Page (`/staff/{user}`) with all fields live-editable (Name, Email, Role, Department, Duties Checklist), recent assigned jobs, activation toggle, and deletion | ✅ Completed | Admin |
| **Non-Destructive Staff Archival & Restore Vault** | Complete elimination of permanent staff deletion with SoftDeletes archival vault. Preserves 100% of profile data, permissions, credentials, historical assigned work orders, client notes, and photos. Active vs Archived vault toggle in directory, safety warnings, and 1-click unarchive restoration | ✅ Completed | Admin |
| **Admin Settings: Roles & Departments Management** | Centralized Admin Settings section with live Role KPIs (Admins, Staff, Active accounts), interactive company department manager (add/remove departments, staff count badges, cache persistence), and role privileges access matrix | ✅ Completed | Admin |
| **Teams & Crews Management & Direct Work Order Assignment** | Dedicated Teams Management Hub (`/teams`) to manage task-specific crews (Rigging, Vinyl Wrapping, CNC) and job-specific squads. Foreperson designation, personnel rosters, active job KPIs, soft-delete archiving, direct work order tagging on jobs (`job_tickets.team_id`), quick-change modals, and team badge indicators on cards and tables | ✅ Completed | Admin & All Users |
| **Dedicated Client Management Hub & Sidebar Navigation** | Admin sidebar "Clients" tab (`/clients`) managing corporate accounts, primary contacts, addresses, account notes, active/archived accounts, and full historical order logs | ✅ Completed | Admin |
| **Client Autocomplete & Directory Selection on Leads/Jobs** | Interactive client search dropdown and directory browser in the Lead/Job creation modal. Staff and Admins can search clients by name, contact, phone, or email to auto-fill customer details and link `client_id`, or freely enter new custom clients | ✅ Completed | Staff & Admin |
| **System-Wide Brand Theme Customizer** | Dynamic brand palette management with hex pickers, contrast ratios, and persistence in Admin Settings | ✅ Completed | Admin |
| **Notification Center & Team Chat Theming** | Modal color theme selector with preset palettes for alerts drawer and chat drawer | ✅ Completed | All Users |
| **Team Chat Internal Sidebar & File Attachments** | Dedicated chat room navigation (Main Team Chat vs Job-Specific chats), document/image attachments, room renaming, and auto-scrolling to latest message | ✅ Completed | All Users |
| **Workflow Stage Transition Timestamps & Duration History** | Chronological recording of real timestamps whenever a job enters and exits workflow stages; duration calculated in decimal hours (`duration_hours`), active in-progress elapsed tracking, author attribution, audit notes, cumulative project lifecycle duration, and high-contrast table on Job Details positioned beneath field measurement records | ✅ Completed | Staff & Admin |
| **Real-Time Sydney, Australia Topbar Clock** | Live-ticking clock widget in the topbar (desktop header and mobile top drawer) displaying real-time Sydney date, time (with ticking seconds), and AEST/AEDT timezone indicator using native browser Intl formatting | ✅ Completed | All Users |
| **Modern SaaS Layout & Section Container Aesthetic** | Full-width edge-to-edge obsidian top bar, clean elevated light sidebar with top user profile card, greeting ribbon banner, and modular separated section containers matching reference design | ✅ Completed | All Users |
| **Automated Test Suite** | 179 PHPUnit feature tests verifying authentication, roles, staff/user management, non-destructive staff archival and unarchive restoration, granular permissions authorization, department management, staff detail page, leads, timeline, photos, central gallery, photo numbering, workflow stages, stage transition history auditing, materials, archival, quote management, notification center, teams/crews, client management, push notifications, client autocompletion, in-place chat editing, brand theme customization, design proof client review portals, field measurement labor tracking, and real-time geospatial travel time estimation | ✅ Completed | Developers |

---

## 2. In-Progress & Upcoming Roadmap

### Phase 2: Client Communication & Signoff (Planned)
- [ ] **Digital Signature Pad**: Allow clients on-site to sign off work orders directly on mobile touchscreens.
- [ ] **PDF Work Order Export**: 1-click generation of branded printable work order summary and invoice receipt.

### Phase 3: Field Mobility & Telemetry (Planned)
- [ ] **Geocoded Map View**: Map view of client job locations with route optimization.
- [ ] **SMS / Email Client Alerts**: Automated notification when technician status changes to `in_progress` ("Technician on way").
- [ ] **Push Notifications / WebSockets**: Real-time ticker when a new urgent job is dispatched.
