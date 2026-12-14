import js from '@eslint/js'
import eslintPluginVue from 'eslint-plugin-vue'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default tseslint.config(
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      'coverage/**',
      'vendor/**',
      'stub/**',
      'playground/**/dist/**',
      'auto-imports.d.ts',
      'components.d.ts',
      '**/auto-imports.d.ts',
      '**/components.d.ts',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  ...eslintPluginVue.configs['flat/recommended'],
  {
    files: ['**/*.{js,mjs,cjs,ts,vue}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      globals: {
        ...globals.browser,
        ...globals.node,
      },
      parserOptions: {
        parser: tseslint.parser,
      },
    },
    rules: {
      'vue/multi-word-component-names': 'off',
    },
  },
  {
    // Security model (docs/security.md): the library never turns server text into
    // markup or code, and logs nothing but development warnings.
    files: ['src/**/*.{ts,vue}'],
    rules: {
      'vue/no-v-html': 'error',
      'vue/no-v-text-v-html-on-component': 'error',
      'no-console': ['error', { allow: ['warn'] }],
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error',
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML', message: 'Server text is rendered as text, never as markup.' },
        { property: 'outerHTML', message: 'Server text is rendered as text, never as markup.' },
        { property: 'insertAdjacentHTML', message: 'Server text is rendered as text, never as markup.' },
        { object: 'document', property: 'write', message: 'Server text is rendered as text, never as markup.' },
      ],
    },
  },
)
