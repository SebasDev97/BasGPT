/**
 * Pre-commit checks on staged files (run by .githooks/pre-commit).
 * Fixers rewrite the files and lint-staged stages the result; whole-project
 * type checks run once, whatever files changed. CI runs everything again.
 */
const quote = (files) => files.map((file) => JSON.stringify(file)).join(' ');

export default {
    '*.php': (files) => {
        // Pint does not format Blade templates.
        const php = files.filter((file) => !file.endsWith('.blade.php'));
        return [
            ...(php.length > 0 ? [`vendor/bin/pint ${quote(php)}`] : []),
            'vendor/bin/phpstan analyse --memory-limit=1G --no-progress',
        ];
    },
    '*.{js,ts,tsx}': ['eslint --fix --max-warnings=0', 'prettier --write'],
    '*.{ts,tsx}': () => 'tsc --noEmit',
    '*.{css,json,md,yml,yaml}': 'prettier --write --ignore-unknown',
};
