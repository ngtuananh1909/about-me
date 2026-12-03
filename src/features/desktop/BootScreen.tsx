import { useEffect, useRef, useState } from 'react';
import { BOOT_HOLD_MS, BOOT_LINE_COUNT, BOOT_LINE_DELAY_MS } from './boot';
import type { DesktopStrings } from './types';

export interface BootScreenProps {
  strings: DesktopStrings['desktop']['boot'];
  /** Called once, when the boot has finished or been skipped. */
  onDone: () => void;
}

/** Keys that are only modifiers: pressing one of them alone is not a request to skip. */
const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Alt', 'AltGraph', 'Meta']);

/**
 * A short start-up log over the desktop. Every line says it is simulated. Any key, a click or tap,
 * or the Skip button ends it at once.
 */
export function BootScreen({ strings, onDone }: BootScreenProps) {
  const [shown, setShown] = useState(1);
  const skipRef = useRef<HTMLButtonElement>(null);
  const timers = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const finished = useRef(false);
  const doneRef = useRef(onDone);
  // Always call the latest onDone, but write the ref after rendering, not during it.
  useEffect(() => {
    doneRef.current = onDone;
  });

  const clearTimers = () => {
    for (const timer of timers.current) clearTimeout(timer);
    timers.current = [];
  };

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    clearTimers();
    doneRef.current();
  };

  useEffect(() => {
    skipRef.current?.focus();
    for (let line = 1; line < BOOT_LINE_COUNT; line += 1) {
      timers.current.push(setTimeout(() => setShown(line + 1), line * BOOT_LINE_DELAY_MS));
    }
    timers.current.push(setTimeout(finish, BOOT_LINE_COUNT * BOOT_LINE_DELAY_MS + BOOT_HOLD_MS));

    const onKeyDown = (event: KeyboardEvent) => {
      if (!MODIFIER_KEYS.has(event.key)) finish();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      finished.current = true; // a removed screen must never call onDone later
      clearTimers();
    };
    // finish and clearTimers only read refs, so the effect runs once.
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const text = [strings.line1, strings.line2, strings.line3, strings.line4, strings.line5];

  return (
    // The whole screen is a click or tap target for skipping. The keyboard has its own routes: any
    // key, and the Skip button, which holds focus while the screen is up.
    // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions, jsx-a11y/click-events-have-key-events
    <div
      role="dialog"
      aria-modal="true"
      aria-label={strings.label}
      onClick={finish}
      onPointerDown={finish}
      className="fixed inset-0 z-[70] flex flex-col justify-between bg-black p-gutter-lg font-mono text-mono-md text-white/85"
    >
      <ul className="flex flex-col gap-gutter-xs">
        {text.slice(0, shown).map((line, index) => (
          <li key={index} data-boot-line>
            <span className="text-success">[ OK ]</span> {line} {strings.simulated}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <p className="text-mono-sm text-white/70">{strings.hint}</p>
        <button
          ref={skipRef}
          type="button"
          onClick={finish}
          className="inline-flex min-h-11 items-center rounded-control border border-white/50 px-gutter-md text-label-lg text-white transition-state hover:bg-white/10"
        >
          {strings.skip}
        </button>
      </div>
    </div>
  );
}
