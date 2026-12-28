const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

const forbid = (files, patterns, message) => ({ files, rules: { 'no-restricted-imports': ['error', { patterns: [{ group: patterns, message }] }] } });

module.exports = defineConfig([
  expo,
  { files: ['public/sw.js'], languageOptions: { globals: { self: 'readonly', URL: 'readonly' } } },
  { ignores: ['dist/*', '.expo/*', 'node_modules/*'] },
  { files: ['src/**/*.{ts,tsx}'], rules: { 'no-console': 'error', 'no-eval': 'error', 'no-implied-eval': 'error', 'no-new-func': 'error' } },
  forbid(['src/domain/**'], ['**/application/**', '**/infrastructure/**', '**/presentation/**', '**/composition/**', 'react', 'react-native*', 'expo*', '@expo*', '@supabase/*'], 'El dominio no depende de nadie.'),
  forbid(['src/application/**'], ['**/infrastructure/**', '**/presentation/**', '**/composition/**', 'react', 'react-native*', 'expo*', '@expo*', '@supabase/*'], 'La aplicación solo conoce el dominio y sus puertos.'),
  forbid(['src/infrastructure/**'], ['**/presentation/**', '**/composition/**', 'react'], 'La infraestructura no conoce las pantallas.'),
  forbid(['src/presentation/**'], ['**/infrastructure/**', '**/composition/**', '@supabase/*', 'expo-secure-store', 'expo-notifications'], 'Las pantallas hablan con los servicios, nunca con el servidor.'),
  { files: ['src/composition/**'], rules: { '@typescript-eslint/no-require-imports': 'off' } },
]);
