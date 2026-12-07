import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// Separate from vite.config.ts: the Laravel plugin is only needed for the app build.
export default defineConfig({
    // The React Compiler runs here too, so tests exercise the compiled components.
    plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
    test: {
        include: ['tests/js/**/*.test.{ts,tsx}'],
        environment: 'node',
        setupFiles: ['tests/js/setup.ts'],
        restoreMocks: true,
    },
});
