<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link rel="icon" type="image/png" href="/images/logo.png">
        <link rel="apple-touch-icon" href="/images/apple-touch-icon.png">
        <link rel="manifest" href="/manifest.json">

        <!-- PWA & Mobile Web App Capabilities -->
        <meta name="theme-color" content="#010736">
        <meta name="mobile-web-app-capable" content="yes">
        <meta name="application-name" content="HS Creations">
        <meta name="apple-mobile-web-app-capable" content="yes">
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
        <meta name="apple-mobile-web-app-title" content="HS Creations">

        <title inertia>HS Creations | Operations</title>

        <!-- Modern Typography -->
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800;900&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">

        @php
            $activeTheme = \Illuminate\Support\Facades\Cache::get('hs_company_theme', \App\Http\Controllers\SettingsController::DEFAULT_THEME);
            $midnight = $activeTheme['midnight'] ?? '#010736';
            $navy = $activeTheme['navy'] ?? '#0D1C42';
            $blue = $activeTheme['blue'] ?? '#22396F';
            $cream = $activeTheme['cream'] ?? '#FCF1D0';
        @endphp

        <!-- Dynamic Brand Theme Variables -->
        <style id="dynamic-brand-theme">
            :root {
                --brand-midnight: {{ $midnight }};
                --brand-navy: {{ $navy }};
                --brand-blue: {{ $blue }};
                --brand-cream: {{ $cream }};
            }
        </style>

        <script>
            // Theme initialization: Default is LIGHT for all users, including customers
            try {
                // One-time migration: reset legacy default-dark cache so all users and customers start in clean light mode
                if (localStorage.getItem('hs_theme_v2_initialized') !== 'true') {
                    localStorage.setItem('hs_theme_v2_initialized', 'true');
                    localStorage.removeItem('theme');
                }

                const theme = localStorage.getItem('theme');
                if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                } else {
                    document.documentElement.classList.remove('dark');
                }

                // Detect installed mobile PWA standalone mode for compact font sizing
                const isStandalone = window.matchMedia('(display-mode: standalone)').matches 
                    || window.navigator.standalone === true 
                    || document.referrer.includes('android-app://');
                if (isStandalone && window.innerWidth <= 768) {
                    document.documentElement.classList.add('pwa-standalone-mobile');
                }
            } catch (e) {}
        </script>

        <!-- Scripts -->
        @routes
        @viteReactRefresh
        @vite(['resources/js/app.tsx', "resources/js/Pages/{$page['component']}.tsx"])
        @inertiaHead

        <!-- Service Worker Registration for PWA Installability -->
        <script>
            if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                    navigator.serviceWorker.register('/sw.js').catch(function(err) {
                        console.warn('PWA service worker registration skipped:', err);
                    });
                });
            }
        </script>
    </head>
    <body class="font-sans antialiased bg-background text-foreground">
        @inertia
    </body>
</html>
