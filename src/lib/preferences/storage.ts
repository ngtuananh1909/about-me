export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** localStorage that never throws: private mode, blocked cookies and quota errors all degrade. */
export interface SafeStorage {
  get(key: string): string | null;
  /** Returns false when the value could not be saved. */
  set(key: string, value: string): boolean;
  remove(key: string): void;
}

export function createSafeStorage(getStorage: () => StorageLike | undefined): SafeStorage {
  const resolve = (): StorageLike | undefined => {
    try {
      return getStorage();
    } catch {
      return undefined;
    }
  };

  return {
    get(key) {
      try {
        return resolve()?.getItem(key) ?? null;
      } catch {
        return null;
      }
    },
    set(key, value) {
      try {
        const storage = resolve();
        if (!storage) return false;
        storage.setItem(key, value);
        return true;
      } catch {
        return false;
      }
    },
    remove(key) {
      try {
        resolve()?.removeItem(key);
      } catch {
        // Nothing to clean up when storage is unavailable.
      }
    },
  };
}

/** The browser's localStorage, wrapped. Only call its methods in the browser. */
export const browserStorage: SafeStorage = createSafeStorage(() => globalThis.localStorage);
