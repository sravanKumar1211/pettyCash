/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#3338A0',
          dark: '#242875',
          light: '#4E53BD',
          10: 'rgba(51, 56, 160, 0.1)',
        },
        secondary: {
          DEFAULT: '#FCC61D',
          dark: '#D1A310',
          light: '#FDD758',
          10: 'rgba(252, 198, 29, 0.1)',
        },
        appBg: '#F7F7F7',
      },
      fontFamily: {
        sans: ['Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
