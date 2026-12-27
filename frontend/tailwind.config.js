/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      colors: {
        base:     'rgb(var(--rgb-bg) / <alpha-value>)',
        surface:  'rgb(var(--rgb-surface) / <alpha-value>)',
        surface2: 'rgb(var(--rgb-surface2) / <alpha-value>)',
        line:     'rgb(var(--rgb-line) / <alpha-value>)',
        ink:      'rgb(var(--rgb-ink) / <alpha-value>)',
        muted:    'rgb(var(--rgb-muted) / <alpha-value>)',
        primary:  'rgb(var(--rgb-primary) / <alpha-value>)',
        accent:   'rgb(var(--rgb-accent) / <alpha-value>)',
        /* legacy brand names now resolve to aurora tokens */
        synapse: {
          DEFAULT: 'rgb(var(--rgb-primary) / <alpha-value>)',
          300: 'rgb(var(--rgb-primary) / 0.55)',
          400: 'rgb(var(--rgb-primary) / 0.75)',
          500: 'rgb(var(--rgb-primary) / <alpha-value>)',
          600: 'rgb(var(--rgb-primary) / <alpha-value>)',
        },
        cyber: {
          DEFAULT: 'rgb(var(--rgb-accent) / <alpha-value>)',
          400: 'rgb(var(--rgb-accent) / <alpha-value>)',
          500: 'rgb(var(--rgb-accent) / 0.85)',
        },
      },
      animation: {
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'fade-in': 'fadeIn 0.35s ease-out',
      },
      keyframes: {
        fadeIn: { from: { opacity: 0 }, to: { opacity: 1 } },
      },
    },
  },
  plugins: [],
}
