/**
 * Drawing and saving QR codes. The `qrcode` library (about 30 KB) is imported on demand, so it
 * loads only when a visitor presses Generate. Nothing here talks to a server.
 */

/** Side of the drawn canvas in pixels. */
export const QR_SIZE = 512;
export const QR_DOWNLOAD_NAME = 'qrcode-billy.png';
const REVOKE_DELAY_MS = 4000;

/**
 * Draw `text` as a QR code on `canvas`: error correction M, a two-module quiet zone, 512 pixels.
 * The colours are fixed (black on white) so the code stays scannable in dark mode too.
 * Rejects when the text cannot be encoded.
 */
export async function renderQrToCanvas(canvas: HTMLCanvasElement, text: string): Promise<void> {
  const loaded = await import('qrcode');
  // The package is CommonJS; depending on the bundler its functions arrive on the namespace or on
  // `default`.
  const qrcode = 'toCanvas' in loaded ? loaded : (loaded as { default: typeof loaded }).default;
  await qrcode.toCanvas(canvas, text, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: QR_SIZE,
    color: { dark: '#000000', light: '#ffffff' },
  });
  // The library fixes the canvas to pixel sizes in its style, which would overflow a narrow
  // phone. The drawing keeps its 512 pixels; only the displayed size follows the container.
  canvas.style.width = '100%';
  canvas.style.height = 'auto';
}

/** Save the canvas as a PNG file through a temporary link. Rejects if the canvas gives no image. */
export function downloadCanvasAsPng(
  canvas: HTMLCanvasElement,
  filename: string = QR_DOWNLOAD_NAME,
): Promise<void> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('The canvas could not be converted to a PNG image.'));
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      // Releasing the URL straight after the click can cancel the download in some browsers, so
      // it is released a moment later.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
      resolve();
    }, 'image/png');
  });
}
