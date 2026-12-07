import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import jestDom from 'eslint-plugin-jest-dom';
import reactHooks from 'eslint-plugin-react-hooks';
import testingLibrary from 'eslint-plugin-testing-library';
import { defineConfig, globalIgnores } from 'eslint/config';
import globals from 'globals';
import tseslint from 'typescript-eslint';

export default defineConfig([
    globalIgnores(['public/', 'vendor/', 'bootstrap/ssr/', 'storage/']),
    {
        files: ['**/*.{js,ts,tsx}'],
        extends: [js.configs.recommended, reactHooks.configs.flat.recommended],
        languageOptions: {
            globals: globals.browser,
        },
        rules: {
            // The recommended config only warns for these; fail on them like the other hook rules.
            'react-hooks/exhaustive-deps': 'error',
            'react-hooks/incompatible-library': 'error',
            'react-hooks/unsupported-syntax': 'error',
        },
    },
    {
        // Test what the user sees and does, not component internals.
        files: ['tests/js/**/*.{ts,tsx}'],
        extends: [testingLibrary.configs['flat/react'], jestDom.configs['flat/recommended']],
    },
    {
        // Vitest runs without globals, so RTL cannot register its own cleanup: this file does it.
        files: ['tests/js/setup.ts'],
        rules: {
            'testing-library/no-manual-cleanup': 'off',
        },
    },
    {
        files: ['**/*.{ts,tsx}'],
        extends: [tseslint.configs.recommendedTypeChecked],
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
    },
    {
        files: ['*.config.{js,ts}'],
        languageOptions: {
            globals: globals.node,
        },
    },
    // Last, so it turns off any rule that would fight Prettier's formatting.
    prettier,
]);
