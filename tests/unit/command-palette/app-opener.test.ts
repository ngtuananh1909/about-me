import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  openAppInPlace,
  registerAppOpener,
} from '../../../src/features/command-palette/app-opener';

const cleanups: Array<() => void> = [];
afterEach(() => {
  while (cleanups.length > 0) cleanups.pop()!();
});

describe('app opener registry', () => {
  it('reports "not handled" when no desktop is running', () => {
    expect(openAppInPlace('terminal')).toBe(false);
  });

  it('hands the app id to the registered opener and returns its answer', () => {
    const opener = vi.fn((id: string) => id === 'terminal');
    cleanups.push(registerAppOpener(opener));
    expect(openAppInPlace('terminal')).toBe(true);
    expect(openAppInPlace('unknown')).toBe(false);
    expect(opener).toHaveBeenCalledTimes(2);
  });

  it('stops handling after the opener is unregistered', () => {
    const unregister = registerAppOpener(() => true);
    expect(openAppInPlace('qr')).toBe(true);
    unregister();
    expect(openAppInPlace('qr')).toBe(false);
  });

  it('keeps a newer opener when an older one unregisters late', () => {
    const first = registerAppOpener(() => false);
    const second = registerAppOpener(() => true);
    cleanups.push(second);
    first();
    expect(openAppInPlace('qr')).toBe(true);
  });
});
