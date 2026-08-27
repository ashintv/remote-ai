"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Monitor,
  Smartphone,
  Server,
  Terminal,
  Clock,
  ArrowUpRight,
  ChevronRight,
  Wifi,
  Folder,
  RefreshCw,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { MOCK_SESSIONS, formatUptime, type Session } from "../lib/sessions";
import { ConnectModal } from "../components/ConnectModal";

const deviceIcons = {
  mobile: Smartphone,
  desktop: Monitor,
  server: Server,
  iot: Terminal,
};

// ─── CWD Breadcrumb for Cards ─────────────────────────────────────────────────

function CwdBadge({ path }: { path?: string }) {
  if (!path) return null;
  const parts = path.split("/").filter(Boolean);
  const lastDir = parts[parts.length - 1] || path;
  const parent = path.startsWith("~")
    ? "~/" + parts.slice(1, -1).join("/") + "/"
    : path.startsWith("/")
    ? "/" + parts.slice(0, -1).join("/") + "/"
    : "";

  return (
    <div className="flex items-center gap-1 font-mono text-[11px] text-zinc-400 truncate max-w-full" title={path}>
      <Folder size={11} className="text-zinc-500 shrink-0" />
      {parent && <span className="text-zinc-500 truncate">{parent}</span>}
      <span className="font-semibold text-zinc-300 shrink-0">{lastDir}</span>
    </div>
  );
}

// ─── Mobile Table / List Row ──────────────────────────────────────────────────

function SessionTableRow({ session }: { session: Session }) {
  const [uptime, setUptime] = useState(() => formatUptime(session.startedAt));
  const DeviceIcon = deviceIcons[session.deviceType] || Monitor;

  useEffect(() => {
    if (session.status !== "active") return;
    const interval = setInterval(() => {
      setUptime(formatUptime(session.startedAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [session.startedAt, session.status]);

  return (
    <Link
      href={`/chat/${session.id}`}
      className="flex items-center justify-between p-3.5 border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.04] active:bg-white/[0.08] transition-colors rounded-xl group"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-2.5 rounded-xl bg-white/[0.04] text-zinc-300 group-hover:text-white shrink-0">
          <DeviceIcon size={17} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <p className="text-sm font-medium text-zinc-100 truncate group-hover:text-white">
              {session.device}
            </p>
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                session.isMock ? "bg-purple-400" : "bg-emerald-400 animate-pulse"
              } shrink-0`}
            />
          </div>
          <div className="mt-0.5">
            <CwdBadge path={session.cwd} />
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 pl-2">
        <div className="text-right">
          <div className="flex items-center gap-1 font-mono text-xs text-zinc-300 justify-end">
            <Clock size={12} className="text-zinc-500" />
            <span>{uptime}</span>
          </div>
          <span
            className={`text-[10px] font-mono ${
              session.isMock ? "text-purple-400" : "text-emerald-400"
            }`}
          >
            {session.isMock ? "mock room" : "live CLI"}
          </span>
        </div>
        <ChevronRight size={15} className="text-zinc-600 group-hover:text-zinc-400 transition-colors" />
      </div>
    </Link>
  );
}

// ─── Desktop Square Card ──────────────────────────────────────────────────────

function SessionSquareCard({ session }: { session: Session }) {
  const [uptime, setUptime] = useState(() => formatUptime(session.startedAt));
  const DeviceIcon = deviceIcons[session.deviceType] || Monitor;

  useEffect(() => {
    if (session.status !== "active") return;
    const interval = setInterval(() => {
      setUptime(formatUptime(session.startedAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [session.startedAt, session.status]);

  return (
    <Link
      href={`/chat/${session.id}`}
      className="group relative flex flex-col justify-between p-5 rounded-2xl bg-[#141417] border border-white/[0.08] hover:border-white/25 hover:bg-[#1a1a1f] transition-all duration-150 aspect-square text-left shadow-sm"
    >
      {/* Top: Device info and Active indicator */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <div className="p-2 rounded-lg bg-white/[0.05] text-zinc-300 group-hover:text-white transition-colors">
              <DeviceIcon size={16} />
            </div>
            <span className="text-xs font-mono text-zinc-400 truncate">
              {session.os || "Device"}
            </span>
          </div>

          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded-full text-[11px] font-medium shrink-0 border ${
              session.isMock
                ? "bg-purple-500/10 border-purple-500/20 text-purple-300"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                session.isMock ? "bg-purple-400" : "bg-emerald-400 animate-pulse"
              }`}
            />
            <span>{session.isMock ? "Mock Room" : "Live CLI"}</span>
          </div>
        </div>

        <h3 className="text-base font-semibold text-zinc-100 group-hover:text-white truncate">
          {session.device}
        </h3>

        <div className="mt-1">
          <CwdBadge path={session.cwd} />
        </div>
      </div>

      {/* Middle: Agent name & tags */}
      <div className="my-auto py-2">
        <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-mono">
          Agent Workspace
        </p>
        <p className="text-base font-medium text-zinc-200 mt-0.5 group-hover:text-white">
          {session.agent}
        </p>
        <div className="flex items-center gap-1.5 mt-2">
          <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-300 text-[10px] font-mono border border-amber-500/20">
            bob
          </span>
          <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 text-indigo-300 text-[10px] font-mono border border-indigo-500/20">
            agy
          </span>
        </div>
      </div>

      {/* Bottom: Time running & Open action */}
      <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
        <div className="flex items-center gap-1.5 font-mono">
          <Clock size={13} className="text-zinc-500" />
          <span>{uptime}</span>
        </div>

        <div className="flex items-center gap-1 text-zinc-400 group-hover:text-white font-medium text-xs transition-colors">
          <span>Open Chat</span>
          <ArrowUpRight
            size={14}
            className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform"
          />
        </div>
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const [sessions, setSessions] = useState<Session[]>(MOCK_SESSIONS);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Poll for active rooms from relay server (Port 4000)
  const fetchLiveRooms = async () => {
    try {
      setIsRefreshing(true);
      const savedKey = typeof window !== "undefined" ? localStorage.getItem("rai_active_api_key") : null;
      const headers: Record<string, string> = savedKey ? { Authorization: `Bearer ${savedKey}` } : {};
      const url = `http://localhost:4000/rooms${savedKey ? `?apiKey=${encodeURIComponent(savedKey)}` : ""}`;
      const res = await fetch(url, { headers });
      if (!res.ok) return;

      const liveRooms = (await res.json()) as Array<{
        room_id: string;
        device?: string;
        os?: string;
        cwd?: string;
        cli_connected: boolean;
        web_connected: boolean;
        agents: string[];
        created_at: number;
      }>;

      if (Array.isArray(liveRooms)) {
        setSessions((prev) => {
          const liveSessions: Session[] = liveRooms.map((r) => ({
            id: r.room_id,
            device: r.device || `CLI Machine (${r.room_id})`,
            deviceType: "desktop",
            agent: r.agents.length > 0 ? r.agents.join(" & ") : "Bob & Agy (Live CLI)",
            primaryAgent: "bob",
            startedAt: new Date(r.created_at || Date.now()),
            status: "active",
            os: r.os || "macOS / Linux",
            cwd: r.cwd || "~/workspace",
            isMock: false,
            roomId: r.room_id,
          }));

          // Merge: remove any older duplicates and prepend newly active rooms
          const existingMock = prev.filter((s) => s.isMock);
          const liveIds = new Set(liveSessions.map((l) => l.id));
          const mockFiltered = existingMock.filter((m) => !liveIds.has(m.id));

          return [...liveSessions, ...mockFiltered];
        });
      }
    } catch {
      // Local relay offline, keep existing mock sessions
    } finally {
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    void fetchLiveRooms();
    const interval = setInterval(fetchLiveRooms, 3000); // refresh every 3s
    return () => clearInterval(interval);
  }, []);

  const openSessions = sessions.filter((s) => s.status === "active");

  const handleConnectRoom = (roomId: string, token: string) => {
    setShowConnectModal(false);
    void fetchLiveRooms();
  };

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Agent Workspaces & Rooms
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Start your CLI with an API key to automatically create and join live agent sessions.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => fetchLiveRooms()}
              className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-white transition-colors"
              title="Refresh rooms"
            >
              <RefreshCw size={15} className={isRefreshing ? "animate-spin" : ""} />
            </button>

            <button
              onClick={() => setShowConnectModal(true)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-zinc-200 text-xs font-semibold text-black transition-colors shadow-sm"
            >
              <Wifi size={14} />
              <span>Connect Live Room</span>
            </button>
          </div>
        </div>

        {/* Mobile View */}
        <div className="sm:hidden rounded-2xl border border-white/[0.08] bg-[#141417] p-1.5 shadow-sm">
          {openSessions.map((session) => (
            <SessionTableRow key={session.id} session={session} />
          ))}
        </div>

        {/* Desktop Grid View */}
        <div className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {openSessions.map((session) => (
            <SessionSquareCard key={session.id} session={session} />
          ))}
        </div>

        {openSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-white/[0.06] bg-[#141417]">
            <p className="text-zinc-400 text-sm">No active sessions found.</p>
            <p className="text-zinc-600 text-xs mt-1">
              Start the CLI with <code className="font-mono text-zinc-400">npm --prefix cli start</code> to open a room.
            </p>
          </div>
        )}
      </div>

      <ConnectModal
        isOpen={showConnectModal}
        onClose={() => setShowConnectModal(false)}
        onConnectRoom={handleConnectRoom}
      />
    </AppShell>
  );
}
