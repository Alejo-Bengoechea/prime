import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const dbImport = {
  group: ['@/shared/db/db', '**/shared/db/db'],
  message: 'Solo los módulos data/ acceden a Dexie. Usa las funciones del repositorio.',
};

export default tseslint.config(
  { ignores: ['dist', 'dist-e2e', 'dev-dist', 'node_modules', 'playwright-report', 'test-results'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      '@typescript-eslint/consistent-type-imports': 'error',
      'no-restricted-imports': ['error', { patterns: [dbImport] }],
    },
  },
  {
    // La persistencia vive aquí y en ningún otro sitio.
    files: ['src/**/data/**/*.ts', 'src/shared/db/**/*.ts', 'src/**/*.test.ts'],
    rules: { 'no-restricted-imports': 'off' },
  },
  {
    // El dominio es puro: ni React, ni Dexie, ni navegador.
    files: ['src/**/domain/**/*.ts'],
    ignores: ['src/**/*.test.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            dbImport,
            { group: ['react', 'react-*', 'dexie', 'dexie-*', '**/data/**', '**/ui/**'], message: 'El dominio debe ser puro.' },
          ],
        },
      ],
    },
  },
  {
    files: ['*.{js,ts}', 'scripts/**', 'e2e/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
);
