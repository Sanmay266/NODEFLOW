// ESLint configuration for NodeFlow
module.exports = {
  root: true,
  env: {
    node: true,
    es2022: true,
    jest: true,
  },
  parserOptions: {
    ecmaVersion: 2022,
    sourceType: 'module',
  },
  extends: [
    'eslint:recommended',
  ],
  rules: {
    // Error prevention
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    'no-console': 'off', // Allow console for server-side logging
    'no-debugger': 'error',
    'no-duplicate-imports': 'error',
    'no-template-curly-in-string': 'warn',
    
    // Best practices
    'eqeqeq': ['error', 'always', { null: 'ignore' }],
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-return-await': 'warn',
    'require-await': 'off', // Too noisy for existing code
    
    // Relaxed rules for existing codebase
    'no-case-declarations': 'warn',
    'no-empty': 'warn',
    'no-useless-escape': 'warn',
    'no-useless-catch': 'warn', // Downgrade to warning
    'no-prototype-builtins': 'warn', // Downgrade to warning
    'no-new-func': 'warn', // Downgrade - used in FilterNode for dynamic conditions
    
    // Style (minimal - let Prettier handle most)
    'semi': ['error', 'always'],
    'quotes': ['warn', 'single', { avoidEscape: true }],
    'comma-dangle': ['warn', 'always-multiline'],
    
    // Node.js specific
    'no-process-exit': 'off',
    'handle-callback-err': 'warn',
  },
  overrides: [
    {
      // Test files
      files: ['**/*.test.js', '**/*.spec.js', '**/test/**/*.js'],
      env: {
        jest: true,
      },
      globals: {
        before: 'readonly',
        after: 'readonly',
        beforeAll: 'readonly',
        afterAll: 'readonly',
      },
      rules: {
        'no-unused-expressions': 'off',
        'no-empty': 'off',
      },
    },
  ],
  ignorePatterns: [
    'node_modules/',
    'frontend/', // Frontend has its own ESLint config
    'coverage/',
    'dist/',
    'build/',
    '*.min.js',
  ],
};
