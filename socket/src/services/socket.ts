import type { WebSocket as WS } from "ws";
import { WebSocketServer } from "ws";
import type { IncomingMessage, Server } from "http";
import { Logger } from "./logger.js";
import type { Room, RoomStore, ClientType, AgentName } from "./rooms.js";
import { isSkillAllowed, isModeAllowed } from "./rooms.js";

const logger = new Logger(import.meta.url);

// ─── Inbound message shapes (minimal, only what relay needs to inspect) ────────

interface AgentConfigMessage {
  type: "agent_config";
  agents: Record<string, unknown>;
}

interface SetModeMessage {
  type: "set_mode";
  agent: AgentName;
  mode: string;
}

interface PromptMessage {
  type: "prompt";
  agent: AgentName;
  skill?: string;
  mode?: string;
  session_id: string;
  content: string;
}

type InspectedMessage = AgentConfigMessage | SetModeMessage | PromptMessage | { type: string };

function parseMessage(raw: string): InspectedMessage | null {
  try {
    return JSON.parse(raw) as InspectedMessage;
  } catch {
    return null;
  }
}

// ─── Permission guard ─────────────────────────────────────────────────────────

function checkPermission(
  room: Room,
  msg: PromptMessage
): { allowed: true } | { allowed: false; reason: string } {
  const caps = room.agents[msg.agent];
  if (!caps) return { allowed: false, reason: `Agent "${msg.agent}" not registered in this room` };

  if (msg.skill && !isSkillAllowed(caps.permissions, msg.skill)) {
    return { allowed: false, reason: `Skill "${msg.skill}" is not permitted for agent "${msg.agent}"` };
  }

  const mode = msg.mode ?? caps.active_mode;
  if (mode && !isModeAllowed(caps.permissions, mode)) {
    return { allowed: false, reason: `Mode "${mode}" is not permitted for agent "${msg.agent}"` };
  }

  return { allowed: true };
}

// ─── Message routing ──────────────────────────────────────────────────────────

async function handleWebMessage(
  room: Room,
  data: string,
  cliSocket: WS | null,
  store: RoomStore
): Promise<void> {
  const msg = parseMessage(data);
  if (!msg) {
    logger.warn(`[${room.room_id}] invalid JSON from web — dropped`);
    return;
  }

  // set_mode — update room state, notify CLI, do not treat as prompt
  if (msg.type === "set_mode") {
    const m = msg as SetModeMessage;
    const caps = room.agents[m.agent];
    if (caps) {
      caps.active_mode = m.mode;
      await store.set(room);
      logger.info(`[${room.room_id}] mode for ${m.agent} set to "${m.mode}"`);
    }
    // forward to CLI so runner is aware
    if (cliSocket?.readyState === 1) cliSocket.send(data);
    return;
  }

  // prompt — enforce permissions then forward
  if (msg.type === "prompt") {
    const p = msg as PromptMessage;
    const check = checkPermission(room, p);
    if (!check.allowed) {
      logger.warn(`[${room.room_id}] permission denied: ${check.reason}`);
      // no webSocket ref here — caller handles the deny reply
      return;
    }
    if (cliSocket?.readyState === 1) {
      cliSocket.send(data);
    } else {
      logger.warn(`[${room.room_id}] CLI not connected — prompt dropped`);
    }
    return;
  }

  // everything else — forward as-is
  if (cliSocket?.readyState === 1) cliSocket.send(data);
}

async function handleCliMessage(
  room: Room,
  data: string,
  webSocket: WS | null,
  store: RoomStore
): Promise<void> {
  const msg = parseMessage(data);
  if (!msg) {
    logger.warn(`[${room.room_id}] invalid JSON from CLI — dropped`);
    return;
  }

  // agent_config — store capabilities into room.agents
  if (msg.type === "agent_config") {
    const ac = msg as AgentConfigMessage;
    for (const [agentName, caps] of Object.entries(ac.agents)) {
      (room.agents as Record<string, unknown>)[agentName] = caps;
    }
    await store.set(room);
    logger.info(`[${room.room_id}] agent_config stored: ${Object.keys(ac.agents).join(", ")}`);
    // forward to web so UI can build its controls
    if (webSocket?.readyState === 1) webSocket.send(data);
    return;
  }

  // everything else (agent_message, agent_error, pong) — forward to web
  if (webSocket?.readyState === 1) {
    webSocket.send(data);
  } else {
    logger.warn(`[${room.room_id}] web not connected — CLI message dropped`);
  }
}

// ─── Connection management ────────────────────────────────────────────────────

// ─── Connection management ────────────────────────────────────────────────────

function handleClose(room: Room, clientType: ClientType, store: RoomStore): void {
  if (clientType === "cli") {
    room.cli_connection.status = "disconnected";
    room.cli_connection.socket = null;
    if (room.web_connection.socket?.readyState === 1) {
      room.web_connection.socket.send(
        JSON.stringify({
          type: "status_update",
          status: "cli_disconnected",
          room_id: room.room_id,
        })
      );
    }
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

  httpServer.on("upgrade", (req: IncomingMessage, socket, head) => {
    let pathname = "";
    try {
      pathname = req.url ? new URL(req.url, "http://localhost").pathname : "";
    } catch {
      pathname = req.url?.split("?")[0] ?? "";
    }

    if (pathname !== "/socket") {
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

  wss.on("connection", (ws: WS, _req: IncomingMessage, result: { room: Room; client_type: ClientType }) => {
    const { room, client_type } = result;
    logger.info(`[${room.room_id}] ${client_type} connected`);

    if (client_type === "cli") {
      room.cli_connection.socket = ws;
      room.cli_connection.status = "connected";
      if (room.web_connection.socket?.readyState === 1) {
        room.web_connection.socket.send(
          JSON.stringify({
            type: "status_update",
            status: "cli_connected",
            room_id: room.room_id,
          })
        );
      }
    } else {
      room.web_connection.socket = ws;
      room.web_connection.status = "connected";

      // If agents are already configured in the room, send config immediately to web
      if (Object.keys(room.agents).length > 0) {
        ws.send(JSON.stringify({ type: "agent_config", agents: room.agents }));
      }
    }
    void store.set(room);

    ws.on("message", (raw) => {
      const data = raw.toString();
      if (client_type === "web") {
        const cliSocket = room.cli_connection.socket;
        const msg = parseMessage(data);
        if (msg?.type === "prompt") {
          const p = msg as PromptMessage;
          const check = checkPermission(room, p);
          if (!check.allowed) {
            ws.send(JSON.stringify({ type: "permission_denied", reason: check.reason }));
            return;
          }
          if (cliSocket?.readyState === 1) {
            cliSocket.send(data);
          } else {
            logger.warn(`[${room.room_id}] CLI not connected — prompt dropped`);
            ws.send(
              JSON.stringify({
                type: "agent_error",
                agent: p.agent,
                session_id: p.session_id,
                error: `Agent "${p.agent}" is offline. Connect the CLI to room "${room.room_id}" to execute commands.`,
              })
            );
          }
        } else {
          void handleWebMessage(room, data, cliSocket, store);
        }
      } else {
        void handleCliMessage(room, data, room.web_connection.socket, store);
      }
    });

    ws.on("close", () => handleClose(room, client_type, store));

    ws.on("error", (err) => {
      logger.error(`[${room.room_id}] ${client_type} socket error: ${err.message}`);
    });
  });

  logger.info("WebSocketServer attached to HTTP server on path /socket");
}
