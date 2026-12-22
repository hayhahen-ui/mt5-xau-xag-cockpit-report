/** @type {import('tailwindcss').Config} */
const config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-jetbrains-mono)', 'ui-monospace', 'monospace'],
      },
      colors: {
        terminal: {
          bg: '#080B10',
          panel: '#0E131B',
          elevated: '#131A24',
          border: '#1C2636',
          'border-strong': '#273549',
          muted: '#64748B',
        },
        gold: {
          400: '#F5C451',
          500: '#EAB308',
        },
        silver: {
          300: '#CBD5E1',
          400: '#94A3B8',
        },
      },
    },
  },
  plugins: [],
};

export default config;
