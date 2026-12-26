import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

/** Cấu hình ESLint dùng chung cho mọi package trong apps/web; mỗi package thêm quy tắc ranh giới của riêng nó. */
export const baseConfig = tseslint.config(
  { ignores: ['dist/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
    },
  },
);

/**
 * Chặn import cho một nhóm file, để giữ chiều phụ thuộc giữa các tầng.
 * `pattern` là `{ group: [...] }` (mẫu kiểu gitignore, cho alias như `@/app/*`) hoặc `{ regex }`
 * (cho đường dẫn tương đối `../ui/button`, thứ mà mẫu gitignore không khớp được).
 */
export const restrictImports = (files, pattern, message) => ({
  files,
  rules: { 'no-restricted-imports': ['error', { patterns: [{ ...pattern, message }] }] },
});
