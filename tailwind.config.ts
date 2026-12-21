import type { Config } from 'tailwindcss';

export default {
  content: ['./src/**/*.{ts,tsx,html}'],
  theme: {
    extend: {
      colors: {
        chess: {
          bg: '#262421',
          surface: '#312e2b',
          elevated: '#3c3834',
          border: '#47433e',
          text: '#f1f0ee',
          muted: '#b0aba4',
          brilliant: '#1baca6',
          great: '#5c8bb0',
          best: '#96bc4b',
          book: '#a88865',
          good: '#81b64c',
          inaccuracy: '#f7c631',
          mistake: '#e6912c',
          miss: '#ff7769',
          blunder: '#ca3431',
          accent: '#81b64c',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['JetBrains Mono', 'Fira Code', 'Consolas', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
