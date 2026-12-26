import { baseConfig, restrictImports } from '../eslint.base.mjs';

export default [
  ...baseConfig,
  restrictImports(
    ['src/core/**/*.{ts,tsx}'],
    { group: ['@/features/*', '@/app/*'] },
    'core không phụ thuộc feature hay route.',
  ),
  restrictImports(
    ['src/features/**/*.{ts,tsx}'],
    { group: ['@/app/*', '@/features/*/*'] },
    'Feature chỉ dùng nhau qua index.ts; không import route hay ruột của feature khác.',
  ),
];
