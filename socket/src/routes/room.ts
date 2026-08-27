import { Router } from "express";
import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import { Logger } from "../services/logger.js";
import { createRoom, getRoomStore } from "../services/rooms.js";
import type { ClientType } from "../services/rooms.js";

const logger = new Logger(import.meta.url);

export function roomRouter(secret: string): Router {
  const router = Router();

  /**
   * POST /room
   * Body: { client_type: "cli" | "web" }
   * Returns: { room_id, token }
   *
   * The JWT encodes { room_id, client_type } — pass as Bearer <token>
   * on all subsequent requests and the WS upgrade.
   */
  router.post("/room", async (req, res) => {
    const client_type = req.body?.client_type as ClientType | undefined;

    if (client_type !== "cli" && client_type !== "web") {
      res.status(400).json({ error: 'client_type must be "cli" or "web"' });
      return;
    }

    const room_id = `room_${randomUUID()}`;
    const room = createRoom(room_id);
    const store = getRoomStore();
    await store.set(room);

    const token = jwt.sign({ room_id, client_type }, secret, { expiresIn: "24h" });

    logger.info(`Room created: ${room_id} for ${client_type}`);
    res.status(201).json({ room_id, token });
  });

  /**
   * GET /room/:room_id/agents
   * Bearer token required (any client_type).
   *
   * Returns the agents capabilities stored in the room.
   * UI polls this on load, or receives it reactively via agent_config WS message.
   *
   * Response: { agents: { bob?: AgentCapabilities, agy?: AgentCapabilities } }
   */
  router.get("/room/:room_id/agents", async (req, res) => {
    // Verify bearer token
    const auth = req.headers.authorization;
    if (!auth?.startsWith("Bearer ")) {
      res.status(401).json({ error: "Missing Bearer token" });
      return;
    }
    const token = auth.slice(7);
    let payload: { room_id: string; client_type: string };
    try {
      payload = jwt.verify(token, secret) as typeof payload;
    } catch {
      res.status(401).json({ error: "Invalid token" });
      return;
    }

    const { room_id } = req.params as { room_id: string };
    if (payload.room_id !== room_id) {
      res.status(403).json({ error: "Token does not match room" });
      return;
    }

    const store = getRoomStore();
    const room = await store.get(room_id);
    if (!room) {
      res.status(404).json({ error: "Room not found" });
      return;
    }

    logger.info(`[${room_id}] agents config requested by ${payload.client_type}`);
    res.json({ agents: room.agents });
  });

  return router;
}
