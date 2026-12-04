// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BootScreen } from '../../../src/features/desktop/BootScreen';
import {
  BOOT_HOLD_MS,
  BOOT_LINE_COUNT,
  BOOT_LINE_DELAY_MS,
} from '../../../src/features/desktop/boot';
import type { DesktopStrings } from '../../../src/features/desktop/types';
import { en } from '../../../src/i18n/en';
import { vi as viDict } from '../../../src/i18n/vi';

const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const lines = () => document.querySelectorAll('[data-boot-line]');

function setup(strings: DesktopStrings['desktop']['boot'] = en.desktop.boot) {
  const onDone = vi.fn();
  render(<BootScreen strings={strings} onDone={onDone} />);
  return { onDone };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the boot sequence', () => {
  it('is a labelled dialog with the skip button focused', () => {
    setup();
    const dialog = screen.getByRole('dialog', { name: 'Starting the desktop' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveFocus();
    expect(screen.getByText('Press any key or click to skip.')).toBeInTheDocument();
  });

  it('shows its lines one after another', () => {
    setup();
    expect(lines().length).toBe(1);
    advance(BOOT_LINE_DELAY_MS);
    expect(lines().length).toBe(2);
    advance(BOOT_LINE_DELAY_MS * 10);
    expect(lines().length).toBe(BOOT_LINE_COUNT);
  });

  it('marks every line as simulated, because nothing here is a real boot', () => {
    setup();
    advance(BOOT_LINE_DELAY_MS * BOOT_LINE_COUNT);
    for (const line of lines()) {
      expect(line.textContent).toMatch(/^\[ OK \] .+ \(simulated\)$/);
    }
    expect(lines()[0]).toHaveTextContent('[ OK ] Reached target Graphical Interface (simulated)');
  });

  it('finishes by itself after the last line has been shown for a moment', () => {
    const { onDone } = setup();
    advance(BOOT_LINE_COUNT * BOOT_LINE_DELAY_MS + BOOT_HOLD_MS - 1);
    expect(onDone).not.toHaveBeenCalled();
    advance(2);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('speaks Vietnamese in Vietnamese', () => {
    setup(viDict.desktop.boot);
    advance(BOOT_LINE_DELAY_MS * BOOT_LINE_COUNT);
    expect(lines()[0]).toHaveTextContent('[ OK ] Đã đạt mục tiêu Graphical Interface (mô phỏng)');
    expect(screen.getByRole('button', { name: 'Bỏ qua' })).toBeInTheDocument();
  });
});

describe('skipping', () => {
  it.each([
    ['a key', () => fireEvent.keyDown(document, { key: 'a' })],
    ['Escape', () => fireEvent.keyDown(document, { key: 'Escape' })],
    ['Enter', () => fireEvent.keyDown(document, { key: 'Enter' })],
    ['a click', () => fireEvent.click(screen.getByRole('dialog'))],
    ['the Skip button', () => fireEvent.click(screen.getByRole('button', { name: 'Skip' }))],
    ['a tap', () => fireEvent.pointerDown(screen.getByRole('dialog'))],
  ])('ends the boot at once with %s', (_name, act_) => {
    const { onDone } = setup();
    act(() => void act_());
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('calls onDone only once, however many ways it is skipped', () => {
    const { onDone } = setup();
    act(() => {
      fireEvent.keyDown(document, { key: 'a' });
      fireEvent.click(screen.getByRole('dialog'));
    });
    advance(10_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('stops its own timers once skipped', () => {
    // React and Testing Library keep a couple of timers of their own, so the count is compared
    // before and after: the screen owns one per later line plus one to finish.
    const { onDone } = setup();
    const running = vi.getTimerCount();
    act(() => void fireEvent.keyDown(document, { key: 'a' }));
    expect(onDone).toHaveBeenCalledTimes(1);
    expect(running - vi.getTimerCount()).toBe(BOOT_LINE_COUNT);
  });

  it('does not treat a lone modifier key as a request to skip', () => {
    const { onDone } = setup();
    for (const key of ['Shift', 'Control', 'Alt', 'Meta']) {
      fireEvent.keyDown(document, { key });
    }
    expect(onDone).not.toHaveBeenCalled();
  });

  it('does not run after it has been removed', () => {
    const { onDone } = setup();
    const running = vi.getTimerCount();
    cleanup();
    expect(running - vi.getTimerCount()).toBe(BOOT_LINE_COUNT);
    advance(10_000);
    fireEvent.keyDown(document, { key: 'a' });
    expect(onDone).not.toHaveBeenCalled();
  });
});
