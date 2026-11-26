import { describe, expect, it } from 'vitest';
import { createSafeStorage } from '../../../src/lib/preferences/storage';

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

const throwing = () => {
  throw new DOMException('The operation is insecure.', 'SecurityError');
};
const brokenStorage = { getItem: throwing, setItem: throwing, removeItem: throwing };

describe('createSafeStorage', () => {
  it('reads and writes through a working storage', () => {
    const store = memoryStorage({ a: '1' });
    const storage = createSafeStorage(() => store);
    expect(storage.get('a')).toBe('1');
    expect(storage.set('b', '2')).toBe(true);
    expect(storage.get('b')).toBe('2');
    storage.remove('b');
    expect(storage.get('b')).toBeNull();
  });

  it('returns null and false instead of throwing when every call throws', () => {
    const storage = createSafeStorage(() => brokenStorage);
    expect(storage.get('a')).toBeNull();
    expect(storage.set('a', '1')).toBe(false);
    expect(() => storage.remove('a')).not.toThrow();
  });

  it('survives the storage getter itself throwing (blocked cookies)', () => {
    const storage = createSafeStorage(throwing);
    expect(storage.get('a')).toBeNull();
    expect(storage.set('a', '1')).toBe(false);
  });

  it('survives a missing storage object', () => {
    const storage = createSafeStorage(() => undefined);
    expect(storage.get('a')).toBeNull();
    expect(storage.set('a', '1')).toBe(false);
  });
});
