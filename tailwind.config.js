/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        // Theme-varying — resolved via CSS variables at runtime
        bg:            'var(--color-bg)',
        'bg-card':     'var(--color-bg-card)',
        'bg-hover':    'var(--color-bg-hover)',
        'bg-input':    'var(--color-bg-input)',
        'bg-sunken':   'var(--color-bg-sunken)',
        sidebar:       'var(--color-sidebar)',
        'text-1':      'var(--color-text-1)',
        'text-2':      'var(--color-text-2)',
        'text-3':      'var(--color-text-3)',

        // Semantic backgrounds — vary between themes
        'success-bg':  'var(--color-success-bg)',
        'warning-bg':  'var(--color-warning-bg)',
        'danger-bg':   'var(--color-danger-bg)',
        'prospect-bg': 'var(--color-prospect-bg)',

        // Purple — same in both themes, hardcoded so opacity modifiers work
        purple: {
          DEFAULT: '#7c3aed',
          light:   '#9d5ff5',
          dark:    '#4c1d95',
          bg:      'var(--color-purple-bg)',  // varies: dark #2e1e4a / light #EDE9FC
          border:  'rgba(124,58,237,0.3)',
        },

        // Semantic accents — same in both themes, hardcoded
        success:  '#10b981',
        warning:  '#f59e0b',
        danger:   '#f87171',
        prospect: '#9d5ff5',
      },
      borderColor: {
        subtle: 'var(--color-border-subtle)',
        mild:   'var(--color-border-mild)',
        purple: 'rgba(124,58,237,0.3)',
      },
      borderRadius: {
        DEFAULT: '8px',
        lg: '12px',
        xl: '16px',
        full: '9999px',
      },
      fontFamily: {
        sans: ['DM Sans', 'system-ui', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        card:   '0 1px 3px rgba(0,0,0,0.4)',
        modal:  '0 8px 32px rgba(0,0,0,0.6)',
        purple: '0 0 0 2px rgba(124,58,237,0.4)',
      },
    },
  },
  plugins: [],
}
