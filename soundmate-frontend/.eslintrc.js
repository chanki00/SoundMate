module.exports = {
  env: {
    browser: true,
    es2021: true,
    node: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-native/all',
    'plugin:import/errors',
    'plugin:import/warnings',
    'plugin:prettier/recommended', // ✅ Prettier와 연동
  ],
  parserOptions: {
    ecmaFeatures: { jsx: true },
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: ['react', 'react-native', 'import', 'prettier'],
  rules: {
    'prettier/prettier': [
      'warn',
      {
        singleQuote: true,
        trailingComma: 'all',
        semi: true,
        printWidth: 100,
      },
    ],
    'react/react-in-jsx-scope': 'off', // RN은 React import 불필요
    'react/prop-types': 'off',
    'react-native/no-inline-styles': 'off',
  },
  settings: {
    react: { version: 'detect' },
  },
};
