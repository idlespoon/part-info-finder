import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: {
          50: '#f4f7fb',
          800: '#0b1f3a',
          900: '#071526',
        },
        teal: {
          600: '#0f766e',
          700: '#0d5f59',
        },
      },
    },
  },
  plugins: [],
};

export default config;
