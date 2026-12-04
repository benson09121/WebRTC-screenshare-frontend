import { useEffect, useRef, useState } from 'react';

const BASE_RECONNECT_DELAY_MS = 500;
const MAX_RECONNECT_DELAY_MS = 10000;
const HEARTBEAT_INTERVAL_MS = 25000;
const HEARTBEAT_TIMEOUT_MS = 10000;

export const useSignaling = (url) => {
  const [status, setStatus] = useState('connecting');
  const [ws, setWs] = useState(null);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const attemptRef = useRef(0);

  useEffect(() => {
    let active = true;
    let reconnectTimer = null;
    let heartbeatInterval = null;
    let pongTimeout = null;
    let currentSocket = null;
    let removeMessageListener = null;

    const clearHeartbeat = () => {
      if (heartbeatInterval) {
        window.clearInterval(heartbeatInterval);
        heartbeatInterval = null;
      }
      if (pongTimeout) {
        window.clearTimeout(pongTimeout);
        pongTimeout = null;
      }
      if (removeMessageListener) {
        removeMessageListener();
        removeMessageListener = null;
      }
    };

    const scheduleReconnect = () => {
      if (!active || reconnectTimer) return;

      const delay = Math.min(
        MAX_RECONNECT_DELAY_MS,
        BASE_RECONNECT_DELAY_MS * 2 ** attemptRef.current,
      );
      attemptRef.current += 1;
      setReconnectAttempt(attemptRef.current);
      setStatus('reconnecting');
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        connect();
      }, delay);
    };

    const sendPing = (socket) => {
      if (
        !active ||
        currentSocket !== socket ||
        socket.readyState !== WebSocket.OPEN
      )
        return;

      try {
        socket.send(JSON.stringify({ type: 'ping', ts: Date.now() }));
      } catch {
        socket.close();
        return;
      }

      if (!pongTimeout) {
        pongTimeout = window.setTimeout(() => {
          pongTimeout = null;
          if (
            active &&
            currentSocket === socket &&
            socket.readyState === WebSocket.OPEN
          ) {
            socket.close();
          }
        }, HEARTBEAT_TIMEOUT_MS);
      }
    };

    const connect = () => {
      if (!active) return;

      clearHeartbeat();
      setStatus(attemptRef.current > 0 ? 'reconnecting' : 'connecting');
      const socket = new WebSocket(url);
      currentSocket = socket;

      const handleSocketActivity = () => {
        if (pongTimeout) {
          window.clearTimeout(pongTimeout);
          pongTimeout = null;
        }
      };

      socket.addEventListener?.('message', handleSocketActivity);
      removeMessageListener = () => {
        socket.removeEventListener?.('message', handleSocketActivity);
      };

      socket.onopen = () => {
        if (!active || currentSocket !== socket) return;
        attemptRef.current = 0;
        setReconnectAttempt(0);
        setWs(socket);
        setStatus('connected');
        heartbeatInterval = window.setInterval(
          () => sendPing(socket),
          HEARTBEAT_INTERVAL_MS,
        );
      };

      socket.onerror = () => {
        if (!active || currentSocket !== socket) return;
        socket.close();
      };

      socket.onclose = () => {
        if (!active || currentSocket !== socket) return;
        clearHeartbeat();
        setWs((current) => (current === socket ? null : current));
        scheduleReconnect();
      };
    };

    const reconnectNow = () => {
      if (
        !active ||
        currentSocket?.readyState === WebSocket.OPEN ||
        currentSocket?.readyState === WebSocket.CONNECTING
      )
        return;
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      reconnectTimer = null;
      connect();
    };

    const handleVisibilityChange = () => {
      if (!active || document.visibilityState !== 'visible') return;
      if (currentSocket?.readyState === WebSocket.OPEN) {
        sendPing(currentSocket);
      } else {
        reconnectNow();
      }
    };

    window.addEventListener('online', reconnectNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    connect();

    return () => {
      active = false;
      window.removeEventListener('online', reconnectNow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
      clearHeartbeat();
      if (currentSocket) {
        currentSocket.onopen = null;
        currentSocket.onclose = null;
        currentSocket.onerror = null;
        currentSocket.close();
      }
    };
  }, [url]);

  return { status, ws, reconnectAttempt };
};
