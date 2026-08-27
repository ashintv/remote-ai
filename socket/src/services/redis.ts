import { Redis } from "ioredis";
import { Logger } from "./logger.js";
import type { Room, RoomStore } from "./rooms.js";

const logger = new Logger(import.meta.url);

const ROOM_TTL_SECONDS = 60 * 60; // 1 hour

// ─── Redis-backed RoomStore ───────────────────────────────────────────────────

class RedisRoomStore implements RoomStore {
  constructor(private readonly client: Redis) {}

  async get(room_id: string): Promise<Room | null> {
    const raw = await this.client.get(`room:${room_id}`);
    if (!raw) return null;
    return JSON.parse(raw) as Room;
  }

  async set(room: Room): Promise<void> {
    await this.client.set(
      `room:${room.room_id}`,
      JSON.stringify(room),
      "EX",
      ROOM_TTL_SECONDS
    );
  }

  async delete(room_id: string): Promise<void> {
    await this.client.del(`room:${room_id}`);
  }

  async list(): Promise<Room[]> {
    const keys = await this.client.keys("room:*");
    if (keys.length === 0) return [];
    const rawList = await this.client.mget(keys);
    return rawList
      .filter((raw): raw is string => Boolean(raw))
      .map((raw) => JSON.parse(raw) as Room);
  }
}

// ─── Try to connect, return null if Redis is unavailable ──────────────────────

export async function tryRedisStore(): Promise<RoomStore | null> {
  const url = process.env.REDIS_URL;
  if (!url) {
    logger.warn("REDIS_URL not set — skipping Redis");
    return null;
  }

  return new Promise((resolve) => {
    const client = new Redis(url, {
      lazyConnect: true,
      connectTimeout: 3000,
      maxRetriesPerRequest: 1,
      retryStrategy: () => null, // don't auto-retry on startup
    });

    client.connect().then(() => {
      logger.info(`Redis connected at ${url}`);
      resolve(new RedisRoomStore(client));
    }).catch((err: unknown) => {
      const message = err instanceof Error ? err.message : String(err);
      logger.warn(`Redis unavailable (${message}) — falling back to in-memory`);
      resolve(null);
    });
  });
}
