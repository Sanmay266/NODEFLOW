/** @type {import('tailwindcss').Config} */
module.exports = {
    darkMode: ["class"],
    content: [
        './src/**/*.{js,jsx,ts,tsx}',
    ],
    theme: {
        extend: {
            fontFamily: {
                sans: ['Outfit', 'sans-serif'],
            },
            colors: {
                border: "hsl(var(--border))",
                input: "hsl(var(--input))",
                ring: "hsl(var(--ring))",
                background: "hsl(var(--background))",
                foreground: "hsl(var(--foreground))",
                primary: {
                    DEFAULT: "hsl(var(--primary))",
                    foreground: "hsl(var(--primary-foreground))",
                },
                secondary: {
                    DEFAULT: "hsl(var(--secondary))",
                    foreground: "hsl(var(--secondary-foreground))",
                },
                destructive: {
                    DEFAULT: "hsl(var(--destructive))",
                    foreground: "hsl(var(--destructive-foreground))",
                },
                muted: {
                    DEFAULT: "hsl(var(--muted))",
                    foreground: "hsl(var(--muted-foreground))",
                },
                accent: {
                    DEFAULT: "hsl(var(--accent))",
                    foreground: "hsl(var(--accent-foreground))",
                },
                popover: {
                    DEFAULT: "hsl(var(--popover))",
                    foreground: "hsl(var(--popover-foreground))",
                },
                card: {
                    DEFAULT: "hsl(var(--card))",
                    foreground: "hsl(var(--card-foreground))",
                },
                // Pastel Colors - Flattened for utility class generation
                'pastel-purple': {
                    DEFAULT: "hsl(var(--accent-purple))",
                    foreground: "hsl(var(--accent-purple-foreground))",
                },
                'pastel-peach': {
                    DEFAULT: "hsl(var(--accent-peach))",
                    foreground: "hsl(var(--accent-peach-foreground))",
                },
                'pastel-mint': {
                    DEFAULT: "hsl(var(--accent-mint))",
                    foreground: "hsl(var(--accent-mint-foreground))",
                },
                'pastel-blue': {
                    DEFAULT: "hsl(var(--accent-blue))",
                    foreground: "hsl(var(--accent-blue-foreground))",
                }
            },
            borderRadius: {
                lg: "var(--radius)",
                md: "calc(var(--radius) - 2px)",
                sm: "calc(var(--radius) - 4px)",
                '3xl': '1.5rem',
                '4xl': '2rem',
            },
            animation: {
                'gradient-x': 'gradient-x 15s ease infinite',
                'dash': 'dash 20s linear infinite',
                'blob': 'blob 7s infinite',
            },
            keyframes: {
                'gradient-x': {
                    '0%, 100%': {
                        'background-size': '200% 200%',
                        'background-position': 'left center'
                    },
                    '50%': {
                        'background-size': '200% 200%',
                        'background-position': 'right center'
                    },
                },
                'dash': {
                    'to': {
                        'stroke-dashoffset': '-1000'
                    }
                },
                'blob': {
                    '0%': {
                        transform: 'translate(0px, 0px) scale(1)'
                    },
                    '33%': {
                        transform: 'translate(30px, -50px) scale(1.1)'
                    },
                    '66%': {
                        transform: 'translate(-20px, 20px) scale(0.9)'
                    },
                    '100%': {
                        transform: 'translate(0px, 0px) scale(1)'
                    }
                }
            },
        },
    },
    plugins: [],
}
