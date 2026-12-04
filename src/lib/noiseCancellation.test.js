import { expect, test, vi } from 'vitest';
import {
  VOICE_HIGHPASS_HZ,
  VOICE_LOWPASS_HZ,
  applyNoiseCancellationToTrack,
  buildMicrophoneAudioConstraints,
  createVoiceProcessingChain,
} from './noiseCancellation';

test('builds microphone constraints with noise cancellation and optional deviceId', () => {
  expect(buildMicrophoneAudioConstraints({ noiseCancellation: true })).toEqual({
    echoCancellation: { ideal: true },
    noiseSuppression: { ideal: true },
    autoGainControl: { ideal: true },
  });

  expect(
    buildMicrophoneAudioConstraints({
      deviceId: 'mic-42',
      noiseCancellation: false,
    }),
  ).toEqual({
    deviceId: { exact: 'mic-42' },
    echoCancellation: { ideal: false },
    noiseSuppression: { ideal: false },
    autoGainControl: { ideal: false },
  });
});

test('applies noise cancellation constraints to an active audio track', async () => {
  const applyConstraints = vi.fn(() => Promise.resolve());
  const applied = await applyNoiseCancellationToTrack(
    { applyConstraints },
    true,
  );

  expect(applied).toBe(true);
  expect(applyConstraints).toHaveBeenCalledWith({
    echoCancellation: true,
    noiseSuppression: true,
    autoGainControl: true,
  });
});

test('wires and bypasses the Web Audio voice-isolation chain when toggled', () => {
  const createNode = (label) => ({
    label,
    type: null,
    frequency: { value: 0 },
    Q: { value: 0 },
    threshold: { value: 0 },
    knee: { value: 0 },
    ratio: { value: 0 },
    attack: { value: 0 },
    release: { value: 0 },
    connectedTo: [],
    connect(target) {
      this.connectedTo.push(target);
      return target;
    },
    disconnect() {
      this.connectedTo = [];
    },
  });

  const filters = [];
  const context = {
    createBiquadFilter: () => {
      const node = createNode(`filter-${filters.length}`);
      filters.push(node);
      return node;
    },
    createDynamicsCompressor: () => createNode('compressor'),
  };
  const source = createNode('source');
  const gain = createNode('gain');
  const destination = createNode('destination');

  const chain = createVoiceProcessingChain(context, {
    source,
    gain,
    destination,
  });

  expect(chain.setEnabled(true)).toBe('filtered');
  expect(chain.highpass.type).toBe('highpass');
  expect(chain.highpass.frequency.value).toBe(VOICE_HIGHPASS_HZ);
  expect(chain.lowpass.type).toBe('lowpass');
  expect(chain.lowpass.frequency.value).toBe(VOICE_LOWPASS_HZ);
  expect(source.connectedTo).toEqual([chain.highpass]);
  expect(chain.highpass.connectedTo).toEqual([chain.lowpass]);
  expect(chain.lowpass.connectedTo).toEqual([chain.compressor]);
  expect(chain.compressor.connectedTo).toEqual([gain]);
  expect(gain.connectedTo).toEqual([destination]);

  expect(chain.setEnabled(false)).toBe('direct');
  expect(source.connectedTo).toEqual([gain]);
  expect(gain.connectedTo).toEqual([destination]);
});
