import { expect, test } from 'vitest';
import {
  DEFAULT_STUN_URLS,
  buildFallbackIceServers,
  deriveSignalingHttpOrigin,
  normalizeIceServersPayload,
} from './iceServers';

test('derives HTTP(S) origin from ws/wss signaling URLs', () => {
  expect(deriveSignalingHttpOrigin('ws://localhost:9080')).toBe(
    'http://localhost:9080',
  );
  expect(
    deriveSignalingHttpOrigin('wss://webrtc-screenshare-backend.onrender.com'),
  ).toBe('https://webrtc-screenshare-backend.onrender.com');
  expect(deriveSignalingHttpOrigin('not-a-url')).toBeNull();
});

test('validates and normalizes backend iceServers responses', () => {
  const valid = normalizeIceServersPayload({
    iceServers: [
      {
        urls: [
          'stun:stun.cloudflare.com:3478',
          'turn:turn.cloudflare.com:3478?transport=udp',
        ],
        username: 'xxxx',
        credential: 'yyyy',
      },
    ],
  });
  expect(valid).toEqual({
    iceServers: [
      {
        urls: [
          'stun:stun.cloudflare.com:3478',
          'turn:turn.cloudflare.com:3478?transport=udp',
        ],
        username: 'xxxx',
        credential: 'yyyy',
      },
    ],
  });

  expect(normalizeIceServersPayload({ iceServers: [] })).toBeNull();
  expect(normalizeIceServersPayload({ iceServers: [{ urls: [] }] })).toBeNull();
  expect(normalizeIceServersPayload(null)).toBeNull();
});

test('builds fallback ICE server config from env vars', () => {
  expect(buildFallbackIceServers({})).toEqual({
    iceServers: [{ urls: DEFAULT_STUN_URLS }],
  });

  expect(
    buildFallbackIceServers({
      VITE_TURN_URL:
        'turn:turn.cloudflare.com:3478?transport=udp, turns:turn.cloudflare.com:5349?transport=tcp',
      VITE_TURN_USERNAME: 'u',
      VITE_TURN_PASSWORD: 'p',
    }),
  ).toEqual({
    iceServers: [
      { urls: DEFAULT_STUN_URLS },
      {
        urls: [
          'turn:turn.cloudflare.com:3478?transport=udp',
          'turns:turn.cloudflare.com:5349?transport=tcp',
        ],
        username: 'u',
        credential: 'p',
      },
    ],
  });
});
