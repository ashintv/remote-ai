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
   *
   * Body: { client_type: "cli" | "web" }
   *
   * Creates a new room and returns:
   *   { room_id, token }
   *
   * The token encodes { room_id, client_type } — pass it as
   * Bearer <token> on subsequent requests and the WS upgrade.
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

  return router;
}
