export const VOICE_HIGHPASS_HZ = 85;
export const VOICE_LOWPASS_HZ = 11000;

export const buildMicrophoneAudioConstraints = ({
  deviceId = '',
  noiseCancellation = true,
} = {}) => {
  const enabled = Boolean(noiseCancellation);
  const constraints = {
    echoCancellation: { ideal: enabled },
    noiseSuppression: { ideal: enabled },
    autoGainControl: { ideal: enabled },
  };
  if (typeof deviceId === 'string' && deviceId.trim()) {
    constraints.deviceId = { exact: deviceId.trim() };
  }
  return constraints;
};

export const applyNoiseCancellationToTrack = async (
  track,
  noiseCancellation = true,
) => {
  if (!track || typeof track.applyConstraints !== 'function') return false;
  const enabled = Boolean(noiseCancellation);
  try {
    await track.applyConstraints({
      echoCancellation: enabled,
      noiseSuppression: enabled,
      autoGainControl: enabled,
    });
    return true;
  } catch (error) {
    console.warn(
      'The browser could not apply microphone noise-cancellation constraints',
      error,
    );
    return false;
  }
};

export const createVoiceProcessingChain = (
  context,
  { source, gain, destination },
) => {
  const canFilter =
    typeof context?.createBiquadFilter === 'function' &&
    typeof context?.createDynamicsCompressor === 'function';

  const highpass = canFilter ? context.createBiquadFilter() : null;
  const lowpass = canFilter ? context.createBiquadFilter() : null;
  const compressor = canFilter ? context.createDynamicsCompressor() : null;

  if (highpass) {
    highpass.type = 'highpass';
    if (highpass.frequency) highpass.frequency.value = VOICE_HIGHPASS_HZ;
    if (highpass.Q) highpass.Q.value = 0.707;
  }

  if (lowpass) {
    lowpass.type = 'lowpass';
    if (lowpass.frequency) lowpass.frequency.value = VOICE_LOWPASS_HZ;
    if (lowpass.Q) lowpass.Q.value = 0.707;
  }

  if (compressor) {
    if (compressor.threshold) compressor.threshold.value = -28;
    if (compressor.knee) compressor.knee.value = 18;
    if (compressor.ratio) compressor.ratio.value = 3;
    if (compressor.attack) compressor.attack.value = 0.003;
    if (compressor.release) compressor.release.value = 0.2;
  }

  const disconnectInternal = () => {
    try {
      source?.disconnect?.();
    } catch {
      // Ignore if not connected
    }
    try {
      highpass?.disconnect?.();
    } catch {
      // Ignore if not connected
    }
    try {
      lowpass?.disconnect?.();
    } catch {
      // Ignore if not connected
    }
    try {
      compressor?.disconnect?.();
    } catch {
      // Ignore if not connected
    }
    try {
      gain?.disconnect?.();
    } catch {
      // Ignore if not connected
    }
  };

  const setEnabled = (enabled) => {
    disconnectInternal();
    if (enabled && canFilter && highpass && lowpass && compressor) {
      source.connect(highpass);
      highpass.connect(lowpass);
      lowpass.connect(compressor);
      compressor.connect(gain);
      gain.connect(destination);
      return 'filtered';
    }
    source.connect(gain);
    gain.connect(destination);
    return 'direct';
  };

  const dispose = () => {
    disconnectInternal();
  };

  return {
    highpass,
    lowpass,
    compressor,
    setEnabled,
    dispose,
  };
};
