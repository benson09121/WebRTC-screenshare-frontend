/**
 * Determine whether an incoming `peer-joined` signaling event comes from the
 * same peer session while the WebRTC transport is still healthy.
 */
export const shouldPreserveConnectedCallOnPeerJoined = ({
  connectionState,
  incomingPeerClientId,
  activePeerClientId,
}) =>
  connectionState === 'connected' &&
  typeof incomingPeerClientId === 'string' &&
  incomingPeerClientId.length > 0 &&
  incomingPeerClientId === activePeerClientId;

/**
 * Determine whether an incoming signaling message belongs to a superseded
 * negotiation generation. Messages without a positive integer generation remain
 * accepted for backwards compatibility.
 */
export const isStaleNegotiationGeneration = (
  incomingGeneration,
  activeGeneration,
) =>
  Number.isInteger(incomingGeneration) &&
  incomingGeneration > 0 &&
  Number.isInteger(activeGeneration) &&
  activeGeneration > 0 &&
  incomingGeneration < activeGeneration;

/**
 * Determine whether the peer connection and encrypted chat data channel are
 * currently healthy and open.
 */
export const isDataChannelHealthy = (connectionState, dataChannelReadyState) =>
  connectionState === 'connected' && dataChannelReadyState === 'open';
