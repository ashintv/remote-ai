/**
 * mock_server.mjs
 *
 * Shared helper — starts a WebSocket server on a random port that acts as
 * the relay. Returns the port, a list of received messages, and helpers to
 * send messages to the connected CLI client.
 *
 * Usage:
 *   import { startMockRelay } from './mock_server.mjs';
 *   const relay = await startMockRelay();
 *   // relay.port, relay.received, relay.send(msg), relay.close()
 */

import { WebSocketServer } from 'ws';

/**
 * @typedef {{
 *   port: number,
 *   received: object[],
 *   send: (msg: object) => void,
 *   waitFor: (predicateOrType: string | ((msg: object) => boolean), timeoutMs?: number) => Promise<object>,
 *   close: () => Promise<void>
 * }} MockRelay
 */

/**
 * Start a mock relay WebSocket server.
 * @returns {Promise<MockRelay>}
 */
export function startMockRelay() {
  return new Promise((resolve, reject) => {
    const wss = new WebSocketServer({ port: 0 }); // OS picks a free port

    /** @type {import('ws').WebSocket | null} */
    let client = null;

    /** @type {object[]} */
    const received = [];

    /** @type {Array<(msg: object) => boolean>} */
    const waiters = [];

    wss.on('error', reject);

    wss.on('listening', () => {
      const addr = wss.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;

      wss.on('connection', (ws) => {
        client = ws;

        ws.on('message', (raw) => {
          let msg;
          try { msg = JSON.parse(raw.toString()); } catch { return; }
          received.push(msg);

          // wake up any waiters
          for (let i = waiters.length - 1; i >= 0; i--) {
            const cb = waiters[i];
            if (cb(msg)) {
              waiters.splice(i, 1);
            }
          }
        });

        ws.on('error', () => {}); // swallow client errors in tests
      });

      resolve({
        port,
        received,

        /** Send a JSON message to the connected CLI client */
        send(msg) {
          if (!client) throw new Error('No client connected');
          client.send(JSON.stringify(msg));
        },

        /**
         * Resolve when a message of the given type or matching predicate arrives.
         * Rejects after timeoutMs (default 15 000).
         */
        waitFor(predicateOrType, timeoutMs = 15_000) {
          const predicate = typeof predicateOrType === 'function'
            ? predicateOrType
            : (m) => m.type === predicateOrType;

          return new Promise((res, rej) => {
            // already in buffer?
            const existing = received.find(predicate);
            if (existing) { res(existing); return; }

            const timer = setTimeout(
              () => rej(new Error(`Timed out waiting for message (${predicateOrType})`)),
              timeoutMs
            );

            const waiter = (msg) => {
              if (predicate(msg)) {
                clearTimeout(timer);
                res(msg);
                return true;
              }
              return false;
            };
            waiters.push(waiter);
          });
        },

        /** Shut down the server */
        close() {
          return new Promise((res) => {
            client?.close();
            wss.close(() => res());
          });
        },
      });
    });
  });
}

