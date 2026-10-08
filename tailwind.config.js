import defaultTheme from 'tailwindcss/defaultTheme';
import forms from '@tailwindcss/forms';

/** @type {import('tailwindcss').Config} */
export default {
    darkMode: 'class',
    content: [
        './vendor/laravel/framework/src/Illuminate/Pagination/resources/views/*.blade.php',
        './storage/framework/views/*.php',
        './resources/views/**/*.blade.php',
        './resources/js/**/*.tsx',
        './resources/js/**/*.ts',
    ],

    theme: {
        extend: {
            fontFamily: {
                sans: ['Inter', 'Plus Jakarta Sans', ...defaultTheme.fontFamily.sans],
            },
            colors: {
                border: 'hsl(var(--border))',
                input: 'hsl(var(--input))',
                ring: 'hsl(var(--ring))',
                background: 'hsl(var(--background))',
                foreground: 'hsl(var(--foreground))',
                primary: {
                    DEFAULT: 'hsl(var(--primary))',
                    foreground: 'hsl(var(--primary-foreground))',
                },
                secondary: {
                    DEFAULT: 'hsl(var(--secondary))',
                    foreground: 'hsl(var(--secondary-foreground))',
                },
                destructive: {
                    DEFAULT: 'hsl(var(--destructive))',
                    foreground: 'hsl(var(--destructive-foreground))',
                },
                muted: {
                    DEFAULT: 'hsl(var(--muted))',
                    foreground: 'hsl(var(--muted-foreground))',
                },
                accent: {
                    DEFAULT: 'hsl(var(--accent))',
                    foreground: 'hsl(var(--accent-foreground))',
                },
                popover: {
                    DEFAULT: 'hsl(var(--popover))',
                    foreground: 'hsl(var(--popover-foreground))',
                },
                card: {
                    DEFAULT: 'hsl(var(--card))',
                    foreground: 'hsl(var(--card-foreground))',
                },
                /* HS Creations 4-Color Brand Palette: Dynamic CSS variables with default fallbacks */
                brand: {
                    midnight: 'var(--brand-midnight, #010736)',
                    navy: {
                        DEFAULT: 'var(--brand-navy, #0D1C42)',
                        dark: 'var(--brand-midnight, #010736)',
                        light: 'var(--brand-blue, #22396F)',
                    },
                    blue: {
                        DEFAULT: 'var(--brand-blue, #22396F)',
                        hover: 'var(--brand-navy, #0D1C42)',
                        light: 'var(--brand-blue, #22396F)',
                    },
                    cream: {
                        DEFAULT: 'var(--brand-cream, #FCF1D0)',
                        light: 'var(--brand-cream, #FCF1D0)',
                        dark: 'var(--brand-cream, #FCF1D0)',
                    },
                    /* Aliases for backwards compatibility */
                    black: 'var(--brand-midnight, #010736)',
                    red: {
                        DEFAULT: '#22396F',
                        hover: '#0D1C42',
                        light: '#3B5998',
                    },
                    gold: {
                        DEFAULT: '#FCF1D0',
                        hover: '#F5E4B2',
                        light: '#FEFBF0',
                    },
                    seagreen: {
                        DEFAULT: '#22396F',
                        hover: '#0D1C42',
                        light: '#3B5998',
                        dark: '#0D1C42',
                    },
                    beige: {
                        DEFAULT: '#FCF1D0',
                        light: '#FEFBF0',
                        dark: '#F5E4B2',
                    },
                },
            },
            borderRadius: {
                lg: 'var(--radius)',
                md: 'calc(var(--radius) - 2px)',
                sm: 'calc(var(--radius) - 4px)',
            },
            keyframes: {
                'accordion-down': {
                    from: { height: '0' },
                    to: { height: 'var(--radix-accordion-content-height)' },
                },
                'accordion-up': {
                    from: { height: 'var(--radix-accordion-content-height)' },
                    to: { height: '0' },
                },
                pulseSlow: {
                    '0%, 100%': { opacity: '1' },
                    '50%': { opacity: '0.4' },
                },
            },
            animation: {
                'accordion-down': 'accordion-down 0.2s ease-out',
                'accordion-up': 'accordion-up 0.2s ease-out',
                'pulse-slow': 'pulseSlow 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
            },
        },
    },

    plugins: [forms],
};
