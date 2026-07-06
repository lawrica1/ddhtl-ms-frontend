/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Cameroon flag colours
        primary: {
          50:  '#f0fdf6',
          100: '#dcfceb',
          200: '#b8f5d4',
          500: '#00B050',
          600: '#009A44',
          700: '#007A5E',
          800: '#006B3F',
          900: '#005730',
          DEFAULT: '#007A5E',
        },
        cmr: {
          green:  '#007A5E',
          red:    '#CE1126',
          yellow: '#FCD116',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      minHeight: {
        screen: '100dvh',
      },
    },
  },
  plugins: [],
};
