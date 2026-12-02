/** @type {import('tailwindcss').Config} */

// Semantic colours only: the values live in app/global.css (light + dark).
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ['./app/**/*.{js,jsx,ts,tsx}', './components/**/*.{js,jsx,ts,tsx}', './screens/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  // Follows the system by default; 'class' also allows an in-app override
  // later via NativeWind's colorScheme.set('light' | 'dark' | 'system').
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        canvas: token('canvas'),
        surface: { DEFAULT: token('surface'), 2: token('surface-2') },
        // Full colour with built-in alpha (hairline), so no opacity modifier.
        border: 'var(--border)',
        foreground: token('foreground'),
        muted: token('muted'),
        subtle: token('subtle'),
        primary: { DEFAULT: token('primary'), foreground: token('primary-foreground'), soft: token('primary-soft') },
        success: token('success'),
        warn: { DEFAULT: token('warn'), soft: token('warn-soft') },
        danger: token('danger'),
        cta: { DEFAULT: token('cta-bg'), foreground: token('cta-fg') },
      },
    },
  },
  plugins: [],
};
