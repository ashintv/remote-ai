import type { AgentCapabilities, AgentName } from "./types";
import { DEFAULT_PERMISSIONS } from "./types";

export interface Session {
  id: string;
  device: string;
  deviceType: "mobile" | "desktop" | "server" | "iot";
  agent: string;
  primaryAgent: AgentName;
  startedAt: Date;
  status: "active" | "idle" | "ended";
  os?: string;
  cwd?: string;
  isMock?: boolean;
  roomId?: string;
}

// ─── Canonical Mock Capabilities for Bob & Agy (from UI_integration docs) ───────

export const MOCK_BOB_CAPABILITIES: AgentCapabilities = {
  version: "2.1.0",
  skills: [
    { name: "design-web", description: "Visual design guidance & component styling" },
    { name: "office-insights", description: "Read, parse and edit Office documents" },
    { name: "shadcn", description: "shadcn/ui component integration & theming" },
  ],
  modes: [
    { id: "agent", label: "Agent" },
    { id: "plan", label: "Plan" },
    { id: "ask", label: "Ask" },
    { id: "code", label: "Code" },
    { id: "advanced", label: "Advanced" },
    { id: "documentation-writer", label: "Documentation Writer" },
    { id: "carbon-react", label: "Carbon React" },
    { id: "engine-mode", label: "Engine Mode" },
  ],
  mcps: [
    { name: "filesystem", description: "Local file system read & write access" },
    { name: "terminal", description: "Execution environment in project root" },
  ],
  commands: [
    { flag: "/reset", description: "Clear conversation context and memory" },
    { flag: "/compact", description: "Compact and summarize active conversation history" },
  ],
  supports_skill_flag: false,
  active_mode: "agent",
  permissions: {
    read_files: true,
    write_files: true,
    run_commands: false,
    use_mcps: true,
    allowed_skills: ["*"],
    allowed_modes: ["*"],
  },
};

export const MOCK_AGY_CAPABILITIES: AgentCapabilities = {
  version: "1.2.3",
  skills: [
    { name: "design-web", description: "Visual design guidance & token inspection" },
  ],
  modes: [],
  mcps: [],
  commands: [],
  supports_skill_flag: false,
  active_mode: "default",
  permissions: {
    read_files: true,
    write_files: true,
    run_commands: false,
    use_mcps: true,
    allowed_skills: ["*"],
    allowed_modes: ["*"],
  },
};

export const MOCK_AGENTS: Record<AgentName, AgentCapabilities> = {
  bob: MOCK_BOB_CAPABILITIES,
  agy: MOCK_AGY_CAPABILITIES,
};

// ─── Initial Sessions List ───────────────────────────────────────────────────

export const MOCK_SESSIONS: Session[] = [
  {
    id: "mock_room_01",
    device: "MacBook Pro M3",
    deviceType: "desktop",
    agent: "Bob & Agy (Multi-Agent)",
    primaryAgent: "bob",
    startedAt: new Date(Date.now() - 1000 * 60 * 25),
    status: "active",
    os: "macOS Sonoma",
    cwd: "~/Desktop/tv/remote-ai",
    isMock: true,
    roomId: "mock_room_01",
  },
  {
    id: "sess_agy_01",
    device: "Arch Dev Box",
    deviceType: "server",
    agent: "Agy (Antigravity)",
    primaryAgent: "agy",
    startedAt: new Date(Date.now() - 1000 * 60 * 12),
    status: "active",
    os: "Linux x86_64",
    cwd: "/home/developer/projects/core-engine",
    isMock: true,
    roomId: "mock_room_02",
  },
  {
    id: "sess_bob_02",
    device: "Ubuntu Cloud Dev",
    deviceType: "server",
    agent: "Bob (Code Engine)",
    primaryAgent: "bob",
    startedAt: new Date(Date.now() - 1000 * 60 * 60),
    status: "active",
    os: "Ubuntu 24.04 LTS",
    cwd: "/var/www/remote-ai-service",
    isMock: true,
    roomId: "mock_room_03",
  },
];

export function formatUptime(startedAt: Date): string {
  const ms = Date.now() - startedAt.getTime();
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
