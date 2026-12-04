import { expect, test, vi } from 'vitest';
import {
  SCREENSHOT_DELAY_OPTIONS,
  buildScreenshotFilename,
  captureVideoFrame,
  copyScreenshotBlobToClipboard,
  downloadScreenshotBlob,
  formatScreenshotDelayLabel,
  normalizeScreenshotDelay,
} from './screenshot';

test('normalizes screenshot timer delays to 0, 3, 5, or 10 seconds', () => {
  expect(SCREENSHOT_DELAY_OPTIONS).toEqual([0, 3, 5, 10]);
  expect(normalizeScreenshotDelay(0)).toBe(0);
  expect(normalizeScreenshotDelay(3)).toBe(3);
  expect(normalizeScreenshotDelay('5')).toBe(5);
  expect(normalizeScreenshotDelay(10)).toBe(10);
  expect(normalizeScreenshotDelay(7)).toBe(0);
  expect(normalizeScreenshotDelay(null)).toBe(0);
  expect(formatScreenshotDelayLabel(0)).toBe('Instant (0s)');
  expect(formatScreenshotDelayLabel(3)).toBe('3s');
  expect(formatScreenshotDelayLabel(5)).toBe('5s');
  expect(formatScreenshotDelayLabel(10)).toBe('10s');
});

test('builds a sanitized, timestamped PNG filename', () => {
  const date = new Date(2026, 10, 6, 22, 5, 9);
  expect(buildScreenshotFilename('Their screen', date)).toBe(
    'pairbeam-their-screen-2026-11-06-220509.png',
  );
  expect(buildScreenshotFilename('   ', date)).toBe(
    'pairbeam-stage-2026-11-06-220509.png',
  );
});

test('rejects capture when the video has no decoded dimensions', async () => {
  await expect(
    captureVideoFrame({ video: { videoWidth: 0, videoHeight: 0 } }),
  ).rejects.toThrow('No active video frame is ready to capture.');
});

test('captures a video frame at intrinsic resolution and respects mirroring', async () => {
  const drawImage = vi.fn();
  const translate = vi.fn();
  const scale = vi.fn();
  const fillText = vi.fn();
  const context = {
    save: vi.fn(),
    restore: vi.fn(),
    translate,
    scale,
    drawImage,
    fillRect: vi.fn(),
    fillText,
    measureText: vi.fn(() => ({ width: 120 })),
  };
  const fakeBlob = new Blob(['png-bytes'], { type: 'image/png' });
  const createCanvas = () => ({
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob: (callback) => callback(fakeBlob),
  });

  const video = { videoWidth: 1920, videoHeight: 1080 };
  const result = await captureVideoFrame({
    video,
    mirrored: true,
    subtitleText: 'Hello there',
    label: 'Your movie',
    now: new Date(2026, 10, 6, 22, 10, 0),
    createCanvas,
  });

  expect(result.width).toBe(1920);
  expect(result.height).toBe(1080);
  expect(result.blob).toBe(fakeBlob);
  expect(result.filename).toBe('pairbeam-your-movie-2026-11-06-221000.png');
  expect(translate).toHaveBeenCalledWith(1920, 0);
  expect(scale).toHaveBeenCalledWith(-1, 1);
  expect(drawImage).toHaveBeenCalledWith(video, 0, 0, 1920, 1080);
  expect(fillText).toHaveBeenCalled();
});

test('copies a captured PNG blob to the clipboard when supported', async () => {
  const write = vi.fn(() => Promise.resolve());
  const originalNavigator = globalThis.navigator;
  const originalClipboardItem = globalThis.ClipboardItem;

  class FakeClipboardItem {
    constructor(items) {
      this.items = items;
    }
  }

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { clipboard: { write } },
  });
  globalThis.ClipboardItem = FakeClipboardItem;

  try {
    const blob = new Blob(['png'], { type: 'image/png' });
    const copied = await copyScreenshotBlobToClipboard(blob);
    expect(copied).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
  } finally {
    Object.defineProperty(globalThis, 'navigator', {
      configurable: true,
      value: originalNavigator,
    });
    globalThis.ClipboardItem = originalClipboardItem;
  }
});

test('downloads a screenshot blob via a temporary anchor element', () => {
  const click = vi.fn();
  const remove = vi.fn();
  const appendChild = vi.fn();
  const createObjectURL = vi.fn(() => 'blob:screenshot');
  const revokeObjectURL = vi.fn();

  const originalDocument = globalThis.document;
  const originalUrl = globalThis.URL;
  const originalWindow = globalThis.window;

  globalThis.URL = { ...originalUrl, createObjectURL, revokeObjectURL };
  globalThis.window = {
    ...originalWindow,
    setTimeout: (cb) => {
      cb();
      return 1;
    },
  };
  globalThis.document = {
    createElement: () => ({ style: {}, click, remove }),
    body: { appendChild },
  };

  try {
    const blob = new Blob(['png'], { type: 'image/png' });
    expect(downloadScreenshotBlob(blob, 'pairbeam-test.png')).toBe(true);
    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(appendChild).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();
    expect(remove).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:screenshot');
  } finally {
    globalThis.document = originalDocument;
    globalThis.URL = originalUrl;
    globalThis.window = originalWindow;
  }
});
