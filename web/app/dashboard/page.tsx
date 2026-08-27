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
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { MOCK_SESSIONS, formatUptime, type Session } from "../lib/sessions";

const deviceIcons = {
  mobile: Smartphone,
  desktop: Monitor,
  server: Server,
  iot: Terminal,
};

// Mobile Table / List Row (clean device history style)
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
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          </div>
          <p className="text-xs text-zinc-400 truncate mt-0.5">
            <span className="text-zinc-200 font-medium">{session.agent}</span>
            {session.os ? ` · ${session.os}` : ""}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 pl-2">
        <div className="text-right">
          <div className="flex items-center gap-1 font-mono text-xs text-zinc-300 justify-end">
            <Clock size={12} className="text-zinc-500" />
            <span>{uptime}</span>
          </div>
          <span className="text-[10px] text-emerald-400 font-mono">active</span>
        </div>
        <ChevronRight size={15} className="text-zinc-600 group-hover:text-zinc-400 transition-colors" />
      </div>
    </Link>
  );
}

// Desktop Square Card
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

          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-medium shrink-0">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Active</span>
          </div>
        </div>

        <h3 className="text-base font-semibold text-zinc-100 group-hover:text-white truncate">
          {session.device}
        </h3>
      </div>

      {/* Middle: Agent name */}
      <div className="my-auto py-2">
        <p className="text-[11px] uppercase tracking-wider text-zinc-500 font-mono">Agent</p>
        <p className="text-lg font-medium text-zinc-200 mt-0.5 group-hover:text-white">
          {session.agent}
        </p>
      </div>

      {/* Bottom: Time running & Open action */}
      <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs text-zinc-400">
        <div className="flex items-center gap-1.5 font-mono">
          <Clock size={13} className="text-zinc-500" />
          <span>{uptime}</span>
        </div>

        <div className="flex items-center gap-1 text-zinc-400 group-hover:text-white font-medium text-xs transition-colors">
          <span>Chat</span>
          <ArrowUpRight size={14} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
        </div>
      </div>
    </Link>
  );
}

export default function DashboardPage() {
  const openSessions = MOCK_SESSIONS.filter((s) => s.status === "active");

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Minimal Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Open Sessions
            </h1>
            <p className="text-sm text-zinc-400 mt-1">
              Select an active device session to open the agent chat.
            </p>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/[0.04] border border-white/[0.08] text-xs font-mono text-zinc-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>{openSessions.length} live</span>
          </div>
        </div>

        {/* Mobile View: Clean Device Table / List */}
        <div className="sm:hidden rounded-2xl border border-white/[0.08] bg-[#141417] p-1.5 shadow-sm">
          {openSessions.map((session) => (
            <SessionTableRow key={session.id} session={session} />
          ))}
        </div>

        {/* Desktop / Tablet View: Square Cards Grid */}
        <div className="hidden sm:grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {openSessions.map((session) => (
            <SessionSquareCard key={session.id} session={session} />
          ))}
        </div>

        {openSessions.length === 0 && (
          <div className="flex flex-col items-center justify-center p-12 text-center rounded-2xl border border-white/[0.06] bg-[#141417]">
            <p className="text-zinc-400 text-sm">No active sessions found.</p>
            <p className="text-zinc-600 text-xs mt-1">Start a remote agent on any connected device to see it here.</p>
          </div>
        )}
      </div>
    </AppShell>
  );
}
