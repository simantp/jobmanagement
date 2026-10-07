<?php
/**
 * HS Creations - Shared Hosting File Permissions Fixer
 * Upload this file to your public_html/ or public_html/jobs/ folder and run it in browser:
 * https://jobs.hscreations.com.au/fix-permissions.php
 *
 * It recurses through hscreations_core and resets:
 * - All folders to 0755
 * - All files to 0644
 * - storage/ and bootstrap/cache/ to 0775
 */

header('Content-Type: text/plain; charset=utf-8');

$candidatePaths = [
    __DIR__ . '/../hscreations_core',
    __DIR__ . '/../../hscreations_core',
    '/home7/hscreati/public_html/hscreations_core',
    '/home7/hscreati/hscreations_core',
];

$targetCore = null;
foreach ($candidatePaths as $path) {
    if (is_dir($path)) {
        $targetCore = realpath($path);
        break;
    }
}

if (!$targetCore) {
    echo "ERROR: Could not locate 'hscreations_core' directory.\n";
    echo "Checked:\n" . implode("\n", $candidatePaths) . "\n";
    exit(1);
}

echo "Found hscreations_core at: $targetCore\n";
echo "Applying permissions (Folders: 0755, Files: 0644)...\n\n";

$dirCount = 0;
$fileCount = 0;
$failedCount = 0;

$iterator = new RecursiveIteratorIterator(
    new RecursiveDirectoryIterator($targetCore, RecursiveDirectoryIterator::SKIP_DOTS),
    RecursiveIteratorIterator::SELF_FIRST
);

foreach ($iterator as $item) {
    $path = $item->getPathname();
    if ($item->isDir()) {
        if (@chmod($path, 0755)) {
            $dirCount++;
        } else {
            $failedCount++;
            echo "Failed chmod 0755 on dir: $path\n";
        }
    } else {
        if (@chmod($path, 0644)) {
            $fileCount++;
        } else {
            $failedCount++;
            echo "Failed chmod 0644 on file: $path\n";
        }
    }
}

// Special permissions for storage and bootstrap/cache
$writableDirs = [
    $targetCore . '/storage',
    $targetCore . '/storage/app',
    $targetCore . '/storage/framework',
    $targetCore . '/storage/framework/cache',
    $targetCore . '/storage/framework/sessions',
    $targetCore . '/storage/framework/views',
    $targetCore . '/storage/logs',
    $targetCore . '/bootstrap/cache',
];

foreach ($writableDirs as $wDir) {
    if (is_dir($wDir)) {
        @chmod($wDir, 0775);
    }
}

echo "COMPLETED!\n";
echo "Directories updated: $dirCount\n";
echo "Files updated: $fileCount\n";
echo "Errors: $failedCount\n\n";
echo "Please now test your app at: https://jobs.hscreations.com.au/\n";
echo "IMPORTANT: Delete this fix-permissions.php file after running for security!\n";
