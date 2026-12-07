import js from '@eslint/js';
import prettier from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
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
