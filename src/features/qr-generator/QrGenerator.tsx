/**
 * The QR generator form, used on its own page (variant "page") and inside a desktop window
 * (variant "window"). All encoding happens in the browser; nothing is sent anywhere.
 */
import { Download, QrCode, Zap } from 'lucide-react';
import { useEffect, useId, useRef, useState, type SubmitEvent } from 'react';
import type { Dictionary } from '../../i18n';
import { formatMessage } from '../../i18n/format';
import { QR_DOWNLOAD_NAME, downloadCanvasAsPng, renderQrToCanvas } from './render';
import { QR_MAX_BYTES, utf8ByteLength, validateQrInput } from './validate';

export interface QrGeneratorProps {
  dict: Dictionary['qr'];
  variant: 'page' | 'window';
}

type QrError =
  | { kind: 'empty' }
  | { kind: 'too-long'; used: number }
  | { kind: 'render' }
  | { kind: 'download' };

/** One press of Generate. A new object each time, so pressing it twice redraws. */
interface Request {
  id: number;
  text: string;
}

const LABEL_MAX_CHARACTERS = 80;

/** Shorten long text for the image description, counting whole characters so no emoji is cut. */
function shorten(text: string): string {
  const characters = Array.from(text);
  return characters.length <= LABEL_MAX_CHARACTERS
    ? text
    : `${characters.slice(0, LABEL_MAX_CHARACTERS).join('')}…`;
}

const buttonBase =
  'inline-flex min-h-11 items-center justify-center gap-gutter-xs rounded-control px-gutter-md py-gutter-sm text-label-lg font-medium transition-state disabled:cursor-not-allowed disabled:opacity-50';

export function QrGenerator({ dict, variant }: QrGeneratorProps) {
  const ids = useId();
  const inputId = `${ids}-input`;
  const hintId = `${ids}-hint`;
  const errorId = `${ids}-error`;

  const inputRef = useRef<HTMLInputElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const counter = useRef(0);

  const [value, setValue] = useState('');
  const [error, setError] = useState<QrError | null>(null);
  const [request, setRequest] = useState<Request | null>(null);
  /** The id of the request whose code is on the canvas, or null when nothing is drawn. */
  const [drawnId, setDrawnId] = useState<number | null>(null);
  const [status, setStatus] = useState('');

  const drawn = request !== null && drawnId === request.id;
  const trimmed = value.trim();
  const used = utf8ByteLength(trimmed);
  const overLimit = used > QR_MAX_BYTES;
  const stale = drawn && request.text !== trimmed;

  // A window opens ready to type in. The page does not grab focus, which would raise the
  // keyboard on a phone before the visitor has chosen to use the tool.
  useEffect(() => {
    if (variant === 'window') inputRef.current?.focus();
  }, [variant]);

  // Draw the code for the current request. Once the library has loaded it draws synchronously, so
  // overlapping requests paint in the order they were made; the flag only stops a late, outdated
  // request from changing what the page says about the code.
  useEffect(() => {
    if (!request || !canvasRef.current) return;
    let outdated = false;
    renderQrToCanvas(canvasRef.current, request.text).then(
      () => {
        if (outdated) return;
        setDrawnId(request.id);
        setStatus(dict.generated);
      },
      () => {
        if (outdated) return;
        setRequest(null);
        setDrawnId(null);
        setError({ kind: 'render' });
      },
    );
    return () => {
      outdated = true;
    };
  }, [request, dict.generated]);

  const generate = () => {
    setStatus('');
    const result = validateQrInput(value);
    if (!result.ok) {
      setError(result.error === 'empty' ? { kind: 'empty' } : { kind: 'too-long', used });
      inputRef.current?.focus();
      return;
    }
    setError(null);
    counter.current += 1;
    setRequest({ id: counter.current, text: result.value });
  };

  const clear = () => {
    setValue('');
    setError(null);
    setRequest(null);
    setDrawnId(null);
    setStatus(dict.cleared);
    inputRef.current?.focus();
  };

  const download = async () => {
    if (!canvasRef.current || !drawn) return;
    setError(null);
    try {
      await downloadCanvasAsPng(canvasRef.current, QR_DOWNLOAD_NAME);
    } catch {
      setError({ kind: 'download' });
    }
  };

  const onSubmit = (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    generate();
  };

  const message =
    error === null
      ? null
      : error.kind === 'empty'
        ? dict.errors.empty
        : error.kind === 'too-long'
          ? formatMessage(dict.errors.tooLong, { used: error.used, max: QR_MAX_BYTES })
          : error.kind === 'render'
            ? dict.errors.renderFailed
            : dict.errors.downloadFailed;
  const inputInvalid = error !== null && error.kind !== 'download';
  const describedBy = [message ? errorId : null, hintId].filter(Boolean).join(' ');

  return (
    <div
      className={`grid grid-cols-1 items-center gap-gutter-lg md:grid-cols-12 ${
        variant === 'window' ? 'p-gutter-md' : ''
      }`}
    >
      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-gutter-md md:col-span-7">
        <div className="flex flex-col gap-gutter-xs">
          <label htmlFor={inputId} className="text-label-lg text-on-surface">
            {dict.inputLabel}
          </label>
          <input
            ref={inputRef}
            id={inputId}
            type="text"
            value={value}
            placeholder={dict.placeholder}
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            aria-invalid={inputInvalid ? 'true' : undefined}
            aria-describedby={describedBy}
            onChange={(event) => {
              setValue(event.target.value);
              // Typing is the fix for an input error, so the message goes as soon as it starts.
              setError((current) => (current && current.kind !== 'download' ? null : current));
            }}
            className={`min-h-11 w-full rounded-control border bg-surface-container-low px-gutter-md py-gutter-sm font-mono text-mono-md text-on-surface placeholder:text-on-surface-variant ${
              inputInvalid ? 'border-error' : 'border-outline-variant'
            }`}
          />
          <p
            id={hintId}
            className={`font-mono text-mono-sm ${overLimit ? 'text-error' : 'text-on-surface-variant'}`}
          >
            {formatMessage(dict.bytes, { used, max: QR_MAX_BYTES })}
          </p>
          {message && (
            <p id={errorId} role="alert" className="text-body-sm text-error">
              {message}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="submit"
            className={`${buttonBase} border border-transparent bg-primary text-on-primary hover:opacity-90`}
          >
            <Zap size={18} aria-hidden="true" />
            <span>{dict.generate}</span>
          </button>
          <button
            type="button"
            onClick={clear}
            className={`${buttonBase} border border-outline-variant bg-surface-container text-on-surface hover:border-primary`}
          >
            {dict.clear}
          </button>
        </div>

        <p className="text-body-sm text-on-surface-variant">{dict.localNote}</p>
      </form>

      <div className="flex flex-col items-center gap-gutter-md rounded-lg border border-outline-variant bg-surface-container-low p-gutter-md md:col-span-5">
        {/* The frame is white in both themes, so a code always has a light quiet zone and scans. Text
            on it therefore uses fixed black, not the theme's text colours, which turn light in dark mode. */}
        <div className="flex aspect-square w-full max-w-64 items-center justify-center rounded-md bg-white p-gutter-xs">
          <canvas
            ref={canvasRef}
            hidden={!drawn}
            role={drawn ? 'img' : undefined}
            aria-label={
              drawn ? formatMessage(dict.previewLabel, { text: shorten(request.text) }) : undefined
            }
            className="block h-auto w-full"
          />
          {!drawn && (
            <div className="flex flex-col items-center gap-gutter-xs p-gutter-sm text-center">
              <QrCode size={40} className="text-black/60" aria-hidden="true" />
              <p className="text-body-sm text-black/70">{dict.previewEmpty}</p>
            </div>
          )}
        </div>
        {stale && <p className="text-center text-body-sm text-on-surface-variant">{dict.stale}</p>}
        <button
          type="button"
          onClick={download}
          disabled={!drawn}
          className={`${buttonBase} w-full border border-primary/60 bg-surface-container text-primary hover:bg-primary hover:text-on-primary`}
        >
          <Download size={16} aria-hidden="true" />
          <span>{dict.download}</span>
        </button>
      </div>

      <p role="status" aria-live="polite" className="sr-only">
        {status}
      </p>
    </div>
  );
}
