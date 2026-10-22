# Production Deployment Runbook (DEPLOYMENT.md)

This runbook outlines the exact step-by-step procedure for deploying **HS Creations Job Management** to a production Linux/Windows server or cloud host.

---

## 1. System Requirements

- **Operating System**: Ubuntu 22.04 / 24.04 LTS, Debian 12, or Windows Server
- **PHP**: PHP 8.5+ with extensions:
  - `php-bcmath`, `php-ctype`, `php-curl`, `php-dom`, `php-fileinfo`, `php-json`, `php-mbstring`, `php-openssl`, `php-pdo`, `php-pdo-mysql` (or `php-pdo-sqlite`), `php-tokenizer`, `php-xml`
- **Database**: MySQL 8.0+, MariaDB 10.6+, PostgreSQL 15+, or SQLite 3.35+
- **Web Server**: Nginx, Apache 2.4 (with `mod_rewrite`), or Caddy
- **Node.js**: Node 20+ LTS or Node 22+ with `npm`

---

## 2. Environment Configuration

1. Clone or pull the repository to the server root (e.g. `/var/www/hscreations`):
   ```bash
   git clone <repo-url> /var/www/hscreations
   cd /var/www/hscreations
   ```

2. Copy the production environment file:
   ```bash
   cp .env.example .env
   ```

3. Configure key production `.env` variables:
   ```env
   APP_NAME="HS Creations"
   APP_ENV=production
   APP_DEBUG=false
   APP_URL=https://jobs.hscreations.com
   OFFICE_HEADQUARTER_ADDRESS="74A Belmore Rd, Riverwood NSW 2210, Australia"

   DB_CONNECTION=mysql
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_DATABASE=hscreations_jobs
   DB_USERNAME=hscreations_user
   DB_PASSWORD=YourStrongDatabasePasswordHere

   SESSION_DRIVER=database
   QUEUE_CONNECTION=database

   # SMSBroadcast Australia Gateway Integration
   SMSBROADCAST_USERNAME=your_smsbroadcast_username
   SMSBROADCAST_PASSWORD=your_smsbroadcast_password
   SMSBROADCAST_FROM=HSCreations
   ```

4. Generate application encryption key:
   ```bash
   php artisan key:generate --force
   ```

---

## 3. Dependency Installation & Asset Compilation

1. Install PHP dependencies:
   ```bash
   composer install --no-dev --optimize-autoloader --no-interaction
   ```

2. Install Node dependencies and compile production frontend assets:
   ```bash
   npm ci
   npm run build
   ```

3. Run database migrations:
   ```bash
   php artisan migrate --force
   ```
   *(Note: The migration automatically seeds the 17 initial HS Creations workflow stages and assigns existing jobs to the default 'lead' stage).*

4. Link public storage disk (critical for site photos & uploaded images):
   ```bash
   php artisan storage:link
   ```

5. (Optional Initial Seed) To load demo accounts:
   ```bash
   php artisan db:seed --force
   ```

---

## 4. Production Optimization Caching

Run the following Artisan commands to lock down and speed up routing, configuration, and views:

```bash
php artisan config:cache
php artisan route:cache
php artisan view:cache
```

To clear caches during an update:
```bash
php artisan optimize:clear
```

---

## 5. File Permissions

Grant write access to the web server user (`www-data` on Ubuntu):

```bash
chown -R www-data:www-data /var/www/hscreations
chmod -R 775 /var/www/hscreations/storage
chmod -R 775 /var/www/hscreations/bootstrap/cache
```

---

## 6. Nginx Virtual Host Configuration

```nginx
server {
    listen 80;
    server_name jobs.hscreations.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name jobs.hscreations.com;

    root /var/www/hscreations/public;
    index index.php;

    ssl_certificate /etc/letsencrypt/live/jobs.hscreations.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/jobs.hscreations.com/privkey.pem;

    add_header X-Frame-Options "SAMEORIGIN";
    add_header X-Content-Type-Options "nosniff";

    charset utf-8;

    location / {
        try_files $uri $uri/ /index.php?$query_string;
    }

    location = /favicon.ico { access_log off; log_not_found off; }
    location = /robots.txt  { access_log off; log_not_found off; }

    error_page 404 /index.php;

    location ~ \.php$ {
        fastcgi_pass unix:/var/run/php/php8.5-fpm.sock;
        fastcgi_param SCRIPT_FILENAME $realpath_root$fastcgi_script_name;
        include fastcgi_params;
    }

    location ~ /\.(?!well-known).* {
        deny all;
    }
}
```

---

## 7. Background Queue & Schedule Worker

Configure Supervisor to manage background queue workers:

```ini
[program:hscreations-worker]
process_name=%(program_name)s_%(process_num)02d
command=php /var/www/hscreations/artisan queue:work --sleep=3 --tries=3 --max-time=3600
autostart=true
autorestart=true
user=www-data
numprocs=2
redirect_stderr=true
stdout_logfile=/var/www/hscreations/storage/logs/worker.log
```

---

## 8. Shared Hosting (cPanel) Deployment & phpMyAdmin Notes

When deploying on shared hosting (e.g. cPanel) where SSH or Terminal access is limited:

1. **Upload Structure**:
   - Core Laravel application files go into `../hscreations_core/` (one level above `public_html`).
   - Public assets go into `/public_html/jobs/` (or designated document root).
2. **Database Migration / Import**:
   - **Unified Schema Migration**: Execute [update_schema_latest.sql](file:///d:/jobmanagement/database/update_schema_latest.sql) (or [deploy_shared_hosting/update_schema_latest.sql](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql)) in **phpMyAdmin -> SQL tab**.
   - This single master script consolidates all previous patch scripts (`fix_missing_tables.sql` and `apply_performance_indexes.sql`), adding all missing tables (`job_attachments`, `teams`, `team_user`, `clients`, `job_tickets`, `job_quotes`, `job_quote_emails`, `job_stage_emails`, `app_notifications`, `chat_channels`, `chat_channel_members`, `chat_messages`, `push_subscriptions`, `job_design_proofs`, `job_design_proof_files`, `job_measurement_logs`, `job_stage_histories`), all latest columns, and all 10 composite performance indexes.
   - **Canonical Future Rule**: All future database modifications must be appended to [update_schema_latest.sql](file:///d:/jobmanagement/database/update_schema_latest.sql) ONLY.
   - For complete fresh installs with demo seed rows, [hscreations_schema_and_data.sql](file:///d:/jobmanagement/deploy_shared_hosting/hscreations_schema_and_data.sql) can optionally be imported first, followed immediately by [update_schema_latest.sql](file:///d:/jobmanagement/database/update_schema_latest.sql).
3. **One-Time Web Setup Helper**:
   - In production, set `ALLOW_WEB_SETUP=true` in `.env` before accessing `http://jobs.hscreations.com.au/shared-hosting-setup?key=YOUR_APP_KEY` (or authenticate as an Admin).
   - Once initial migration and cache warmup are complete, remove or set `ALLOW_WEB_SETUP=false` in `.env` for production security lockdown.
   - The setup endpoint runs migrations directly through Laravel's core `Migrator` service without invoking Termwind or requiring the PHP `dom` extension.
4. **Chat Stabilization, Mobile PWA Hardening & Audio/Video Call Live Update (v1.38.0)**:
   - **Frontend UI (Assets)**:
     - Replace `public_html/jobs/build/` with the contents of [`deploy_shared_hosting/public_html/build/`](file:///d:/jobmanagement/deploy_shared_hosting/public_html/build) (or upload [`public_html.zip`](file:///d:/jobmanagement/deploy_shared_hosting/public_html.zip)).
     - Replace `public_html/manifest.json` with the updated [`public/manifest.json`](file:///d:/jobmanagement/public/manifest.json).
   - **Backend Application Core**:
     - Upload [`app/Http/Controllers/ChatController.php`](file:///d:/jobmanagement/app/Http/Controllers/ChatController.php) to `../hscreations_core/app/Http/Controllers/ChatController.php`.
     - Upload [`app/Http/Requests/Auth/LoginRequest.php`](file:///d:/jobmanagement/app/Http/Requests/Auth/LoginRequest.php) to `../hscreations_core/app/Http/Requests/Auth/LoginRequest.php`.
     - Upload [`app/Models/ChatChannel.php`](file:///d:/jobmanagement/app/Models/ChatChannel.php) to `../hscreations_core/app/Models/ChatChannel.php`.
     - Upload [`config/session.php`](file:///d:/jobmanagement/config/session.php) to `../hscreations_core/config/session.php`.
     - Upload [`routes/web.php`](file:///d:/jobmanagement/routes/web.php) to `../hscreations_core/routes/web.php`.
     - *(Alternatively, upload the entire [`hscreations_core.zip`](file:///d:/jobmanagement/deploy_shared_hosting/hscreations_core.zip) to `../hscreations_core/`).*
   - **Database (phpMyAdmin)**:
     - Execute [update_schema_latest.sql](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql) in phpMyAdmin -> SQL tab to ensure `active_call_room`, `active_call_type`, `active_call_user_id`, and `active_call_started_at` columns exist on `chat_channels`.

5. **On-Site Workflow & Measurement Task Assignment Deployment (v1.39.7)**:
   - **Frontend UI (Assets)**:
     - Replace `public_html/jobs/build/` with the contents of [`deploy_shared_hosting/public_html/build/`](file:///d:/jobmanagement/deploy_shared_hosting/public_html/build) (or extract [`public_html.zip`](file:///d:/jobmanagement/deploy_shared_hosting/public_html.zip)).
   - **Backend Application Core**:
     - Upload and extract [`hscreations_core.zip`](file:///d:/jobmanagement/deploy_shared_hosting/hscreations_core.zip) into `../hscreations_core/`.
   - **Database Upgrade (phpMyAdmin -> SQL tab)**:
     - Run [`update_schema_latest.sql`](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql) to add the `On Site` workflow stage, the measurement assignment columns on `job_tickets` (`measurement_assigned_type`, `measurement_staff_ids`, `measurement_team_id`, `measurement_assigned_at`, `measurement_assigned_by`, `measurement_instructions`), and composite performance indexes.
   - **Production Data Sync (Optional / Reusable)**:
     - To synchronize database dumps (like `hscreati_jobs.sql`) into the local development environment, run `php database/import_production_dump.php`.

6. **Chrome Android "Tap to copy the URL for this app" Notification**:
   - This is an Android notification generated by Chrome when a standalone PWA is opened.
   - To disable it permanently on your phone without losing actual app notifications:
     1. In Android's top notification shade, swipe slightly on the notification and tap the **Settings gear icon**.
     2. In the Chrome notification channels list, toggle OFF **"Web app URLs"** (or **"Web apps"**).
     3. Done! The notification will never appear again.

7. **Design Desk, Design Completed Stage, Photo Captions & Background Mobile Push Deployment (v1.39.25)**:
   - **Frontend UI (Assets)**:
     - Upload and extract [`public_html.zip`](file:///d:/jobmanagement/deploy_shared_hosting/public_html.zip) into your web root (e.g. `public_html/jobs/` or `public_html/`).
     - Includes Service Worker `sw.js` v1.2.1 (with high-urgency wake, dynamic notification tags, and badge sync), updated manifest, and latest compiled production Vite assets.
   - **Backend Application Core**:
     - Upload and extract [`hscreations_core.zip`](file:///d:/jobmanagement/deploy_shared_hosting/hscreations_core.zip) into `../hscreations_core/`.
     - Cleared of all dev cache/session/log files. Includes production vendor bundle, WebPushService high-urgency payload options, and updated Laravel controllers.
   - **Database Upgrade (phpMyAdmin -> SQL tab)**:
     - Run [`update_schema_latest.sql`](file:///d:/jobmanagement/deploy_shared_hosting/update_schema_latest.sql) to add:
       - `job_tickets`: `design_assigned_type`, `design_staff_ids`, `design_team_id`, `design_assigned_at`, `design_assigned_by`, `design_instructions`, `design_claimed_by`, `design_claimed_at`.
       - `workflow_stages`: Seed the new `Design Completed` workflow stage (sort order 65, color `#0D9488`).
       - `job_notes`: `author_name` and `author_role` columns.
       - `job_attachments`: `caption` column.
       - All performance indexes across notifications, tickets, and chat.

8. **Vite Development "hot" File Troubleshooting**:
   - **Symptom**: Console error on live site: `Access to fetch at 'http://[::1]:5173/@vite/client' from origin 'https://...' has been blocked by CORS policy: Permission was denied for this request to access the loopback address space.`
   - **Cause**: The Vite development server marker file `public_html/hot` was copied from local development. When present, Laravel's `@vite` directive assumes local dev HMR is running.
   - **Solution**: Delete the file named `hot` in `public_html/`. The updated `index.php` in `deploy_shared_hosting/public_html` also automatically deletes this file upon the first request.

---

## 9. Shared Hosting Performance Checklist (OPcache & Compression)

To achieve near-instant localhost speeds on shared hosting / cPanel:

1. **Enable PHP OPcache**:
   - Go to cPanel -> **Select PHP Version** -> **Extensions**.
   - Ensure `opcache` is checked.
   - Recommended `php.ini` directives:
     ```ini
     opcache.enable=1
     opcache.memory_consumption=128
     opcache.interned_strings_buffer=8
     opcache.max_accelerated_files=10000
     opcache.revalidate_freq=2
     ```
2. **Verify Apache Compression & Caching (`.htaccess`)**:
   - Both `public_html/.htaccess` and `public/.htaccess` include Gzip `mod_deflate` rules (~70% payload size reduction) and 1-year browser cache headers for Vite hashed bundles (`/build/assets/*`).
3. **Database Indexing**:
   - Run migrations or execute `2026_10_08_080000_add_performance_indexes_to_key_tables` to index `job_tickets`, `app_notifications`, `chat_messages`, and `job_notes`.
