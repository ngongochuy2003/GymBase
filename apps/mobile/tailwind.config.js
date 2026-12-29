const { hairlineWidth } = require('nativewind/theme');
const plugin = require('tailwindcss/plugin');
const mau = require('./src/shared/theme/palette.json');

const token = (name) => `hsl(var(--${name}))`;

// HEX sang "H S% L%" để class Tailwind dùng được độ mờ (`bg-primary/10`).
const hsl = (hex) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  const l = max - d / 2;
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  const h =
    d === 0 ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  const tron = (so) => Math.round(so * 10) / 10;
  return `${tron(h * 60)} ${tron(s * 100)}% ${tron(l * 100)}%`;
};
const bien = (bang) =>
  Object.fromEntries(Object.entries(bang).map(([ten, hex]) => [`--${ten}`, hsl(hex)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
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
        like: token('like'),
        success: { DEFAULT: token('success'), strong: token('success-strong') },
        warning: { DEFAULT: token('warning'), strong: token('warning-strong') },
        info: { DEFAULT: token('info'), strong: token('info-strong') },
        pending: { DEFAULT: token('pending'), strong: token('pending-strong') },
      },
      // Cỡ chữ và line-height ghi bằng px: trên native NativeWind quy 1rem = 14px (inlineRem mặc định), nên
      // `text-base` mặc định chỉ ra 14 thay vì 16. Không đổi inlineRem vì sẽ phóng to cả spacing.
      fontSize: {
        xs: ['12px', { lineHeight: '16px' }],
        sm: ['14px', { lineHeight: '20px' }],
        base: ['16px', { lineHeight: '24px' }],
        lg: ['18px', { lineHeight: '28px' }],
        xl: ['20px', { lineHeight: '28px' }],
        '2xl': ['24px', { lineHeight: '32px' }],
        '3xl': ['30px', { lineHeight: '36px' }],
      },
      lineHeight: {
        4: '16px',
        5: '20px',
        6: '24px',
        7: '28px',
        8: '32px',
        9: '36px',
        10: '40px',
      },
      borderWidth: { hairline: hairlineWidth() },
    },
  },
  plugins: [
    require('tailwindcss-animate'),
    plugin(({ addBase }) =>
      addBase({ ':root': bien(mau.light), '.dark:root': bien(mau.dark) }),
    ),
  ],
};
