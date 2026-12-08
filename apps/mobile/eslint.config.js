const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/font-text.tsx', 'src/components/ui/scroll.tsx'],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector:
            "ImportDeclaration[source.value='react-native'] > ImportSpecifier[imported.name=/^(Text|TextInput)$/]",
          message:
            'Import Text và TextInput từ @/components/ui/font-text để dùng đúng font của app.',
        },
        {
          selector:
            "ImportDeclaration[source.value='react-native'] > ImportSpecifier[imported.name=/^(ScrollView|FlatList)$/]",
          message: 'Import ScrollView và FlatList từ @/components/ui/scroll để ẩn thanh cuộn.',
        },
      ],
    },
  },
  { ignores: ['dist/**', '.expo/**', 'coverage/**'] },
  {
    files: ['src/core/**/*.{ts,tsx}', 'src/shared/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/features/*', '@/app/*', '@/providers/*'],
              message: 'Core/shared must not depend on features, routes or providers.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['src/features/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/app/*', '@/features/*/*'],
              message: 'Use feature public exports; never import routes or feature internals.',
            },
          ],
        },
      ],
    },
  },
]);
