import { expect, test } from 'vitest';
import { extractClipboardImageFile } from './chatMedia';

test('extracts an image file from clipboardData.items', () => {
  const fakeFile = { name: 'image.png', type: 'image/png' };
  const clipboardData = {
    items: [
      { kind: 'string', type: 'text/plain', getAsFile: () => null },
      { kind: 'file', type: 'image/png', getAsFile: () => fakeFile },
    ],
    files: [],
  };

  expect(extractClipboardImageFile(clipboardData)).toBe(fakeFile);
});

test('falls back to clipboardData.files when items are unavailable', () => {
  const fakeFile = { name: 'clip.webp', type: 'image/webp' };
  const clipboardData = {
    items: [],
    files: [{ name: 'notes.txt', type: 'text/plain' }, fakeFile],
  };

  expect(extractClipboardImageFile(clipboardData)).toBe(fakeFile);
});

test('returns null when clipboard contains only text', () => {
  const clipboardData = {
    items: [{ kind: 'string', type: 'text/plain', getAsFile: () => null }],
    files: [],
  };

  expect(extractClipboardImageFile(clipboardData)).toBeNull();
  expect(extractClipboardImageFile(null)).toBeNull();
});
