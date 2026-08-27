// ─── Agent types & wire protocol for Web UI ────────────────────────────────────

export type AgentName = "bob" | "agy";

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
  supports_skill_flag: boolean;
  active_mode: string;
  permissions: Permission;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system" | "error";
  content: string;
  agent?: AgentName;
  skill?: string;
  mode?: string;
  toolCall?: {
    command: string;
    output?: string;
  };
  timestamp: Date;
  isStreaming?: boolean;
}

// ─── Wire Protocol Messages ───────────────────────────────────────────────────

export interface AgentConfigMessage {
  type: "agent_config";
  agents: Partial<Record<AgentName, AgentCapabilities>>;
}

export interface AgentMessage {
  type: "agent_message";
  agent: AgentName;
  session_id: string;
  content: string;
  done: boolean;
}

export interface AgentErrorMessage {
  type: "agent_error";
  agent: AgentName;
  session_id: string;
  error: string;
}

export interface PermissionDeniedMessage {
  type: "permission_denied";
  reason: string;
}

export interface StatusUpdateMessage {
  type: "status_update";
  status: "cli_connected" | "cli_disconnected";
  room_id: string;
}

export interface PromptMessage {
  type: "prompt";
  session_id: string;
  content: string;
  agent: AgentName;
  skill?: string;
  mode?: string;
}

export interface SetModeMessage {
  type: "set_mode";
  agent: AgentName;
  mode: string;
}

export interface NewSessionMessage {
  type: "new_session";
  session_id: string;
  agent: AgentName;
}

export interface PongMessage {
  type: "pong";
}

export interface PingMessage {
  type: "ping";
}

export type InboundSocketMessage =
  | AgentConfigMessage
  | AgentMessage
  | AgentErrorMessage
  | PermissionDeniedMessage
  | StatusUpdateMessage
  | PingMessage;

export type OutboundSocketMessage =
  | PromptMessage
  | SetModeMessage
  | NewSessionMessage
  | PongMessage;
