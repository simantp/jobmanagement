<?php

use Illuminate\Foundation\Application;
use Illuminate\Http\Request;

define('LARAVEL_START', microtime(true));

// --------------------------------------------------------------------------
// HS Creations - Shared Hosting Entry Point
// --------------------------------------------------------------------------
// On shared hosting, your core Laravel files are uploaded into 'hscreations_core'
// placed ONE level above public_html.
//
// If you named your folder differently (e.g. 'laravel_app'), change 'hscreations_core' below.
// --------------------------------------------------------------------------

ini_set('display_errors', '1');
ini_set('display_startup_errors', '1');
error_reporting(E_ALL);

$corePath = __DIR__.'/../hscreations_core';

if (! file_exists($corePath.'/vendor/autoload.php')) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "HS CREATIONS SETUP ERROR:\n";
    echo "Could not find 'vendor/autoload.php' in '$corePath'.\n";
    echo "Please ensure the folder 'hscreations_core' is uploaded to the root of your hosting account (one level above public_html).\n";
    exit(1);
}

// Check for maintenance mode
if (file_exists($maintenance = $corePath.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register Composer Autoloader
require $corePath.'/vendor/autoload.php';

// Automatically ensure critical storage and cache directories exist on shared hosting
$requiredDirs = [
    $corePath.'/storage/framework/views',
    $corePath.'/storage/framework/sessions',
    $corePath.'/storage/framework/cache/data',
    $corePath.'/storage/app/public',
    $corePath.'/storage/logs',
    $corePath.'/bootstrap/cache',
];

foreach ($requiredDirs as $dir) {
    if (! is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }
}

// Bootstrap Laravel Application
try {
    /** @var Application $app */
    $app = require_once $corePath.'/bootstrap/app.php';

    // Bind correct public_path for shared hosting structure
    $app->usePublicPath(__DIR__);

    // Handle Incoming Web Request
    $app->handleRequest(Request::capture());
} catch (Throwable $e) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "HS CREATIONS FATAL ERROR:\n";
    echo $e->getMessage()."\n\n";
    echo 'File: '.$e->getFile().':'.$e->getLine()."\n\n";
    echo "Stack Trace:\n".$e->getTraceAsString()."\n";
    exit(1);
}
