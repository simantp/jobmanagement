<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Web Push / VAPID Configuration
    |--------------------------------------------------------------------------
    |
    | Used for sending real-time Web Push notifications to installed PWAs
    | and mobile browsers for alerts and team chat messages.
    |
    */

    'vapid' => [
        'subject' => env('VAPID_SUBJECT', 'mailto:admin@hscreations.com.au'),
        'public_key' => env('VAPID_PUBLIC_KEY', 'BPEurEkV0ZuShQ9CcZtpAWm4j0Omq2R0UaTjBa5JRaSlA95L4YbilyJ8QBjZZZ23wMlG0vF2xEAz0kg1f8czWp4'),
        'private_key' => env('VAPID_PRIVATE_KEY', 'M3r3Z3bayvMRkuxVqly7KaaYPCkj5INtqGfN4f6XlFs'),
    ],
];
