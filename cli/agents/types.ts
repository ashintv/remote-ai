// ─── Agent identity ───────────────────────────────────────────────────────────

export type AgentName = "agy" | "bob";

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

/**
 * Full capabilities of one agent — sent as agent_config on boot,
 * stored in room.agents on the relay, consumed by the web UI.
 */
export interface AgentCapabilities {
  version: string;
  skills: AgentSkill[];
  modes: AgentMode[];
  mcps: AgentMcp[];
  commands: AgentCommand[];
  /**
   * true  → runner passes --skill <name> flag to the agent binary
   * false → runner injects "Use the <name> skill.\n" as a prompt prefix
   */
  supports_skill_flag: boolean;
  active_mode: string;
  permissions: Permission;
}

// ─── Runner input ─────────────────────────────────────────────────────────────

export interface RunOptions {
  prompt: string;
  session_id: string;
  /**
   * Skill name with / stripped — e.g. "design-web".
   * If the runner does not support --skill, it prepends the skill as
   * natural language to the prompt.
   */
  skill?: string;
  /** Active mode at the time of the prompt — runner maps to --mode flag */
  mode?: string;
}

// ─── Wire protocol ────────────────────────────────────────────────────────────

/** CLI → Relay: sent once on WS connect, describes all booted agents */
export interface AgentConfigMessage {
  type: "agent_config";
  agents: Partial<Record<AgentName, AgentCapabilities>>;
}

/** CLI → Relay: streamed response chunk from one agent */
export interface AgentMessage {
  type: "agent_message";
  agent: AgentName;
  session_id: string;
  content: string;
  done: boolean;
}

/** CLI → Relay: agent process error */
export interface AgentErrorMessage {
  type: "agent_error";
  agent: AgentName;
  session_id: string;
  error: string;
}

/** CLI → Relay: heartbeat reply */
export interface PongMessage {
  type: "pong";
}

/** Web → Relay → CLI: user prompt (structured, / already stripped by UI) */
export interface PromptMessage {
  type: "prompt";
  session_id: string;
  content: string;
  agent: AgentName;
  skill?: string;  // pill-selected skill, / stripped by UI
  mode?: string;   // current dropdown value
}

/** Web → Relay → CLI: mode changed via dropdown */
export interface SetModeMessage {
  type: "set_mode";
  agent: AgentName;
  mode: string;
}

/** Web → Relay → CLI: open a new session for an agent */
export interface NewSessionMessage {
  type: "new_session";
  session_id: string;
  agent: AgentName;
}

/** Relay → Web: permission check failed */
export interface PermissionDeniedMessage {
  type: "permission_denied";
  reason: string;
}

/** Relay → CLI: heartbeat */
export interface PingMessage {
  type: "ping";
}

export type InboundMessage =
  | PromptMessage
  | SetModeMessage
  | NewSessionMessage
  | PingMessage;

export type OutboundMessage =
  | AgentConfigMessage
  | AgentMessage
  | AgentErrorMessage
  | PongMessage;
