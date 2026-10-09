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
   - If importing via **phpMyAdmin**, use [fix_missing_tables.sql](file:///d:/jobmanagement/deploy_shared_hosting/fix_missing_tables.sql) or [hscreations_schema_and_data.sql](file:///d:/jobmanagement/deploy_shared_hosting/hscreations_schema_and_data.sql).
   - Ensure foreign keys checks are disabled during import with `SET FOREIGN_KEY_CHECKS=0;`.
   - Never use `timestamp NULL DEFAULT NULL not null` in MySQL 8 / MariaDB as it triggers error `#1067 - Invalid default value for 'sent_at'`.
3. **One-Time Web Setup Helper**:
   - Access `http://jobs.hscreations.com.au/shared-hosting-setup?key=YOUR_APP_KEY`.
   - The setup endpoint runs migrations directly through Laravel's core `Migrator` service without invoking Termwind or requiring the PHP `dom` extension.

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
