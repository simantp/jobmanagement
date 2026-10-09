<?php

namespace App\Services;

use App\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class TravelTimeService
{
    /**
     * Default fallback office coordinates (74A Belmore Rd, Riverwood NSW 2210, Australia).
     */
    public const DEFAULT_OFFICE_COORDS = [
        'lat' => -33.9521109,
        'lon' => 151.0522176,
        'display_name' => '74A Belmore Rd, Riverwood NSW 2210, Australia',
    ];

    /**
     * Get the configured or cached office headquarter address.
     */
    public static function getOfficeAddress(): string
    {
        $company = Cache::get('hs_company_settings', SettingsController::DEFAULT_COMPANY);
        if (! empty($company['address'])) {
            return (string) $company['address'];
        }

        return (string) config('app.office_address', env('OFFICE_HEADQUARTER_ADDRESS', '74A Belmore Rd, Riverwood NSW 2210, Australia'));
    }

    /**
     * Calculate driving and walking travel time and distance between origin and destination.
     *
     * @return array<string, mixed>
     */
    public function calculate(string $destination, ?string $origin = null): array
    {
        $originAddress = trim($origin ?: self::getOfficeAddress());
        $destinationAddress = trim($destination);

        if (empty($destinationAddress)) {
            return [
                'success' => false,
                'message' => 'Destination site address is required.',
                'office_address' => $originAddress,
            ];
        }

        // 1. Geocode origin
        $originGeo = $this->geocodeAddress($originAddress, true);
        if (! $originGeo) {
            return [
                'success' => false,
                'message' => "Unable to locate origin office address: '{$originAddress}'. Please provide a valid street address.",
                'office_address' => $originAddress,
            ];
        }

        // 2. Geocode destination
        $destinationGeo = $this->geocodeAddress($destinationAddress, false);
        if (! $destinationGeo) {
            return [
                'success' => false,
                'message' => "Could not locate customer site address: '{$destinationAddress}'. Please verify or enter a specific street, suburb, or postal code.",
                'office_address' => $originAddress,
                'origin' => [
                    'address' => $originAddress,
                    'lat' => $originGeo['lat'],
                    'lon' => $originGeo['lon'],
                    'display_name' => $originGeo['display_name'],
                ],
            ];
        }

        // 3. Compute crow-flies (Haversine) distance
        $haversineKm = $this->haversineGreatCircleDistance(
            $originGeo['lat'],
            $originGeo['lon'],
            $destinationGeo['lat'],
            $destinationGeo['lon']
        );

        // 4. Calculate Driving Route via OSRM
        $drivingData = $this->fetchDrivingRoute(
            $originGeo['lon'],
            $originGeo['lat'],
            $destinationGeo['lon'],
            $destinationGeo['lat'],
            $haversineKm
        );

        // 5. Calculate Walking Route via OSM Routed Foot / fallback
        $walkingData = $this->fetchWalkingRoute(
            $originGeo['lon'],
            $originGeo['lat'],
            $destinationGeo['lon'],
            $destinationGeo['lat'],
            $drivingData['distance_meters'] ?? ($haversineKm * 1000 * 1.25)
        );

        // 6. Navigation links
        $googleDrivingUrl = 'https://www.google.com/maps/dir/?api=1&origin='
            .urlencode($originAddress).'&destination='.urlencode($destinationAddress).'&travelmode=driving';
        $googleWalkingUrl = 'https://www.google.com/maps/dir/?api=1&origin='
            .urlencode($originAddress).'&destination='.urlencode($destinationAddress).'&travelmode=walking';

        return [
            'success' => true,
            'office_address' => $originAddress,
            'origin' => [
                'address' => $originAddress,
                'lat' => $originGeo['lat'],
                'lon' => $originGeo['lon'],
                'display_name' => $originGeo['display_name'],
            ],
            'destination' => [
                'address' => $destinationAddress,
                'lat' => $destinationGeo['lat'],
                'lon' => $destinationGeo['lon'],
                'display_name' => $destinationGeo['display_name'],
            ],
            'driving' => array_merge($drivingData, [
                'google_maps_url' => $googleDrivingUrl,
            ]),
            'walking' => array_merge($walkingData, [
                'google_maps_url' => $googleWalkingUrl,
            ]),
            'crow_flies_distance_km' => round($haversineKm, 2),
            'calculated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * Geocode an address to lat/lon using Nominatim and intelligent fallbacks.
     *
     * @return array{lat: float, lon: float, display_name: string}|null
     */
    public function geocodeAddress(string $address, bool $isOrigin = false): ?array
    {
        $cleanAddress = trim($address);

        // Direct coordinate input match (e.g. "-33.9521, 151.0522")
        if (preg_match('/^([-+]?\d{1,2}(?:\.\d+)?)\s*,\s*([-+]?\d{1,3}(?:\.\d+)?)$/', $cleanAddress, $matches)) {
            $lat = (float) $matches[1];
            $lon = (float) $matches[2];
            if ($lat >= -90 && $lat <= 90 && $lon >= -180 && $lon <= 180) {
                return [
                    'lat' => $lat,
                    'lon' => $lon,
                    'display_name' => "GPS Coordinates ({$lat}, {$lon})",
                ];
            }
        }

        // Fast-path for default office HQ
        if ($isOrigin && str_contains(strtolower($cleanAddress), '74a belmore rd')) {
            return self::DEFAULT_OFFICE_COORDS;
        }

        $cacheKey = 'geocode_osm_'.md5(strtolower($cleanAddress));

        return Cache::remember($cacheKey, 86400 * 7, function () use ($cleanAddress) {
            $queriesToTry = [$cleanAddress];

            // Strip suite, floor, unit, building specifications that confuse geocoders
            $stripped = preg_replace('/\b(?:suite|floor|fl|level|unit|room|rm|bldg|building|apt|apartment|lot)\s*[\w\d-]+\b/i', '', $cleanAddress);
            $stripped = trim(preg_replace('/\s+/', ' ', (string) $stripped), " ,\t\n\r\0\x0B");
            if (! empty($stripped) && $stripped !== $cleanAddress) {
                $queriesToTry[] = $stripped;
            }

            // If query has commas, try the street and city parts without secondary sub-locations
            $parts = array_map('trim', explode(',', $cleanAddress));
            if (count($parts) > 2) {
                $queriesToTry[] = $parts[0].', '.$parts[count($parts) - 1];
            }

            // Append "Australia" if not already present and looks like Australian address
            if (! preg_match('/\b(australia|nsw|vic|qld|wa|sa|tas|act|nt)\b/i', $cleanAddress)) {
                $queriesToTry[] = $cleanAddress.', Australia';
            }

            foreach ($queriesToTry as $query) {
                try {
                    $response = Http::timeout(4)
                        ->withHeaders([
                            'User-Agent' => 'HSCreationsJobManagement/1.0 (operations@hscreations.com.au)',
                            'Accept' => 'application/json',
                        ])
                        ->get('https://nominatim.openstreetmap.org/search', [
                            'q' => $query,
                            'format' => 'json',
                            'limit' => 1,
                            'addressdetails' => 1,
                        ]);

                    if ($response->successful()) {
                        $data = $response->json();
                        if (! empty($data[0]['lat']) && ! empty($data[0]['lon'])) {
                            return [
                                'lat' => (float) $data[0]['lat'],
                                'lon' => (float) $data[0]['lon'],
                                'display_name' => (string) ($data[0]['display_name'] ?? $query),
                            ];
                        }
                    }
                } catch (\Throwable $e) {
                    Log::warning('Nominatim geocode attempt failed', [
                        'query' => $query,
                        'error' => $e->getMessage(),
                    ]);
                }
            }

            return null;
        });
    }

    /**
     * Fetch real driving route from OSRM with automatic fallback.
     *
     * @return array<string, mixed>
     */
    protected function fetchDrivingRoute(float $lon1, float $lat1, float $lon2, float $lat2, float $haversineKm): array
    {
        $cacheKey = sprintf('route_osrm_drive_%.4f_%.4f_%.4f_%.4f', $lon1, $lat1, $lon2, $lat2);

        return Cache::remember($cacheKey, 86400 * 2, function () use ($lon1, $lat1, $lon2, $lat2, $haversineKm) {
            try {
                $url = "https://router.project-osrm.org/route/v1/driving/{$lon1},{$lat1};{$lon2},{$lat2}?overview=false";
                $response = Http::timeout(5)
                    ->withHeaders(['User-Agent' => 'HSCreationsJobManagement/1.0'])
                    ->get($url);

                if ($response->successful()) {
                    $data = $response->json();
                    if (($data['code'] ?? '') === 'Ok' && ! empty($data['routes'][0])) {
                        $route = $data['routes'][0];
                        $durationSec = (float) $route['duration'];
                        $distanceMeters = (float) $route['distance'];
                        $summary = $route['legs'][0]['summary'] ?? '';

                        return [
                            'duration_seconds' => round($durationSec),
                            'duration_text' => self::formatDuration($durationSec),
                            'distance_meters' => round($distanceMeters),
                            'distance_km' => round($distanceMeters / 1000, 2),
                            'distance_text' => self::formatDistance($distanceMeters),
                            'summary' => $summary ?: 'Via Road Network',
                            'is_estimated' => false,
                        ];
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('OSRM driving route failed, using standard road network formula', [
                    'error' => $e->getMessage(),
                ]);
            }

            // Fallback estimation using road circuity multiplier (1.35x crow-flies) at 42 km/h average suburban speed
            $estRoadKm = max(0.5, $haversineKm * 1.35);
            $estMeters = $estRoadKm * 1000;
            $estSpeedKmh = 42.0;
            $estDurationSec = ($estRoadKm / $estSpeedKmh) * 3600;

            return [
                'duration_seconds' => round($estDurationSec),
                'duration_text' => self::formatDuration($estDurationSec),
                'distance_meters' => round($estMeters),
                'distance_km' => round($estRoadKm, 2),
                'distance_text' => self::formatDistance($estMeters),
                'summary' => 'Estimated suburban road route',
                'is_estimated' => true,
            ];
        });
    }

    /**
     * Fetch real walking route from OSM Foot router with automatic fallback.
     *
     * @return array<string, mixed>
     */
    protected function fetchWalkingRoute(float $lon1, float $lat1, float $lon2, float $lat2, float $approxRoadMeters): array
    {
        $cacheKey = sprintf('route_osm_walk_%.4f_%.4f_%.4f_%.4f', $lon1, $lat1, $lon2, $lat2);

        return Cache::remember($cacheKey, 86400 * 2, function () use ($lon1, $lat1, $lon2, $lat2, $approxRoadMeters) {
            try {
                $url = "https://routing.openstreetmap.de/routed-foot/route/v1/foot/{$lon1},{$lat1};{$lon2},{$lat2}?overview=false";
                $response = Http::timeout(5)
                    ->withHeaders(['User-Agent' => 'HSCreationsJobManagement/1.0'])
                    ->get($url);

                if ($response->successful()) {
                    $data = $response->json();
                    if (($data['code'] ?? '') === 'Ok' && ! empty($data['routes'][0])) {
                        $route = $data['routes'][0];
                        $durationSec = (float) $route['duration'];
                        $distanceMeters = (float) $route['distance'];

                        return [
                            'duration_seconds' => round($durationSec),
                            'duration_text' => self::formatDuration($durationSec),
                            'distance_meters' => round($distanceMeters),
                            'distance_km' => round($distanceMeters / 1000, 2),
                            'distance_text' => self::formatDistance($distanceMeters),
                            'summary' => 'Via Pedestrian Pathways',
                            'is_estimated' => false,
                        ];
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('OSM walking route failed, using standard pedestrian formula', [
                    'error' => $e->getMessage(),
                ]);
            }

            // Pedestrian standard walking speed: 4.8 km/h = 1.333 m/s
            $walkMeters = max(200, $approxRoadMeters * 0.95);
            $walkSpeedMps = 1.333;
            $durationSec = $walkMeters / $walkSpeedMps;

            return [
                'duration_seconds' => round($durationSec),
                'duration_text' => self::formatDuration($durationSec),
                'distance_meters' => round($walkMeters),
                'distance_km' => round($walkMeters / 1000, 2),
                'distance_text' => self::formatDistance($walkMeters),
                'summary' => 'Estimated pedestrian walkway route',
                'is_estimated' => true,
            ];
        });
    }

    /**
     * Compute Great Circle (Haversine) distance between two points in kilometers.
     */
    public function haversineGreatCircleDistance(float $lat1, float $lon1, float $lat2, float $lon2): float
    {
        $earthRadiusKm = 6371.0;

        $dLat = deg2rad($lat2 - $lat1);
        $dLon = deg2rad($lon2 - $lon1);

        $a = sin($dLat / 2) * sin($dLat / 2) +
            cos(deg2rad($lat1)) * cos(deg2rad($lat2)) *
            sin($dLon / 2) * sin($dLon / 2);

        $c = 2 * atan2(sqrt($a), sqrt(1 - $a));

        return $earthRadiusKm * $c;
    }

    /**
     * Format duration seconds into human-readable text.
     */
    public static function formatDuration(float $seconds): string
    {
        $seconds = max(0, $seconds);
        if ($seconds < 60) {
            return '< 1 min';
        }

        $totalMinutes = (int) round($seconds / 60);
        if ($totalMinutes < 60) {
            return "{$totalMinutes} min".($totalMinutes === 1 ? '' : 's');
        }

        $hours = (int) floor($totalMinutes / 60);
        $remainingMinutes = $totalMinutes % 60;

        if ($remainingMinutes === 0) {
            return "{$hours} hr".($hours === 1 ? '' : 's');
        }

        return "{$hours} hr".($hours === 1 ? '' : 's')." {$remainingMinutes} min".($remainingMinutes === 1 ? '' : 's');
    }

    /**
     * Format distance in meters to readable text (meters or kilometers).
     */
    public static function formatDistance(float $meters): string
    {
        $meters = max(0, $meters);
        if ($meters < 1000) {
            return round($meters).' m';
        }

        $km = round($meters / 1000, 1);

        return "{$km} km";
    }
}
