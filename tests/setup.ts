// Shared Vitest setup. Adds the DOM matchers (toHaveFocus, toHaveAccessibleName, ...) and cleans up
// rendered components after each test that opts into jsdom.
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';

afterEach(async () => {
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    cleanup();
  }
});
