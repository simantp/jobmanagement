<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SmsBroadcastService
{
    /**
     * SMS Broadcast Advanced API Endpoint.
     */
    public const API_ENDPOINT = 'https://www.smsbroadcast.com.au/api-adv.php';

    /**
     * Check if SMS Broadcast credentials have been configured.
     */
    public function isConfigured(): bool
    {
        $credentials = $this->getCredentials();

        return ! empty($credentials['username']) && ! empty($credentials['password']);
    }

    /**
     * Retrieve SMS Broadcast credentials from Cache (admin settings) or config.
     *
     * @return array{username: string, password: string, from: string}
     */
    public function getCredentials(): array
    {
        $cached = Cache::get('hs_smsbroadcast_settings', []);

        $username = trim((string) ($cached['username'] ?? config('services.smsbroadcast.username') ?? env('SMSBROADCAST_USERNAME', '')));
        $password = trim((string) ($cached['password'] ?? config('services.smsbroadcast.password') ?? env('SMSBROADCAST_PASSWORD', '')));
        $from = trim((string) ($cached['from'] ?? config('services.smsbroadcast.from') ?? env('SMSBROADCAST_FROM', 'HSCreations')));

        return [
            'username' => $username,
            'password' => $password,
            'from' => ! empty($from) ? substr(preg_replace('/[^a-zA-Z0-9]/', '', $from), 0, 11) : 'HSCreations',
        ];
    }

    /**
     * Normalize an Australian or international mobile number into standard digits format.
     */
    public function normalizePhoneNumber(?string $phone): ?string
    {
        if (empty($phone)) {
            return null;
        }

        // Remove all spaces, hyphens, brackets, dots
        $cleaned = preg_replace('/[^\d+]/', '', trim($phone));

        // Convert +614XXXXXXXX to 04XXXXXXXX
        if (preg_match('/^\+?61(4\d{8})$/', $cleaned, $matches)) {
            return '0'.$matches[1];
        }

        // Standard Australian mobile (04XXXXXXXX)
        if (preg_match('/^0(4\d{8})$/', $cleaned)) {
            return $cleaned;
        }

        // If only digits without leading zero: 4XXXXXXXX -> 04XXXXXXXX
        if (preg_match('/^(4\d{8})$/', $cleaned)) {
            return '0'.$cleaned;
        }

        // Fallback: return cleaned digits
        return ltrim($cleaned, '+');
    }

    /**
     * Send an SMS message via SMS Broadcast.
     *
     * @return array{
     *     success: bool,
     *     status: string,
     *     number: string,
     *     reference: ?string,
     *     raw_response: ?string,
     *     error: ?string,
     *     message: string
     * }
     */
    public function send(string $to, string $message, ?string $ref = null, ?string $from = null): array
    {
        $normalizedNumber = $this->normalizePhoneNumber($to);

        if (empty($normalizedNumber)) {
            return [
                'success' => false,
                'status' => 'failed',
                'number' => $to,
                'reference' => $ref,
                'raw_response' => null,
                'error' => "Invalid destination phone number: '{$to}'. A valid Australian mobile number (e.g. 0400 000 000) is required.",
                'message' => 'Invalid phone number format.',
            ];
        }

        $credentials = $this->getCredentials();

        if (empty($credentials['username']) || empty($credentials['password'])) {
            return [
                'success' => false,
                'status' => 'failed',
                'number' => $normalizedNumber,
                'reference' => $ref,
                'raw_response' => null,
                'error' => 'SMS Broadcast is not configured. Please add SMSBROADCAST_USERNAME and SMSBROADCAST_PASSWORD in Settings or .env.',
                'message' => 'SMS gateway credentials missing.',
            ];
        }

        $senderId = $from ?: $credentials['from'];
        $cleanSenderId = ! empty($senderId) ? substr(preg_replace('/[^a-zA-Z0-9]/', '', $senderId), 0, 11) : 'HSCreations';

        try {
            // SMS Broadcast expects POST parameters
            $response = Http::asForm()
                ->timeout(15)
                ->post(self::API_ENDPOINT, [
                    'username' => $credentials['username'],
                    'password' => $credentials['password'],
                    'to' => $normalizedNumber,
                    'from' => $cleanSenderId,
                    'message' => $message,
                    'ref' => $ref ? substr($ref, 0, 20) : null,
                    'maxsplit' => 5,
                ]);

            $rawBody = trim($response->body());

            Log::info('SMS Broadcast API response received', [
                'to' => $normalizedNumber,
                'ref' => $ref,
                'response' => $rawBody,
            ]);

            return $this->parseResponse($rawBody, $normalizedNumber, $ref);
        } catch (\Throwable $e) {
            Log::error('SMS Broadcast connection failed', [
                'error' => $e->getMessage(),
                'to' => $normalizedNumber,
                'ref' => $ref,
            ]);

            return [
                'success' => false,
                'status' => 'error',
                'number' => $normalizedNumber,
                'reference' => $ref,
                'raw_response' => null,
                'error' => 'Failed to connect to SMS Broadcast gateway: '.$e->getMessage(),
                'message' => 'SMS connection error.',
            ];
        }
    }

    /**
     * Parse SMS Broadcast gateway response.
     * Response formats:
     * OK:<number>:<ref>
     * BAD:<number>:<reason>
     * ERROR:<details>
     *
     * @return array{
     *     success: bool,
     *     status: string,
     *     number: string,
     *     reference: ?string,
     *     raw_response: string,
     *     error: ?string,
     *     message: string
     * }
     */
    protected function parseResponse(string $rawResponse, string $number, ?string $ref): array
    {
        $lines = explode("\n", $rawResponse);
        $firstLine = trim($lines[0] ?? '');
        $parts = explode(':', $firstLine);

        $statusKey = strtoupper(trim($parts[0] ?? ''));

        if ($statusKey === 'OK') {
            $msgNumber = trim($parts[1] ?? $number);
            $msgRef = trim($parts[2] ?? ($ref ?? ''));

            return [
                'success' => true,
                'status' => 'sent',
                'number' => $msgNumber,
                'reference' => $msgRef ?: $ref,
                'raw_response' => $rawResponse,
                'error' => null,
                'message' => 'SMS dispatched successfully via SMS Broadcast.',
            ];
        }

        if ($statusKey === 'BAD') {
            $reason = trim($parts[2] ?? ($parts[1] ?? 'Message rejected by gateway'));

            return [
                'success' => false,
                'status' => 'rejected',
                'number' => $number,
                'reference' => $ref,
                'raw_response' => $rawResponse,
                'error' => "SMS rejected by gateway: {$reason}",
                'message' => "Gateway rejected SMS: {$reason}",
            ];
        }

        if ($statusKey === 'ERROR') {
            $details = trim($parts[1] ?? 'Gateway error occurred');

            return [
                'success' => false,
                'status' => 'error',
                'number' => $number,
                'reference' => $ref,
                'raw_response' => $rawResponse,
                'error' => "SMS Broadcast Error: {$details}",
                'message' => "SMS Broadcast Error: {$details}",
            ];
        }

        // If unknown response
        return [
            'success' => false,
            'status' => 'unknown',
            'number' => $number,
            'reference' => $ref,
            'raw_response' => $rawResponse,
            'error' => "Unexpected response from SMS gateway: {$rawResponse}",
            'message' => 'Unexpected gateway response.',
        ];
    }
}
