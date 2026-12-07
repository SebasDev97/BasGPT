import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts: the Laravel plugin is only needed for the app build.
export default defineConfig({
    plugins: [react()],
    test: {
        include: ['tests/js/**/*.test.{ts,tsx}'],
        environment: 'node',
        setupFiles: ['tests/js/setup.ts'],
        restoreMocks: true,
    },
});
