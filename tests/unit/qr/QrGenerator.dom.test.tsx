// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { en } from '../../../src/i18n/en';
import { vi as viDict } from '../../../src/i18n/vi';

// The drawing and saving code is replaced, so these tests cover the component's own behaviour.
const renderer = vi.hoisted(() => ({
  renderQrToCanvas: vi.fn<(canvas: HTMLCanvasElement, text: string) => Promise<void>>(
    async () => undefined,
  ),
  downloadCanvasAsPng: vi.fn<(canvas: HTMLCanvasElement, name?: string) => Promise<void>>(
    async () => undefined,
  ),
}));
vi.mock('../../../src/features/qr-generator/render', () => ({
  ...renderer,
  QR_DOWNLOAD_NAME: 'qrcode-billy.png',
  QR_SIZE: 512,
}));

import { QrGenerator } from '../../../src/features/qr-generator/QrGenerator';
import { QR_MAX_BYTES } from '../../../src/features/qr-generator/validate';

function setup(
  options: { variant?: 'page' | 'window'; locale?: 'en' | 'vi'; typed?: string } = {},
) {
  const dict = (options.locale === 'vi' ? viDict : en).qr;
  const user = userEvent.setup();
  render(<QrGenerator dict={dict} variant={options.variant ?? 'page'} />);
  const input = screen.getByRole<HTMLInputElement>('textbox');
  return { user, dict, input };
}

const generateButton = () => screen.getByRole('button', { name: 'Generate' });
const clearButton = () => screen.getByRole('button', { name: 'Clear' });
const downloadButton = () => screen.getByRole('button', { name: 'Download PNG' });
/** The canvas is hidden until there is a code, so it is looked up in the DOM, not by role. */
const canvas = () => document.querySelector('canvas')!;

beforeEach(() => {
  renderer.renderQrToCanvas.mockReset();
  renderer.renderQrToCanvas.mockResolvedValue(undefined);
  renderer.downloadCanvasAsPng.mockReset();
  renderer.downloadCanvasAsPng.mockResolvedValue(undefined);
});

afterEach(() => cleanup());

describe('structure', () => {
  it('has a labelled input, Generate and Clear, and a disabled Download', () => {
    const { input } = setup();
    expect(screen.getByLabelText('Text or URL')).toBe(input);
    expect(generateButton()).toBeEnabled();
    expect(clearButton()).toBeEnabled();
    expect(downloadButton()).toBeDisabled();
  });

  it('says nothing leaves the browser and shows an empty preview', () => {
    setup();
    expect(screen.getByText('All QR encoding runs locally in your browser.')).toBeInTheDocument();
    expect(screen.getByText('Your QR code appears here.')).toBeInTheDocument();
    expect(canvas()).toHaveAttribute('hidden');
  });

  it('does not steal focus on the page, but focuses the input inside a window', () => {
    const page = setup({ variant: 'page' });
    expect(page.input).not.toHaveFocus();
    cleanup();
    const window = setup({ variant: 'window' });
    expect(window.input).toHaveFocus();
  });

  it('renders in Vietnamese', () => {
    setup({ locale: 'vi' });
    expect(screen.getByLabelText('Văn bản hoặc liên kết')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tạo mã' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Tải PNG' })).toBeDisabled();
  });
});

describe('validation', () => {
  it.each(['', '   ', '\n\t'])('shows an inline error for empty input %j', async (typed) => {
    const { user, input } = setup();
    if (typed) {
      await user.click(input);
      await user.paste(typed);
    }
    await user.click(generateButton());
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Enter some text or a link first.');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(alert.id);
    expect(input).toHaveFocus();
    expect(renderer.renderQrToCanvas).not.toHaveBeenCalled();
  });

  it('clears the error as soon as the visitor edits the text', async () => {
    const { user, input } = setup();
    await user.click(generateButton());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.type(input, 'a');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(input).not.toHaveAttribute('aria-invalid');
  });

  it('refuses text over the limit and says how far over it is', async () => {
    const { user, input } = setup();
    await user.click(input);
    await user.paste('ứ'.repeat(778)); // 778 characters, 2334 bytes
    await user.click(generateButton());
    expect(screen.getByRole('alert')).toHaveTextContent(
      `This is too long for a QR code: 2334 bytes, and the limit is ${QR_MAX_BYTES}.`,
    );
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(renderer.renderQrToCanvas).not.toHaveBeenCalled();
  });

  it('accepts text of exactly the limit', async () => {
    const { user, input } = setup();
    await user.click(input);
    await user.paste('ứ'.repeat(777)); // 2331 bytes
    await user.click(generateButton());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    await waitFor(() => expect(renderer.renderQrToCanvas).toHaveBeenCalledTimes(1));
  });

  it('shows the live size in UTF-8 bytes', async () => {
    const { user, input } = setup();
    expect(screen.getByText(`0 / ${QR_MAX_BYTES} bytes`)).toBeInTheDocument();
    await user.type(input, 'abc');
    expect(screen.getByText(`3 / ${QR_MAX_BYTES} bytes`)).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, 'ứ');
    expect(screen.getByText(`3 / ${QR_MAX_BYTES} bytes`)).toBeInTheDocument();
    await user.click(input);
    await user.paste('đ');
    expect(screen.getByText(`5 / ${QR_MAX_BYTES} bytes`)).toBeInTheDocument();
  });

  it('measures the trimmed text, which is what gets encoded', async () => {
    const { user, input } = setup();
    await user.click(input);
    await user.paste('  hi  ');
    expect(screen.getByText(`2 / ${QR_MAX_BYTES} bytes`)).toBeInTheDocument();
  });
});

describe('generating', () => {
  it('draws the trimmed text when Enter is pressed in the input', async () => {
    const { user, input } = setup();
    await user.type(input, '  https://github.com/ngtuananh1909  {Enter}');
    await waitFor(() => expect(renderer.renderQrToCanvas).toHaveBeenCalledTimes(1));
    expect(renderer.renderQrToCanvas).toHaveBeenCalledWith(
      canvas(),
      'https://github.com/ngtuananh1909',
    );
  });

  it('draws when the Generate button is pressed', async () => {
    const { user, input } = setup();
    await user.type(input, 'hello');
    await user.click(generateButton());
    await waitFor(() => expect(renderer.renderQrToCanvas).toHaveBeenCalledWith(canvas(), 'hello'));
  });

  it('shows the code, names it, announces it and enables Download', async () => {
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    const image = await screen.findByRole('img', { name: 'QR code for: hello' });
    expect(image).toBe(canvas());
    expect(image).not.toHaveAttribute('hidden');
    expect(screen.getByRole('status')).toHaveTextContent('QR code generated.');
    expect(downloadButton()).toBeEnabled();
    expect(screen.queryByText('Your QR code appears here.')).not.toBeInTheDocument();
  });

  it('does not enable Download until the drawing has finished', async () => {
    let finish!: () => void;
    renderer.renderQrToCanvas.mockReturnValueOnce(
      new Promise<undefined>((resolve) => {
        finish = () => resolve(undefined);
      }),
    );
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    expect(downloadButton()).toBeDisabled();
    finish();
    await waitFor(() => expect(downloadButton()).toBeEnabled());
  });

  it('shortens a very long text in the image description without breaking an emoji', async () => {
    const { user, input } = setup();
    await user.click(input);
    await user.paste('😀'.repeat(200));
    await user.keyboard('{Enter}');
    const image = await screen.findByRole('img');
    const label = image.getAttribute('aria-label')!;
    expect(label.length).toBeLessThan(200);
    expect(label.endsWith('…')).toBe(true);
    expect(label).not.toMatch(/[\ud800-\udbff](?![\udc00-\udfff])/); // no half of a surrogate pair
  });

  it('tells the visitor when the text changed after the code was made', async () => {
    const { user, input } = setup();
    await user.type(input, 'one{Enter}');
    await screen.findByRole('img');
    expect(screen.queryByText(en.qr.stale)).not.toBeInTheDocument();
    await user.type(input, 'two');
    expect(screen.getByText(en.qr.stale)).toBeInTheDocument();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(screen.queryByText(en.qr.stale)).not.toBeInTheDocument());
    expect(renderer.renderQrToCanvas).toHaveBeenLastCalledWith(canvas(), 'onetwo');
  });

  it('does not call text that only differs by whitespace a change', async () => {
    const { user, input } = setup();
    await user.type(input, 'one{Enter}');
    await screen.findByRole('img');
    await user.type(input, '   ');
    expect(screen.queryByText(en.qr.stale)).not.toBeInTheDocument();
  });

  it('reports a drawing failure and keeps Download disabled', async () => {
    renderer.renderQrToCanvas.mockRejectedValueOnce(new Error('boom'));
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent(en.qr.errors.renderFailed);
    expect(downloadButton()).toBeDisabled();
    expect(canvas()).toHaveAttribute('hidden');
  });

  // Two quick presses: the slower first drawing must not overwrite the second one.
  it('keeps only the latest request when drawings finish out of order', async () => {
    const pending: Array<() => void> = [];
    renderer.renderQrToCanvas.mockImplementation(
      () =>
        new Promise<undefined>((resolve) => {
          pending.push(() => resolve(undefined));
        }),
    );
    const { user, input } = setup();
    await user.type(input, 'first{Enter}');
    await waitFor(() => expect(pending).toHaveLength(1));
    await user.clear(input);
    await user.type(input, 'second{Enter}');
    await waitFor(() => expect(pending).toHaveLength(2));

    pending[1]!(); // the second finishes first
    await screen.findByRole('img', { name: 'QR code for: second' });
    pending[0]!(); // the first finishes late and must change nothing
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.getByRole('img')).toHaveAccessibleName('QR code for: second');
    expect(downloadButton()).toBeEnabled();
  });
});

describe('Clear', () => {
  it('empties the field, the error and the preview, and returns focus to the input', async () => {
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    await screen.findByRole('img');
    await user.click(clearButton());
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(canvas()).toHaveAttribute('hidden');
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(downloadButton()).toBeDisabled();
    expect(screen.getByText('Your QR code appears here.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Cleared.');
  });

  it('removes an error message', async () => {
    const { user } = setup();
    await user.click(generateButton());
    expect(screen.getByRole('alert')).toBeInTheDocument();
    await user.click(clearButton());
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('discards a drawing that was still in progress', async () => {
    let finish!: () => void;
    renderer.renderQrToCanvas.mockReturnValueOnce(
      new Promise<undefined>((resolve) => {
        finish = () => resolve(undefined);
      }),
    );
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    await user.click(clearButton());
    finish();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(downloadButton()).toBeDisabled();
  });
});

describe('Download', () => {
  it('saves the drawn canvas as a PNG', async () => {
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    await waitFor(() => expect(downloadButton()).toBeEnabled());
    await user.click(downloadButton());
    expect(renderer.downloadCanvasAsPng).toHaveBeenCalledWith(canvas(), 'qrcode-billy.png');
  });

  it('tells the visitor when saving fails', async () => {
    renderer.downloadCanvasAsPng.mockRejectedValueOnce(new Error('no png'));
    const { user, input } = setup();
    await user.type(input, 'hello{Enter}');
    await waitFor(() => expect(downloadButton()).toBeEnabled());
    await user.click(downloadButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(en.qr.errors.downloadFailed);
  });
});

describe('hostile input (review focus 3 applies to the terminal; the same rule holds here)', () => {
  it('shows markup as text and never as elements', async () => {
    const { user, input } = setup();
    const hostile = '<img src=x onerror=alert(1)><script>alert(2)</script>';
    await user.click(input);
    await user.paste(hostile);
    await user.keyboard('{Enter}');
    const image = await screen.findByRole('img');
    expect(image).toHaveAccessibleName(`QR code for: ${hostile}`);
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('script')).toBeNull();
    expect(renderer.renderQrToCanvas).toHaveBeenCalledWith(canvas(), hostile);
  });

  it('keeps line breaks pasted into the single-line field out of the encoded text', async () => {
    const { input } = setup();
    fireEvent.change(input, { target: { value: 'a\nb' } });
    // A single-line input drops the break itself; whatever remains is what gets encoded.
    expect(input.value).not.toContain('\n');
  });
});
