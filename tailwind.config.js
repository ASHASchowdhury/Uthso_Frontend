/** @type {import('tailwindcss').Config} */
// Utsho design tokens (build prompt, Part C). Components use only these names.
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        paper: '#F4EFE6',
        card: '#FFFDF9',
        sunk: '#F8F3EA',
        ink: { DEFAULT: '#2B2520', 2: '#4D443C', muted: '#685D53', faint: '#A39684' },
        line: { DEFAULT: '#E5DCCD', strong: '#CFC3B1' },
        teal: { DEFAULT: '#2F5E5B', dark: '#244A47', tint: '#E3ECE8', soft: '#EEF4F1' },
        ochre: { DEFAULT: '#8E5420', tint: '#F5E6D2', mark: '#A86A2A' },
        moss: { DEFAULT: '#47642A', dark: '#3A5222', tint: '#E8EDD8' },
        gold: { DEFAULT: '#7A4E0A', tint: '#F7EBD2' },
        brick: { DEFAULT: '#9A3324', border: '#B4442F', tint: '#F5E1D9' },
        slate: { DEFAULT: '#2F5578', tint: '#E2E9EE' },
        charcoal: { DEFAULT: '#2E2925', 2: '#463E36', text: '#DDD3C6', sub: '#BDB1A1' },
        sand: '#E2B66B',
      },
      fontFamily: {
        serif: ['"IBM Plex Serif"', 'Georgia', 'serif'],
        sans: ['"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
        bangla: ['"Noto Sans Bengali"', '"IBM Plex Sans"', 'sans-serif'],
      },
      fontSize: {
        xs: ['12px', '16px'],
        sm: ['13px', '18px'],
        md: ['14px', '20px'],
        base: ['15px', '22px'],
        lg: ['17px', '24px'],
        xl: ['20px', '28px'],
        '2xl': ['26px', '32px'],
        '3xl': ['28px', '34px'],
        '4xl': ['40px', '46px'],
      },
      borderRadius: { tag: '4px', DEFAULT: '6px', icon: '13px' },
      boxShadow: {
        panel: '0 0 0 1px #E5DCCD, -12px 0 32px rgba(46,41,37,.14)',
        lift: '0 1px 0 #E5DCCD, 0 10px 24px -12px rgba(46,41,37,.22)',
        card: '0 1px 0 rgba(46,41,37,.04)',
      },
      keyframes: {
        rise: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } },
        shimmer: { from: { backgroundPosition: '-400px 0' }, to: { backgroundPosition: '400px 0' } },
        draw: { from: { strokeDashoffset: 'var(--len, 600)' }, to: { strokeDashoffset: 0 } },
        breathe: { '0%,100%': { opacity: 1 }, '50%': { opacity: 0.45 } },
        ping2: { '0%': { transform: 'scale(1)', opacity: 0.6 }, '100%': { transform: 'scale(2.4)', opacity: 0 } },
      },
      animation: {
        rise: 'rise .45s cubic-bezier(.2,.7,.2,1) both',
        shimmer: 'shimmer 1.3s linear infinite',
        breathe: 'breathe 2.4s ease-in-out infinite',
        ping2: 'ping2 1.8s cubic-bezier(0,0,.2,1) infinite',
      },
    },
  },
  plugins: [],
};
