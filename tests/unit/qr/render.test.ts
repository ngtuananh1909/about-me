// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

// The renderer loads `qrcode` on demand. The mock stands in for it, so these tests check how the
// renderer calls the library; what the library draws is checked against its own data in the e2e.
const qrcode = vi.hoisted(() => ({
  toCanvas: vi.fn<(canvas: HTMLCanvasElement, text: string, options: unknown) => Promise<void>>(
    async () => undefined,
  ),
}));
vi.mock('qrcode', () => ({ ...qrcode, default: qrcode }));

import {
  QR_DOWNLOAD_NAME,
  QR_SIZE,
  downloadCanvasAsPng,
  renderQrToCanvas,
} from '../../../src/features/qr-generator/render';

afterEach(() => {
  vi.restoreAllMocks();
  qrcode.toCanvas.mockClear();
  document.body.innerHTML = '';
});

describe('renderQrToCanvas', () => {
  it('asks the library for error correction M, a quiet zone of 2 and 512 pixels', async () => {
    const canvas = document.createElement('canvas');
    await renderQrToCanvas(canvas, 'hello');
    expect(qrcode.toCanvas).toHaveBeenCalledTimes(1);
    const [target, text, options] = qrcode.toCanvas.mock.calls[0] as unknown as [
      HTMLCanvasElement,
      string,
      Record<string, unknown>,
    ];
    expect(target).toBe(canvas);
    expect(text).toBe('hello');
    expect(options).toMatchObject({ errorCorrectionLevel: 'M', margin: 2, width: QR_SIZE });
    expect(QR_SIZE).toBe(512);
  });

  it('always draws dark modules on a white background, whatever the page theme', async () => {
    await renderQrToCanvas(document.createElement('canvas'), 'x');
    const [, , options] = qrcode.toCanvas.mock.calls[0] as unknown as [
      unknown,
      unknown,
      { color: { dark: string; light: string } },
    ];
    expect(options.color).toEqual({ dark: '#000000', light: '#ffffff' });
  });

  it('lets the canvas shrink with its container instead of keeping the library pixel size', async () => {
    const canvas = document.createElement('canvas');
    // The library writes fixed pixel sizes into style; they would overflow a narrow phone.
    qrcode.toCanvas.mockImplementationOnce(async (target: unknown) => {
      const element = target as HTMLCanvasElement;
      element.style.width = '512px';
      element.style.height = '512px';
    });
    await renderQrToCanvas(canvas, 'hello');
    expect(canvas.style.width).toBe('100%');
    expect(canvas.style.height).toBe('auto');
  });

  it('passes a library failure on to the caller', async () => {
    qrcode.toCanvas.mockRejectedValueOnce(new Error('too big'));
    await expect(renderQrToCanvas(document.createElement('canvas'), 'x')).rejects.toThrow(
      'too big',
    );
  });
});

describe('downloadCanvasAsPng', () => {
  function fakeCanvas(blob: Blob | null) {
    const canvas = document.createElement('canvas');
    canvas.toBlob = (callback: BlobCallback, type?: string) => {
      expect(type).toBe('image/png');
      callback(blob);
    };
    return canvas;
  }

  function spyOnDownloadLink() {
    const clicked: HTMLAnchorElement[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
    URL.createObjectURL = vi.fn(() => 'blob:fake');
    URL.revokeObjectURL = vi.fn();
    return clicked;
  }

  it('saves the canvas as qrcode-billy.png through a temporary link', async () => {
    const clicked = spyOnDownloadLink();
    const png = new Blob(['x'], { type: 'image/png' });
    await downloadCanvasAsPng(fakeCanvas(png));
    expect(QR_DOWNLOAD_NAME).toBe('qrcode-billy.png');
    expect(clicked).toHaveLength(1);
    expect(clicked[0]!.download).toBe('qrcode-billy.png');
    expect(clicked[0]!.href).toBe('blob:fake');
    expect(URL.createObjectURL).toHaveBeenCalledWith(png);
  });

  it('leaves nothing behind: the link is removed and the object URL is released later', async () => {
    vi.useFakeTimers();
    try {
      spyOnDownloadLink();
      await downloadCanvasAsPng(fakeCanvas(new Blob(['x'])));
      expect(document.querySelector('a[download]')).toBeNull();
      // Revoking at once can cancel the download in some browsers, so it waits a little.
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      vi.advanceTimersByTime(10_000);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fake');
    } finally {
      vi.useRealTimers();
    }
  });

  it('uses the name it is given', async () => {
    const clicked = spyOnDownloadLink();
    await downloadCanvasAsPng(fakeCanvas(new Blob(['x'])), 'custom.png');
    expect(clicked[0]!.download).toBe('custom.png');
  });

  it('reports failure instead of downloading nothing when the canvas gives no image', async () => {
    const clicked = spyOnDownloadLink();
    await expect(downloadCanvasAsPng(fakeCanvas(null))).rejects.toThrow(/png/i);
    expect(clicked).toHaveLength(0);
  });
});
