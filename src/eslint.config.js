const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended, // bộ luật cơ bản
  // Mã server chạy trên Node (next được giữ để Express nhận ra error handler)
  {
    files: ['src/**/*.js'],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
    rules: { 'no-unused-vars': ['error', { argsIgnorePattern: '^next$' }] },
  },
  // File test dùng thêm biến của Jest
  { files: ['tests/**/*.js'], languageOptions: { sourceType: 'commonjs', globals: { ...globals.node, ...globals.jest } } },
];
