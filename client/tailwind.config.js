/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        pitch: {
          950: '#060c14',
          900: '#0b1420',
          800: '#132033',
          700: '#1c2f4a',
        },
        emerald: {
          450: '#10b981',
        },
      },
    },
  },
  plugins: [],
};
