import globals from 'globals';

const correctness = {
  'no-dupe-args': 'error',
  'no-dupe-keys': 'error',
  'no-func-assign': 'error',
  'no-undef': 'error',
  'no-unreachable': 'error',
};

export default [
  { files: ['server/**/*.js', 'tests/**/*.js', 'vite.config.js', 'playwright.config.js'], languageOptions: { globals: globals.node }, rules: correctness },
  { files: ['tests/browser/**/*.spec.js'], languageOptions: { globals: globals.browser } },
  { files: ['src/**/*.{js,jsx}'], languageOptions: { globals: globals.browser, parserOptions: { ecmaFeatures: { jsx: true } } }, rules: correctness },
];
