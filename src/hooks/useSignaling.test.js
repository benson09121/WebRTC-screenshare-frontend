// @vitest-environment jsdom

import React from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useSignaling } from './useSignaling';

const socketInstances = [];

class MockWebSocket {
  static CONNECTING = 0;
  static OPEN = 1;
  static CLOSING = 2;
  static CLOSED = 3;

  constructor(url) {
    this.url = url;
    this.readyState = MockWebSocket.CONNECTING;
    this.sent = [];
    this.listeners = new Map();
    this.onopen = null;
    this.onclose = null;
    this.onerror = null;
    this.onmessage = null;
    socketInstances.push(this);
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  send(payload) {
    this.sent.push(JSON.parse(payload));
  }

  open() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.();
  }

  receive(data) {
    const event = { data: JSON.stringify(data) };
    this.onmessage?.(event);
    for (const listener of this.listeners.get('message') || []) {
      listener(event);
    }
  }

  close() {
    if (this.readyState === MockWebSocket.CLOSED) return;
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.();
  }
}

const Probe = ({ url, onSocket }) => {
  const { status, ws } = useSignaling(url);
  React.useEffect(() => {
    onSocket?.(ws);
  }, [onSocket, ws]);
  return React.createElement('span', { 'data-testid': 'status' }, status);
};

beforeEach(() => {
  socketInstances.length = 0;
  vi.useFakeTimers();
  vi.stubGlobal('WebSocket', MockWebSocket);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('sends application pings every 25s, stays open on pong, and reconnects on timeout', () => {
  const onSocket = vi.fn();
  render(React.createElement(Probe, { url: 'wss://example.test', onSocket }));

  const first = socketInstances[0];
  act(() => {
    first.open();
  });
  expect(screen.getByTestId('status').textContent).toBe('connected');

  const externalOnMessage = vi.fn();
  first.onmessage = externalOnMessage;

  act(() => {
    vi.advanceTimersByTime(25000);
  });
  expect(first.sent).toHaveLength(1);
  expect(first.sent[0].type).toBe('ping');
  expect(typeof first.sent[0].ts).toBe('number');

  // Pong arrives within 10s, cancelling timeout and preserving external onmessage
  act(() => {
    vi.advanceTimersByTime(2000);
    first.receive({ type: 'pong', ts: first.sent[0].ts });
  });
  expect(externalOnMessage).toHaveBeenCalledTimes(1);
  expect(first.readyState).toBe(MockWebSocket.OPEN);

  // Advance past the rest of the first 10s window -> socket must remain open
  act(() => {
    vi.advanceTimersByTime(9000);
  });
  expect(first.readyState).toBe(MockWebSocket.OPEN);
  expect(screen.getByTestId('status').textContent).toBe('connected');

  // Next ping goes unanswered -> closes after 10s and transitions to reconnecting
  act(() => {
    vi.advanceTimersByTime(14000);
  });
  expect(first.sent).toHaveLength(2);

  act(() => {
    vi.advanceTimersByTime(10000);
  });
  expect(first.readyState).toBe(MockWebSocket.CLOSED);
  expect(screen.getByTestId('status').textContent).toBe('reconnecting');
});
