import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach } from 'vitest';

// findBy*/waitFor: 1 s is too short when every package's tests run in parallel (pnpm test)
configure({ asyncUtilTimeout: 3000 });

afterEach(() => cleanup());
