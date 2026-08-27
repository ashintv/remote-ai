import type { WebSocket } from "ws";
import { Logger } from "./logger.js";

const logger = new Logger(import.meta.url);

// ─── Types ────────────────────────────────────────────────────────────────────

export type ClientType = "cli" | "web";

export interface Connection {
  socket: WebSocket | null;
  status: "connected" | "disconnected";
}

export interface Room {
  room_id: string;
  cli_connection: Connection;
  web_connection: Connection;
  created_at: number;
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function createRoom(room_id: string): Room {
  return {
    room_id,
    cli_connection: { socket: null, status: "disconnected" },
    web_connection: { socket: null, status: "disconnected" },
    created_at: Date.now(),
  };
}

// ─── RoomStore interface ───────────────────────────────────────────────────────

export interface RoomStore {
  get(room_id: string): Promise<Room | null>;
  set(room: Room): Promise<void>;
  delete(room_id: string): Promise<void>;
}

// ─── In-memory fallback ───────────────────────────────────────────────────────

class InMemoryRoomStore implements RoomStore {
  private readonly store = new Map<string, Room>();

  async get(room_id: string): Promise<Room | null> {
    return this.store.get(room_id) ?? null;
  }

  async set(room: Room): Promise<void> {
    this.store.set(room.room_id, room);
  }

  async delete(room_id: string): Promise<void> {
    this.store.delete(room_id);
  }
}

// ─── Singleton ────────────────────────────────────────────────────────────────

let _store: RoomStore | null = null;

export function getRoomStore(redisStore?: RoomStore): RoomStore {
  if (_store) return _store;
  if (redisStore) {
    _store = redisStore;
    logger.info("RoomStore using Redis backend");
  } else {
    _store = new InMemoryRoomStore();
    logger.warn("RoomStore using in-memory backend (no Redis configured)");
  }
  return _store;
}
