/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#018AAE',
          hover: '#007595',
          light: '#0DAFD5',
          dark: '#015F78',
          50: '#F0FBFC',
          100: '#CEF5FA'
        },
        secondary: {
          DEFAULT: '#0B2545',
          dark: '#061629',
          light: '#133D6E'
        }
      }
    }
  },
  plugins: []
};
