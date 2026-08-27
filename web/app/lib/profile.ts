export interface ApiKey {
  id: string;
  name: string;
  key: string;
  createdAt: Date;
  lastUsed?: Date;
  prefix: string;
}

export interface DeviceHistory {
  id: string;
  device: string;
  deviceType: "mobile" | "desktop" | "server" | "iot";
  lastSeen: Date;
  sessionsCount: number;
  os?: string;
}

// Mock device history
export const MOCK_DEVICE_HISTORY: DeviceHistory[] = [
  {
    id: "dev_01",
    device: "iPhone 15 Pro",
    deviceType: "mobile",
    lastSeen: new Date(Date.now() - 1000 * 60 * 5),
    sessionsCount: 23,
    os: "iOS 17.4",
  },
  {
    id: "dev_02",
    device: "MacBook Pro M3",
    deviceType: "desktop",
    lastSeen: new Date(Date.now() - 1000 * 60 * 30),
    sessionsCount: 47,
    os: "macOS 14.4",
  },
  {
    id: "dev_03",
    device: "Ubuntu Server",
    deviceType: "server",
    lastSeen: new Date(Date.now() - 1000 * 60 * 60 * 2),
    sessionsCount: 8,
    os: "Ubuntu 22.04",
  },
];
