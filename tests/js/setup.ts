import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// Render like main.tsx does, so tests catch effects that break on a double mount.
configure({ reactStrictMode: true });

afterEach(() => {
    cleanup();
});
