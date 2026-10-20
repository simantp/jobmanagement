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

// Increase resource limits for photo uploads & report generation on shared hosting
@ini_set('upload_max_filesize', '64M');
@ini_set('post_max_size', '64M');
@ini_set('memory_limit', '256M');
@ini_set('max_execution_time', '300');

// Remove local dev 'hot' file if uploaded by mistake so production loads compiled Vite assets
if (file_exists(__DIR__.'/hot')) {
    @unlink(__DIR__.'/hot');
}

// Auto-detect Laravel core path across standard shared hosting & cPanel directory layouts
$candidatePaths = [
    __DIR__.'/../hscreations_core',                     // Subfolder in domain root (standard HS Creations deployment)
    __DIR__.'/..',                                      // Standard Laravel structure: core directly in domain root
    dirname(__DIR__, 2).'/hscreations_core',            // In /domains/hscreations_core/
    dirname(__DIR__, 3).'/hscreations_core',            // In hosting account root (/home/u.../hscreations_core/)
    __DIR__.'/../hscreations_core/hscreations_core',    // Double-nested zip extraction
    __DIR__.'/hscreations_core',                        // Inside public_html/
    __DIR__,                                            // Flat structure
];

$corePath = null;
foreach ($candidatePaths as $candidate) {
    if (file_exists($candidate.'/vendor/autoload.php') && file_exists($candidate.'/bootstrap/app.php')) {
        $corePath = realpath($candidate) ?: $candidate;
        break;
    }
}

if (! $corePath) {
    http_response_code(500);
    header('Content-Type: text/plain; charset=utf-8');
    echo "HS CREATIONS SETUP ERROR:\n";
    echo "Could not locate Laravel core with 'vendor/autoload.php' and 'bootstrap/app.php'.\n\n";
    echo 'Current public_html directory: '.__DIR__."\n\n";
    echo "Checked candidate locations:\n";
    foreach ($candidatePaths as $candidate) {
        $exists = file_exists($candidate);
        $status = $exists ? (is_dir($candidate) ? 'Directory exists (missing vendor/autoload.php or bootstrap/app.php)' : 'Is a file') : 'Directory not found';
        echo " - $candidate\n   -> Status: $status\n";
    }

    $parentDir = dirname(__DIR__);
    echo "\nFiles in domain root ($parentDir):\n";
    $parentFiles = @scandir($parentDir);
    if ($parentFiles) {
        foreach ($parentFiles as $f) {
            if ($f !== '.' && $f !== '..') {
                $isD = is_dir($parentDir.'/'.$f) ? '[DIR] ' : '      ';
                echo "   $isD $f\n";
            }
        }
    }

    echo "\nRemedy:\n";
    echo "1. If your Laravel files are inside 'hscreations_core', make sure the folder is placed in either:\n";
    echo "   - $parentDir/hscreations_core/  (domain directory)\n";
    echo '   - '.dirname(__DIR__, 2)."/hscreations_core/  (domains directory)\n";
    echo '   - '.dirname(__DIR__, 3)."/hscreations_core/  (account root)\n";
    echo "2. If you uploaded the Laravel core directly into the domain directory ($parentDir), ensure the 'vendor' folder is uploaded completely.\n";
    exit(1);
}

if (file_exists($corePath.'/public/hot')) {
    @unlink($corePath.'/public/hot');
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
