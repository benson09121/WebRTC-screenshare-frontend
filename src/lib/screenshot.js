const pad2 = (value) => String(value).padStart(2, '0');

export const SCREENSHOT_DELAY_OPTIONS = Object.freeze([0, 3, 5, 10]);

export const normalizeScreenshotDelay = (value) => {
  const numeric = Number(value);
  return SCREENSHOT_DELAY_OPTIONS.includes(numeric) ? numeric : 0;
};

export const formatScreenshotDelayLabel = (seconds) => {
  const normalized = normalizeScreenshotDelay(seconds);
  return normalized === 0 ? 'Instant (0s)' : `${normalized}s`;
};

export const buildScreenshotFilename = (label = 'stage', now = new Date()) => {
  const date = now instanceof Date ? now : new Date(now);
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const safeLabel =
    String(label || 'stage')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32) || 'stage';

  const year = safeDate.getFullYear();
  const month = pad2(safeDate.getMonth() + 1);
  const day = pad2(safeDate.getDate());
  const hours = pad2(safeDate.getHours());
  const minutes = pad2(safeDate.getMinutes());
  const seconds = pad2(safeDate.getSeconds());

  return `pairbeam-${safeLabel}-${year}-${month}-${day}-${hours}${minutes}${seconds}.png`;
};

export const dataUrlToBlob = (dataUrl) => {
  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:')) return null;
  const [header, payload] = dataUrl.split(',');
  if (!header || typeof payload !== 'string') return null;
  const mimeMatch = header.match(/^data:([^;]+)/i);
  const mimeType = mimeMatch?.[1] || 'image/png';
  const binary = globalThis.atob(payload);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mimeType });
};

const canvasToPngBlob = (canvas) =>
  new Promise((resolve, reject) => {
    try {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => {
          if (blob) {
            resolve(blob);
            return;
          }
          try {
            const fallback = dataUrlToBlob(canvas.toDataURL('image/png'));
            if (fallback) resolve(fallback);
            else reject(new Error('The video frame could not be encoded.'));
          } catch {
            reject(
              new Error(
                'This video source cannot be captured due to browser security restrictions.',
              ),
            );
          }
        }, 'image/png');
        return;
      }

      const fallback = dataUrlToBlob(canvas.toDataURL('image/png'));
      if (fallback) resolve(fallback);
      else reject(new Error('The video frame could not be encoded.'));
    } catch {
      reject(
        new Error(
          'This video source cannot be captured due to browser security restrictions.',
        ),
      );
    }
  });

const drawSubtitleOverlay = (context, width, height, subtitleText) => {
  const lines = String(subtitleText || '')
    .trim()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 4);
  if (!lines.length) return;

  const fontSize = Math.max(16, Math.round(height * 0.034));
  const lineHeight = Math.round(fontSize * 1.35);
  const paddingX = Math.round(fontSize * 0.7);
  const paddingY = Math.round(fontSize * 0.45);

  context.save();
  context.font = `600 ${fontSize}px Inter, system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';

  const measuredWidths = lines.map(
    (line) =>
      context.measureText?.(line)?.width || line.length * fontSize * 0.55,
  );
  const boxWidth = Math.min(
    width - paddingX * 2,
    Math.max(...measuredWidths) + paddingX * 2,
  );
  const boxHeight = lines.length * lineHeight + paddingY * 2;
  const boxX = (width - boxWidth) / 2;
  const boxY = Math.max(
    paddingY,
    height - boxHeight - Math.round(height * 0.06),
  );

  context.fillStyle = 'rgba(0, 0, 0, 0.78)';
  context.fillRect(boxX, boxY, boxWidth, boxHeight);

  context.fillStyle = '#ffffff';
  lines.forEach((line, index) => {
    const lineY = boxY + paddingY + (index + 0.5) * lineHeight;
    context.fillText(line, width / 2, lineY);
  });
  context.restore();
};

export const captureVideoFrame = async ({
  video,
  mirrored = false,
  subtitleText = '',
  label = 'stage',
  now = new Date(),
  createCanvas = () => document.createElement('canvas'),
} = {}) => {
  const width = Number(video?.videoWidth) || 0;
  const height = Number(video?.videoHeight) || 0;
  if (!video || width <= 0 || height <= 0) {
    throw new Error('No active video frame is ready to capture.');
  }

  const canvas = createCanvas();
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext?.('2d');
  if (!context) {
    throw new Error('Screenshot capture is unavailable in this browser.');
  }

  try {
    if (mirrored) {
      context.save?.();
      context.translate?.(width, 0);
      context.scale?.(-1, 1);
      context.drawImage(video, 0, 0, width, height);
      context.restore?.();
    } else {
      context.drawImage(video, 0, 0, width, height);
    }

    if (typeof subtitleText === 'string' && subtitleText.trim()) {
      drawSubtitleOverlay(context, width, height, subtitleText);
    }
  } catch {
    throw new Error(
      'This video source cannot be captured due to browser security restrictions.',
    );
  }

  const blob = await canvasToPngBlob(canvas);
  return {
    blob,
    filename: buildScreenshotFilename(label, now),
    width,
    height,
  };
};

export const downloadScreenshotBlob = (blob, filename) => {
  if (!blob || typeof document === 'undefined' || !URL?.createObjectURL) {
    return false;
  }
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = filename || 'pairbeam-screenshot.png';
  anchor.rel = 'noopener';
  anchor.style.display = 'none';
  document.body?.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 1000);
  return true;
};

export const copyScreenshotBlobToClipboard = async (blob) => {
  if (
    !blob ||
    typeof navigator === 'undefined' ||
    typeof navigator.clipboard?.write !== 'function' ||
    typeof globalThis.ClipboardItem !== 'function'
  ) {
    return false;
  }
  try {
    const mimeType = blob.type || 'image/png';
    await navigator.clipboard.write([
      new globalThis.ClipboardItem({ [mimeType]: blob }),
    ]);
    return true;
  } catch {
    return false;
  }
};
