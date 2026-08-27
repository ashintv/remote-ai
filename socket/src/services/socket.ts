import type { WebSocket as WS } from "ws";
import { WebSocketServer } from "ws";
import type { IncomingMessage, Server } from "http";
import { Logger } from "./logger.js";
import type { Room, RoomStore, ClientType } from "./rooms.js";

const logger = new Logger(import.meta.url);

// Attached by auth middleware onto the request
export interface AuthenticatedRequest extends IncomingMessage {
  room?: Room;
  client_type?: ClientType;
}

// ─── Pipe logic ───────────────────────────────────────────────────────────────

function getOtherSocket(room: Room, clientType: ClientType): WS | null {
  if (clientType === "cli") return room.web_connection.socket;
  return room.cli_connection.socket;
}

function handleMessage(
  room: Room,
  clientType: ClientType,
  data: Buffer | ArrayBuffer | Buffer[],
  store: RoomStore
): void {
  const peer = getOtherSocket(room, clientType);
  if (peer && peer.readyState === 1 /* OPEN */) {
    peer.send(data);
  } else {
    logger.warn(
      `[${room.room_id}] peer (${clientType === "cli" ? "web" : "cli"}) not ready — message dropped`
    );
  }
  // Persist updated room state (socket refs are not serialisable so we skip them in redis)
  void store.set(room);
}

function handleClose(
  room: Room,
  clientType: ClientType,
  store: RoomStore
): void {
  if (clientType === "cli") {
    room.cli_connection.status = "disconnected";
    room.cli_connection.socket = null;
  } else {
    room.web_connection.status = "disconnected";
    room.web_connection.socket = null;
  }
  logger.info(`[${room.room_id}] ${clientType} disconnected`);
  void store.set(room);
}

// ─── Attach to HTTP server ────────────────────────────────────────────────────

export function attachWebSocketServer(
  httpServer: Server,
  store: RoomStore,
  authenticate: (req: IncomingMessage) => Promise<{ room: Room; client_type: ClientType } | null>
): void {
  const wss = new WebSocketServer({ noServer: true });

  // HTTP upgrade handshake
  httpServer.on("upgrade", (req: IncomingMessage, socket, head) => {
    if (req.url !== "/socket") {
      socket.destroy();
      return;
    }

    authenticate(req).then((result) => {
      if (!result) {
        socket.write("HTTP/1.1 401 Unauthorized\r\n\r\n");
        socket.destroy();
        logger.warn("WS upgrade rejected — invalid token");
        return;
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit("connection", ws, req, result);
      });
    }).catch((err: unknown) => {
      socket.write("HTTP/1.1 500 Internal Server Error\r\n\r\n");
      socket.destroy();
      logger.error(`WS upgrade error: ${err instanceof Error ? err.message : String(err)}`);
    });
  });

  // New connection
  wss.on("connection", (ws: WS, _req: IncomingMessage, result: { room: Room; client_type: ClientType }) => {
    const { room, client_type } = result;
    logger.info(`[${room.room_id}] ${client_type} connected`);

    if (client_type === "cli") {
      room.cli_connection.socket = ws;
      room.cli_connection.status = "connected";
    } else {
      room.web_connection.socket = ws;
      room.web_connection.status = "connected";
    }
    void store.set(room);

    ws.on("message", (data) => {
      handleMessage(room, client_type, data as Buffer, store);
    });

    ws.on("close", () => {
      handleClose(room, client_type, store);
    });

    ws.on("error", (err) => {
      logger.error(`[${room.room_id}] ${client_type} socket error: ${err.message}`);
    });
  });

  logger.info("WebSocketServer attached to HTTP server on path /socket");
}
