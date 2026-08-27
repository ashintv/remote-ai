import { Router } from "express";
import { randomUUID } from "crypto";
import jwt from "jsonwebtoken";
import { Logger } from "../services/logger.js";
import { createRoom, getRoomStore } from "../services/rooms.js";
import type { ClientType } from "../services/rooms.js";

const logger = new Logger(import.meta.url);

function cleanTokenString(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith("rai_live_")) {
    cleaned = cleaned.slice("rai_live_".length);
  }
  return cleaned;
}

export function roomRouter(secret: string): Router {
  const router = Router();

  /**
   * GET /rooms
   * List all rooms, optionally filtered by user email or API key.
   */
  router.get("/rooms", async (req, res) => {
    let emailFilter = req.query["email"] as string | undefined;

    // Check if Authorization Bearer token or API key is passed
    const auth = req.headers.authorization;
    let token = auth?.startsWith("Bearer ") ? auth.slice(7) : (req.query["token"] as string | undefined) || (req.query["apiKey"] as string | undefined);

    if (token) {
      try {
        const cleaned = cleanTokenString(token);
        const payload = jwt.verify(cleaned, secret) as { email?: string; userId?: string };
        if (payload.email || payload.userId) {
          emailFilter = payload.email || payload.userId;
        }
      } catch {
        // ignore token decode errors for open querying
      }
    }

    const store = getRoomStore();
    const rooms = await store.list();

    const filtered = emailFilter
      ? rooms.filter((r) => !r.user_email || r.user_email === emailFilter)
      : rooms;

    const result = filtered.map((r) => ({
      room_id: r.room_id,
      device: r.device || "CLI Machine",
      os: r.os || "Desktop",
      cwd: r.cwd || process.cwd(),
      user_email: r.user_email,
      cli_connected: r.cli_connection.status === "connected",
      web_connected: r.web_connection.status === "connected",
      agents: Object.keys(r.agents),
      created_at: r.created_at,
    }));

    res.json(result);
  });

  /**
   * POST /room
   * Body: { client_type?: "cli" | "web", room_id?: string, device?: string, os?: string, cwd?: string, api_key?: string }
   * Returns: { room_id, token, tokens: { cli, web }, agents }
   */
  router.post("/room", async (req, res) => {
    const client_type = (req.body?.client_type as ClientType | undefined) || "cli";
    const requestedRoomId = req.body?.room_id as string | undefined;
    const device = req.body?.device as string | undefined;
    const os = req.body?.os as string | undefined;
    const cwd = req.body?.cwd as string | undefined;
    const api_key = req.body?.api_key as string | undefined;

    let user_email: string | undefined = undefined;

    if (api_key) {
      try {
        const cleaned = cleanTokenString(api_key);
        const payload = jwt.verify(cleaned, secret) as { email?: string; userId?: string };
        user_email = payload.email || payload.userId;
      } catch {
        // ignore invalid apiKey decode
      }
    }

    const store = getRoomStore();
    const room_id = requestedRoomId?.trim() || `room_${randomUUID().slice(0, 8)}`;
    let room = await store.get(room_id);
    if (!room) {
      room = createRoom(room_id, { user_email, device, os, cwd, api_key });
      await store.set(room);
    } else {
      // Update room metadata if provided
      if (user_email) room.user_email = user_email;
      if (device) room.device = device;
      if (os) room.os = os;
      if (cwd) room.cwd = cwd;
      if (api_key) room.api_key = api_key;
      await store.set(room);
    }

    const token = jwt.sign({ room_id, client_type }, secret, { expiresIn: "24h" });
    const cliToken = jwt.sign({ room_id, client_type: "cli" }, secret, { expiresIn: "24h" });
    const webToken = jwt.sign({ room_id, client_type: "web" }, secret, { expiresIn: "24h" });

    logger.info(`Room registered: ${room_id} (user: ${user_email || "anonymous"}, device: ${device || "unknown"}) for ${client_type}`);
    res.status(201).json({
      room_id,
      token,
      tokens: { cli: cliToken, web: webToken },
      device: room.device,
      cwd: room.cwd,
      user_email: room.user_email,
      agents: room.agents,
    });
  });

  /**
   * GET /room/:room_id
   * Returns metadata and active agent status for the room.
   */
  router.get("/room/:room_id", async (req, res) => {
    const { room_id } = req.params as { room_id: string };
    const store = getRoomStore();
    const room = await store.get(room_id);
    if (!room) {
      res.status(404).json({ error: "Room not found" });
      return;
    }

    res.json({
      room_id: room.room_id,
      device: room.device || "CLI Machine",
      os: room.os || "Desktop",
      cwd: room.cwd || process.cwd(),
      user_email: room.user_email,
      cli_connected: room.cli_connection.status === "connected",
      web_connected: room.web_connection.status === "connected",
      agents: room.agents,
      created_at: room.created_at,
    });
  });

  /**
   * GET /room/:room_id/agents
   * Bearer token required (or ?token= query param).
   */
  router.get("/room/:room_id/agents", async (req, res) => {
    const auth = req.headers.authorization;
    let token = auth?.startsWith("Bearer ") ? auth.slice(7) : (req.query["token"] as string | undefined);
    if (!token) {
      res.status(401).json({ error: "Missing Bearer token or token query param" });
      return;
    }

    let payload: { room_id: string; client_type: string };
    try {
      payload = jwt.verify(cleanTokenString(token), secret) as typeof payload;
    } catch {
      res.status(401).json({ error: "Invalid token" });
      return;
    }

    const { room_id } = req.params as { room_id: string };
    if (payload.room_id && payload.room_id !== room_id) {
      res.status(403).json({ error: "Token does not match room" });
      return;
    }

    const store = getRoomStore();
    const room = await store.get(room_id);
    if (!room) {
      res.status(404).json({ error: "Room not found" });
      return;
    }

    logger.info(`[${room_id}] agents config requested by ${payload.client_type || "client"}`);
    res.json({ agents: room.agents });
  });

  return router;
}
