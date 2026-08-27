export interface Session {
  id: string;
  device: string;
  deviceType: "mobile" | "desktop" | "server" | "iot";
  agent: string;
  startedAt: Date;
  status: "active" | "idle" | "ended";
  os?: string;
}

export const MOCK_SESSIONS: Session[] = [
  {
    id: "sess_01",
    device: "MacBook Pro M3",
    deviceType: "desktop",
    agent: "Claude 3.5 Sonnet",
    startedAt: new Date(Date.now() - 1000 * 60 * 42),
    status: "active",
    os: "macOS Sonoma",
  },
  {
    id: "sess_02",
    device: "Ubuntu Cloud Dev",
    deviceType: "server",
    agent: "Codex / GPT-4o",
    startedAt: new Date(Date.now() - 1000 * 60 * 18),
    status: "active",
    os: "Ubuntu 24.04",
  },
  {
    id: "sess_03",
    device: "Linux Workstation",
    deviceType: "desktop",
    agent: "Claude Code",
    startedAt: new Date(Date.now() - 1000 * 60 * 7),
    status: "active",
    os: "Arch Linux",
  },
  {
    id: "sess_04",
    device: "iPhone 15 Pro",
    deviceType: "mobile",
    agent: "GPT-4o mini",
    startedAt: new Date(Date.now() - 1000 * 60 * 125),
    status: "active",
    os: "iOS 18.2",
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
