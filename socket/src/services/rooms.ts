import type { WebSocket } from "ws";
import { Logger } from "./logger.js";

const logger = new Logger(import.meta.url);

// ─── Agent capability types ───────────────────────────────────────────────────

export interface AgentSkill {
  name: string;
  description: string;
}

export interface AgentMode {
  id: string;
  label: string;
}

export interface AgentMcp {
  name: string;
  description: string;
}

export interface AgentCommand {
  flag: string;
  description: string;
}

export interface Permission {
  read_files: boolean;
  write_files: boolean;
  run_commands: boolean;
  use_mcps: boolean;
  allowed_skills: string[]; // ["*"] = all
  allowed_modes: string[];  // ["*"] = all
}

export const DEFAULT_PERMISSIONS: Permission = {
  read_files: true,
  write_files: true,
  run_commands: false,
  use_mcps: true,
  allowed_skills: ["*"],
  allowed_modes: ["*"],
};

export interface AgentCapabilities {
  version: string;
  skills: AgentSkill[];
  modes: AgentMode[];
  mcps: AgentMcp[];
  commands: AgentCommand[];
  supports_skill_flag: boolean; // if false → skill injected as prompt prefix
  active_mode: string;          // current dropdown selection, default "agent"
  permissions: Permission;
}

// ─── Core types ───────────────────────────────────────────────────────────────

export type AgentName = "agy" | "bob";
export type ClientType = "cli" | "web";

export interface Connection {
  socket: WebSocket | null;
  status: "connected" | "disconnected";
}

export interface Room {
  room_id: string;
  cli_connection: Connection;
  web_connection: Connection;
  agents: Partial<Record<AgentName, AgentCapabilities>>;
  user_email?: string | undefined;
  device?: string | undefined;
  os?: string | undefined;
  cwd?: string | undefined;
  api_key?: string | undefined;
  created_at: number;
}

// ─── Factory ──────────────────────────────────────────────────────────────────

export function createRoom(
  room_id: string,
  metadata?: {
    user_email?: string | undefined;
    device?: string | undefined;
    os?: string | undefined;
    cwd?: string | undefined;
    api_key?: string | undefined;
  }
): Room {
  return {
    room_id,
    cli_connection: { socket: null, status: "disconnected" },
    web_connection: { socket: null, status: "disconnected" },
    agents: {},
    user_email: metadata?.user_email,
    device: metadata?.device,
    os: metadata?.os,
    cwd: metadata?.cwd,
    api_key: metadata?.api_key,
    created_at: Date.now(),
  };
}

// ─── Permission helpers ───────────────────────────────────────────────────────

export function isSkillAllowed(perms: Permission, skill: string): boolean {
  return perms.allowed_skills.includes("*") || perms.allowed_skills.includes(skill);
}

export function isModeAllowed(perms: Permission, mode: string): boolean {
  return perms.allowed_modes.includes("*") || perms.allowed_modes.includes(mode);
}

// ─── RoomStore interface ──────────────────────────────────────────────────────

export interface RoomStore {
  get(room_id: string): Promise<Room | null>;
  set(room: Room): Promise<void>;
  delete(room_id: string): Promise<void>;
  list(): Promise<Room[]>;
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

  async list(): Promise<Room[]> {
    return Array.from(this.store.values());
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
