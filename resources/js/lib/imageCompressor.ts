/**
 * Client-Side Image Compressor for Mobile Camera & Gallery Uploads
 * 
 * Prevents HTTP 413 (Content Too Large) errors by resizing and compressing
 * oversized camera snapshots on the client device before network transmission,
 * while preserving high visual fidelity for signage, dimensions, and site photos.
 */

export interface ImageCompressOptions {
    /** Maximum width in pixels. Default: 2560 (QHD/2.5K ensures crisp text & details) */
    maxWidth?: number;
    /** Maximum height in pixels. Default: 2560 */
    maxHeight?: number;
    /** Output JPEG quality between 0.1 and 1.0. Default: 0.85 */
    quality?: number;
    /** Size threshold in bytes below which compression is skipped. Default: 1.2MB (1,258,291 bytes) */
    thresholdBytes?: number;
}

const DEFAULT_OPTIONS: Required<ImageCompressOptions> = {
    maxWidth: 2560,
    maxHeight: 2560,
    quality: 0.85,
    thresholdBytes: 1.2 * 1024 * 1024, // 1.2 MB
};

/**
 * Compresses an image file if it exceeds the size threshold or max dimensions.
 * Always resolves to a File (either the compressed one, or the original if not eligible/errored).
 */
export async function compressImage(
    file: File,
    customOptions?: ImageCompressOptions
): Promise<File> {
    const options = { ...DEFAULT_OPTIONS, ...customOptions };

    // Only process standard raster images
    if (!file || !file.type || !file.type.startsWith('image/')) {
        return file;
    }

    // Skip vector SVGs and animated GIFs
    if (file.type === 'image/svg+xml' || file.type === 'image/gif') {
        return file;
    }

    // If file is already below threshold, keep original without re-encoding
    if (file.size <= options.thresholdBytes) {
        return file;
    }

    return new Promise<File>((resolve) => {
        const objectUrl = URL.createObjectURL(file);
        const img = new Image();

        // Ensure cross-origin safety if needed
        img.crossOrigin = 'anonymous';

        const cleanup = () => {
            try {
                URL.revokeObjectURL(objectUrl);
            } catch {
                // Ignore cleanup error
            }
        };

        img.onload = () => {
            try {
                let { naturalWidth: width, naturalHeight: height } = img;

                if (!width || !height) {
                    cleanup();
                    resolve(file);
                    return;
                }

                // Calculate scaled dimensions while preserving aspect ratio
                if (width > options.maxWidth || height > options.maxHeight) {
                    if (width / height > options.maxWidth / options.maxHeight) {
                        height = Math.round((height * options.maxWidth) / width);
                        width = options.maxWidth;
                    } else {
                        width = Math.round((width * options.maxHeight) / height);
                        height = options.maxHeight;
                    }
                }

                const canvas = document.createElement('canvas');
                canvas.width = width;
                canvas.height = height;

                const ctx = canvas.getContext('2d', { alpha: false });
                if (!ctx) {
                    cleanup();
                    resolve(file);
                    return;
                }

                // High-quality image downsampling
                ctx.imageSmoothingEnabled = true;
                ctx.imageSmoothingQuality = 'high';

                // Fill background white in case of transparent PNG converted to JPEG
                ctx.fillStyle = '#FFFFFF';
                ctx.fillRect(0, 0, width, height);

                ctx.drawImage(img, 0, 0, width, height);

                canvas.toBlob(
                    (blob) => {
                        cleanup();
                        if (!blob || blob.size >= file.size) {
                            // If compression didn't reduce size, stick to original
                            resolve(file);
                            return;
                        }

                        // Build a clean JPEG file name preserving base name
                        const baseName = file.name.substring(0, file.name.lastIndexOf('.')) || file.name;
                        const newFileName = `${baseName}.jpg`;

                        const compressedFile = new File([blob], newFileName, {
                            type: 'image/jpeg',
                            lastModified: Date.now(),
                        });

                        resolve(compressedFile);
                    },
                    'image/jpeg',
                    options.quality
                );
            } catch (err) {
                console.warn('[ImageCompressor] Canvas compression failed, falling back to original:', err);
                cleanup();
                resolve(file);
            }
        };

        img.onerror = (err) => {
            console.warn('[ImageCompressor] Image load failed, falling back to original:', err);
            cleanup();
            resolve(file);
        };

        img.src = objectUrl;
    });
}

/**
 * Compresses an array of files concurrently with optional progress feedback.
 */
export async function compressImages(
    files: File[],
    options?: ImageCompressOptions,
    onProgress?: (completed: number, total: number) => void
): Promise<File[]> {
    if (!files || files.length === 0) return [];

    let completed = 0;
    const total = files.length;

    const promises = files.map(async (file) => {
        const compressed = await compressImage(file, options);
        completed++;
        if (onProgress) {
            onProgress(completed, total);
        }
        return compressed;
    });

    return Promise.all(promises);
}
