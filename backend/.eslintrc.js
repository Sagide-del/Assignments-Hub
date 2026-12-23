// Finds likely mistakes only. No style rules, so existing files are not reformatted.
module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  env: { node: true, jest: true },
  rules: {
    'no-dupe-else-if': 'error',
    'no-self-assign': 'error',
    'no-unreachable': 'error',
    'use-isnan': 'error',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none', ignoreRestSiblings: true }],
  },
};
