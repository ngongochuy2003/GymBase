import animate from 'tailwindcss-animate';

const token = (name) => `hsl(var(--${name}) / <alpha-value>)`;

/**
 * Preset Tailwind dùng chung cho mọi app web. Tên màu khớp `apps/mobile/tailwind.config.js`;
 * giá trị nằm ở `src/theme/tokens.css` (nguồn: Tài liệu dự án/GymBase_Color_Palette.html).
 * @type {import('tailwindcss').Config}
 */
export default {
  darkMode: 'class',
  content: [],
  theme: {
    extend: {
      fontFamily: { sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'] },
      colors: {
        border: token('border'),
        input: token('input'),
        ring: token('ring'),
        background: token('background'),
        foreground: token('foreground'),
        primary: {
          DEFAULT: token('primary'),
          dark: token('primary-dark'),
          foreground: token('primary-foreground'),
        },
        secondary: { DEFAULT: token('secondary'), foreground: token('secondary-foreground') },
        destructive: {
          DEFAULT: token('destructive'),
          strong: token('destructive-strong'),
          foreground: token('destructive-foreground'),
        },
        muted: { DEFAULT: token('muted'), foreground: token('muted-foreground') },
        accent: { DEFAULT: token('accent'), foreground: token('accent-foreground') },
        popover: { DEFAULT: token('popover'), foreground: token('popover-foreground') },
        card: { DEFAULT: token('card'), foreground: token('card-foreground') },
        active: token('active'),
        success: { DEFAULT: token('success'), strong: token('success-strong') },
        warning: { DEFAULT: token('warning'), strong: token('warning-strong') },
        info: { DEFAULT: token('info'), strong: token('info-strong') },
        pending: { DEFAULT: token('pending'), strong: token('pending-strong') },
        sidebar: {
          DEFAULT: token('sidebar'),
          end: token('sidebar-end'),
          foreground: token('sidebar-foreground'),
          muted: token('sidebar-muted'),
        },
        highlight: { DEFAULT: token('highlight'), foreground: token('highlight-foreground') },
        /** Màu của khu đang mở, đổi theo `data-tone` (xem src/lib/tone.ts). */
        section: token('section'),
        chart: { 1: token('chart-1'), 2: token('chart-2'), 3: token('chart-3') },
      },
    },
  },
  plugins: [animate],
};
