// Shared Vitest setup. DOM-only matchers and cleanup are registered by tests that opt into jsdom.
import { afterEach } from 'vitest';

afterEach(async () => {
  if (typeof document !== 'undefined') {
    const { cleanup } = await import('@testing-library/react');
    cleanup();
  }
});
