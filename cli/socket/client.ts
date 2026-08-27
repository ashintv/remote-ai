import WebSocket from "ws";
import { Logger } from "../app/logger.js";
import type { OutboundMessage, InboundMessage } from "../agents/types.js";

const logger = new Logger(import.meta.url);

const PING_INTERVAL_MS = 20_000;
const RECONNECT_DELAY_MS = 3_000;
const MAX_RECONNECT_ATTEMPTS = 5;

export type InboundHandler = (msg: InboundMessage) => void;

export class RelayClient {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectAttempts = 0;
  private destroyed = false;

  constructor(
    private readonly url: string,
    private readonly token: string,
    private readonly onMessage: InboundHandler,
    private readonly onReady: () => void
  ) {}

  connect(): void {
    if (this.destroyed) return;

    logger.info(`Connecting to relay: ${this.url}`);

    this.ws = new WebSocket(this.url, {
      headers: { Authorization: `Bearer ${this.token}` },
    });

    this.ws.on("open", () => {
      logger.info("Relay connection established");
      this.reconnectAttempts = 0;
      this.startPing();
      this.onReady();
    });

    this.ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as InboundMessage;
        if (msg.type === "ping") {
          this.send({ type: "pong" });
          return;
        }
        this.onMessage(msg);
      } catch {
        logger.warn(`Received non-JSON message from relay — ignored`);
      }
    });

    this.ws.on("close", (code, reason) => {
      logger.warn(`Relay connection closed (${code}: ${reason.toString()})`);
      this.stopPing();
      this.scheduleReconnect();
    });

    this.ws.on("error", (err) => {
      logger.error(`Relay WS error: ${err.message}`);
    });
  }

  send(msg: OutboundMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    } else {
      logger.warn(`Cannot send — relay not connected (type: ${msg.type})`);
    }
  }

  destroy(): void {
    this.destroyed = true;
    this.stopPing();
    this.ws?.close();
    this.ws = null;
  }

  private startPing(): void {
    this.pingTimer = setInterval(() => {
      this.send({ type: "pong" }); // keep-alive
    }, PING_INTERVAL_MS);
  }

  private stopPing(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.destroyed) return;
    if (this.reconnectAttempts >= MAX_RECONNECT_ATTEMPTS) {
      logger.error("Max reconnect attempts reached — giving up");
      return;
    }
    this.reconnectAttempts++;
    logger.info(`Reconnecting in ${RECONNECT_DELAY_MS}ms (attempt ${this.reconnectAttempts})`);
    setTimeout(() => this.connect(), RECONNECT_DELAY_MS);
  }
}
