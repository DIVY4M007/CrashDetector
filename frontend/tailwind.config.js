/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cg: {
          bg: '#0A0A0A',
          surface: '#121212',
          card: '#1A1A1A',
          primary: '#007AFF',
          danger: '#FF3B30',
          warning: '#FF9500',
          success: '#34C759',
          border: 'rgba(255,255,255,0.1)',
        }
      },
      fontFamily: {
        heading: ['Outfit', 'sans-serif'],
        body: ['Manrope', 'sans-serif'],
      },
      borderRadius: {
        '4xl': '2rem',
      }
    },
  },
  plugins: [],
}
