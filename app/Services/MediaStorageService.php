<?php

namespace App\Services;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;

class MediaStorageService
{
    /**
     * Store an uploaded file to the 'public' disk and ensure it is also immediately
     * synced to the physical public/storage directory if not symlinked (e.g. on shared hosting).
     */
    public static function storePublicFile(UploadedFile $file, string $directory): string
    {
        // 1. Store on the standard public storage disk (storage/app/public/{directory})
        $path = $file->store($directory, 'public');

        // 2. Mirror file directly to public_path('storage/' . $path) if public/storage is a real directory
        // rather than a functional symlink.
        self::ensureMirroredToPublic($path);

        return $path;
    }

    /**
     * Mirror a stored file path to public_path('storage/...') if needed.
     */
    public static function ensureMirroredToPublic(string $path): void
    {
        try {
            $sourcePath = storage_path('app/public/'.$path);
            $targetPublicPath = public_path('storage/'.$path);

            if (! file_exists($sourcePath)) {
                return;
            }

            // If target already exists and is the identical file or symlink resolved to source, return
            if (file_exists($targetPublicPath) && realpath($targetPublicPath) === realpath($sourcePath)) {
                return;
            }

            $targetDir = dirname($targetPublicPath);
            if (! is_dir($targetDir)) {
                File::makeDirectory($targetDir, 0755, true, true);
            }

            @copy($sourcePath, $targetPublicPath);
            @chmod($targetPublicPath, 0644);
        } catch (\Throwable $e) {
            // Silently ignore mirroring errors; the storage route fallback will serve it if needed
        }
    }

    /**
     * Delete a file from both storage/app/public and public_path('storage/...').
     */
    public static function deletePublicFile(string $path): void
    {
        try {
            if (Storage::disk('public')->exists($path)) {
                Storage::disk('public')->delete($path);
            }

            $targetPublicPath = public_path('storage/'.$path);
            if (file_exists($targetPublicPath) && ! is_link(public_path('storage'))) {
                @unlink($targetPublicPath);
            }
        } catch (\Throwable $e) {
            // Ignore deletion errors
        }
    }
}
