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

$corePath = __DIR__.'/../hscreations_core';

// Check for maintenance mode
if (file_exists($maintenance = $corePath.'/storage/framework/maintenance.php')) {
    require $maintenance;
}

// Register Composer Autoloader
require $corePath.'/vendor/autoload.php';

// Bootstrap Laravel Application
/** @var Application $app */
$app = require_once $corePath.'/bootstrap/app.php';

// Handle Incoming Web Request
$app->handleRequest(Request::capture());
