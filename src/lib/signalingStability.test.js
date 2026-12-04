import { expect, test } from 'vitest';
import {
  isDataChannelHealthy,
  isStaleNegotiationGeneration,
  shouldPreserveConnectedCallOnPeerJoined,
} from './signalingStability';

test('preserves connected call on peer-joined only when peerClientId matches', () => {
  expect(
    shouldPreserveConnectedCallOnPeerJoined({
      connectionState: 'connected',
      incomingPeerClientId: 'peer-1',
      activePeerClientId: 'peer-1',
    }),
  ).toBe(true);

  expect(
    shouldPreserveConnectedCallOnPeerJoined({
      connectionState: 'connected',
      incomingPeerClientId: 'peer-2',
      activePeerClientId: 'peer-1',
    }),
  ).toBe(false);

  expect(
    shouldPreserveConnectedCallOnPeerJoined({
      connectionState: 'connected',
      incomingPeerClientId: null,
      activePeerClientId: 'peer-1',
    }),
  ).toBe(false);

  expect(
    shouldPreserveConnectedCallOnPeerJoined({
      connectionState: 'disconnected',
      incomingPeerClientId: 'peer-1',
      activePeerClientId: 'peer-1',
    }),
  ).toBe(false);
});

test('flags only positive integer generations older than the active generation', () => {
  expect(isStaleNegotiationGeneration(1, 2)).toBe(true);
  expect(isStaleNegotiationGeneration(2, 2)).toBe(false);
  expect(isStaleNegotiationGeneration(3, 2)).toBe(false);
  expect(isStaleNegotiationGeneration(undefined, 2)).toBe(false);
  expect(isStaleNegotiationGeneration(null, 2)).toBe(false);
  expect(isStaleNegotiationGeneration(0, 2)).toBe(false);
  expect(isStaleNegotiationGeneration(1, 0)).toBe(false);
});

test('checks whether both WebRTC transport and DataChannel are open', () => {
  expect(isDataChannelHealthy('connected', 'open')).toBe(true);
  expect(isDataChannelHealthy('connected', 'closed')).toBe(false);
  expect(isDataChannelHealthy('disconnected', 'open')).toBe(false);
});
