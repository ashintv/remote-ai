import type { Request, Response, NextFunction } from "express";
import type { IncomingMessage } from "http";
import jwt from "jsonwebtoken";
import { Logger } from "../services/logger.js";
import { getRoomStore, createRoom } from "../services/rooms.js";
import type { ClientType, Room } from "../services/rooms.js";

const logger = new Logger(import.meta.url);

interface RoomTokenPayload {
  room_id?: string;
  client_type?: ClientType;
  email?: string;
  userId?: string;
  type?: string;
}

function extractBearer(headers: Record<string, string | string[] | undefined>): string | null {
  const auth = headers["authorization"];
  if (!auth || typeof auth !== "string") return null;
  const [scheme, token] = auth.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

function cleanTokenString(raw: string): string {
  let cleaned = raw.trim();
  if (cleaned.startsWith("rai_live_")) {
    cleaned = cleaned.slice("rai_live_".length);
  }
  return cleaned;
}

function verifyToken(token: string, secret: string): RoomTokenPayload | null {
  try {
    const cleaned = cleanTokenString(token);
    const payload = jwt.verify(cleaned, secret) as RoomTokenPayload;
    return payload;
  } catch (err) {
    logger.warn(`Token verification failed: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

// ─── Express middleware (HTTP routes) ─────────────────────────────────────────

export function authMiddleware(secret: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    let token = extractBearer(req.headers as Record<string, string | string[] | undefined>);
    if (!token && req.query["token"]) {
      token = String(req.query["token"]);
    }

    if (!token) {
      res.status(401).json({ error: "Missing Bearer token or API key" });
      return;
    }

    const payload = verifyToken(token, secret);
    if (!payload) {
      res.status(401).json({ error: "Invalid token or API key" });
      return;
    }

    const store = getRoomStore();
    let roomId = payload.room_id || (req.query["room_id"] as string | undefined);
    const userEmail = payload.email || payload.userId;

    if (!roomId && userEmail) {
      roomId = `room_${userEmail.replace(/[^a-zA-Z0-9]/g, "_")}`;
    }

    if (!roomId) {
      res.status(400).json({ error: "Room ID not specified" });
      return;
    }

    let room = await store.get(roomId);
    if (!room && userEmail) {
      room = createRoom(roomId, { user_email: userEmail });
      await store.set(room);
    }

    if (!room) {
      logger.warn(`Auth failed — room not found: ${roomId}`);
      res.status(401).json({ error: "Room not found" });
      return;
    }

    const clientType = payload.client_type || (req.query["client_type"] as ClientType) || "web";

    // Attach to request for downstream handlers
    (req as Request & { room: typeof room; client_type: ClientType; user_email?: string | undefined }).room = room;
    (req as Request & { room: typeof room; client_type: ClientType; user_email?: string | undefined }).client_type = clientType;
    (req as Request & { room: typeof room; client_type: ClientType; user_email?: string | undefined }).user_email = userEmail;

    logger.info(`[${room.room_id}] ${clientType} authenticated (email: ${userEmail || "anonymous"})`);
    next();
  };
}

// ─── WS upgrade authenticator (used by services/socket.ts) ───────────────────

export async function authenticateUpgrade(
  req: IncomingMessage,
  secret: string
): Promise<{ room: Room; client_type: ClientType } | null> {
  let token = extractBearer(req.headers as Record<string, string | string[] | undefined>);
  let queryRoomId: string | null = null;
  let queryClientType: ClientType | null = null;
  let queryDevice: string | null = null;
  let queryOs: string | null = null;
  let queryCwd: string | null = null;

  if (req.url) {
    try {
      const parsedUrl = new URL(req.url, "http://localhost");
      if (!token) {
        token = parsedUrl.searchParams.get("token") || parsedUrl.searchParams.get("apiKey") || parsedUrl.searchParams.get("api_key");
      }
      queryRoomId = parsedUrl.searchParams.get("room_id") || parsedUrl.searchParams.get("room");
      const ct = parsedUrl.searchParams.get("client_type");
      if (ct === "web" || ct === "cli") queryClientType = ct;
      queryDevice = parsedUrl.searchParams.get("device");
      queryOs = parsedUrl.searchParams.get("os");
      queryCwd = parsedUrl.searchParams.get("cwd");
    } catch {
      // ignore
    }
  }

  // Support token from Sec-WebSocket-Protocol header
  if (!token) {
    const proto = req.headers["sec-websocket-protocol"];
    if (typeof proto === "string" && proto.trim()) {
      token = proto.split(",")[0]?.trim() ?? null;
    }
  }

  if (!token) return null;

  const payload = verifyToken(token, secret);
  if (!payload) return null;

  const store = getRoomStore();
  const userEmail = payload.email || payload.userId;
  const clientType: ClientType = payload.client_type || queryClientType || (payload.type === "api_key" ? "cli" : "web");

  // Determine target room
  let roomId = payload.room_id || queryRoomId;
  if (!roomId && userEmail) {
    roomId = `room_${userEmail.replace(/[^a-zA-Z0-9]/g, "_")}`;
  }
  if (!roomId) {
    roomId = "mock_room_01";
  }

  let room = await store.get(roomId);
  if (!room) {
    room = createRoom(roomId, {
      user_email: userEmail || undefined,
      device: queryDevice || undefined,
      os: queryOs || undefined,
      cwd: queryCwd || undefined,
      api_key: token,
    });
    await store.set(room);
    logger.info(`[${roomId}] Room auto-created for ${clientType} (user: ${userEmail || "anonymous"})`);
  } else {
    // Update metadata if connecting with updated information
    let changed = false;
    if (userEmail && !room.user_email) {
      room.user_email = userEmail;
      changed = true;
    }
    if (queryDevice && !room.device) {
      room.device = queryDevice;
      changed = true;
    }
    if (queryOs && !room.os) {
      room.os = queryOs;
      changed = true;
    }
    if (queryCwd && !room.cwd) {
      room.cwd = queryCwd;
      changed = true;
    }
    if (changed) {
      await store.set(room);
    }
  }

  logger.info(`[${room.room_id}] ${clientType} WS upgrade authenticated (user: ${userEmail || "anonymous"})`);
  return { room, client_type: clientType };
}
