import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: {
          DEFAULT: 'var(--bg)',
          alt: 'var(--bg-alt)',
          raised: 'var(--bg-raised)',
          dark: 'var(--bg-dark)',
          'dark-2': 'var(--bg-dark-2)',
          'dark-3': 'var(--bg-dark-3)',
        },
        ink: {
          DEFAULT: 'var(--text)',
          muted: 'var(--text-2)',
          subtle: 'var(--text-3)',
          inv: 'var(--text-inv)',
          'inv-muted': 'var(--text-inv-2)',
        },
        line: {
          DEFAULT: 'var(--line)',
          dark: 'var(--line-dark)',
          control: 'var(--line-control)',
        },
        blue: {
          DEFAULT: 'var(--blue)',
          hover: 'var(--blue-hover)',
          press: 'var(--blue-press)',
          link: 'var(--link)',
          'link-dark': 'var(--link-dark)',
        },
        surface: {
          bg: 'var(--surface-bg)',
          card: 'var(--surface-card)',
          raised: 'var(--surface-raised)',
          fg: 'var(--surface-fg)',
          muted: 'var(--surface-fg-muted)',
          line: 'var(--surface-line)',
          control: 'var(--surface-line-control)',
          link: 'var(--surface-link)',
        },
        status: {
          success: 'var(--status-success-fg)',
          'success-bg': 'var(--status-success-bg)',
          warning: 'var(--status-warning-fg)',
          'warning-bg': 'var(--status-warning-bg)',
          error: 'var(--status-error-fg)',
          'error-bg': 'var(--status-error-bg)',
          info: 'var(--status-info-fg)',
          'info-bg': 'var(--status-info-bg)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)'],
      },
      borderRadius: {
        'card-lg': 'var(--radius-card-lg)',
        'card-md': 'var(--radius-card-md)',
        control: 'var(--radius-control)',
        pill: 'var(--radius-pill)',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
      },
      maxWidth: {
        text: 'var(--container-text)',
        visual: 'var(--container-visual)',
      },
    },
  },
};

export default config;
