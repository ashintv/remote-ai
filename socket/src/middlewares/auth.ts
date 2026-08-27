import type { Request, Response, NextFunction } from "express";
import type { IncomingMessage } from "http";
import jwt from "jsonwebtoken";
import { Logger } from "../services/logger.js";
import { getRoomStore } from "../services/rooms.js";
import type { ClientType } from "../services/rooms.js";

const logger = new Logger(import.meta.url);

interface RoomTokenPayload {
  room_id: string;
  client_type: ClientType;
}

function extractBearer(headers: Record<string, string | string[] | undefined>): string | null {
  const auth = headers["authorization"];
  if (!auth || typeof auth !== "string") return null;
  const [scheme, token] = auth.split(" ");
  if (scheme?.toLowerCase() !== "bearer" || !token) return null;
  return token;
}

function verifyToken(token: string, secret: string): RoomTokenPayload | null {
  try {
    const payload = jwt.verify(token, secret) as RoomTokenPayload;
    if (!payload.room_id || !payload.client_type) return null;
    return payload;
  } catch (err) {
    logger.warn(`Token verification failed: ${err instanceof Error ? err.message : String(err)}`);
    return null;
  }
}

// ─── Express middleware (HTTP routes) ─────────────────────────────────────────

export function authMiddleware(secret: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    const token = extractBearer(req.headers as Record<string, string | string[] | undefined>);
    if (!token) {
      res.status(401).json({ error: "Missing Bearer token" });
      return;
    }

    const payload = verifyToken(token, secret);
    if (!payload) {
      res.status(401).json({ error: "Invalid token" });
      return;
    }

    const store = getRoomStore();
    const room = await store.get(payload.room_id);
    if (!room) {
      logger.warn(`Auth failed — room not found: ${payload.room_id}`);
      res.status(401).json({ error: "Room not found" });
      return;
    }

    // Attach to request for downstream handlers
    (req as Request & { room: typeof room; client_type: ClientType }).room = room;
    (req as Request & { room: typeof room; client_type: ClientType }).client_type = payload.client_type;

    logger.info(`[${room.room_id}] ${payload.client_type} authenticated`);
    next();
  };
}

// ─── WS upgrade authenticator (used by services/socket.ts) ───────────────────

export async function authenticateUpgrade(
  req: IncomingMessage,
  secret: string
): Promise<{ room: import("../services/rooms.js").Room; client_type: ClientType } | null> {
  const token = extractBearer(req.headers as Record<string, string | string[] | undefined>);
  if (!token) return null;

  const payload = verifyToken(token, secret);
  if (!payload) return null;

  const store = getRoomStore();
  const room = await store.get(payload.room_id);
  if (!room) {
    logger.warn(`WS auth failed — room not found: ${payload.room_id}`);
    return null;
  }

  logger.info(`[${room.room_id}] ${payload.client_type} WS upgrade authenticated`);
  return { room, client_type: payload.client_type };
}
