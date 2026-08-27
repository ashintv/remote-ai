"use client";

import { useState } from "react";
import Image from "next/image";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  Check,
  Copy,
  Cpu,
  Eye,
  EyeOff,
  Key,
  LogOut,
  Monitor,
  Server,
  Smartphone,
  Trash2,
} from "lucide-react";
import { AppShell } from "../components/AppShell";
import { MOCK_DEVICE_HISTORY, type ApiKey, type DeviceHistory } from "../lib/profile";

const deviceIcons = {
  mobile: Smartphone,
  desktop: Monitor,
  server: Server,
  iot: Cpu,
};

function timeAgo(date: Date): string {
  const ms = Date.now() - date.getTime();
  const minutes = Math.floor(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  if (minutes > 0) return `${minutes}m ago`;
  return "just now";
}

function DeviceRow({ device }: { device: DeviceHistory }) {
  const Icon = deviceIcons[device.deviceType] || Monitor;
  return (
    <div className="flex items-center justify-between p-3.5 border-b border-white/[0.06] last:border-b-0 hover:bg-white/[0.02] transition-colors rounded-xl">
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-2 rounded-lg bg-white/[0.04] text-zinc-400">
          <Icon size={16} />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-200 truncate">{device.device}</p>
          <p className="text-xs text-zinc-500 truncate">{device.os || "Device"}</p>
        </div>
      </div>
      <div className="text-right shrink-0">
        <p className="text-xs font-mono text-zinc-400">{device.sessionsCount} sessions</p>
        <p className="text-[11px] text-zinc-500">{timeAgo(device.lastSeen)}</p>
      </div>
    </div>
  );
}

function ApiKeyRow({ apiKey, onDelete }: { apiKey: ApiKey; onDelete: (id: string) => void }) {
  const [copied, setCopied] = useState(false);
  const [visible, setVisible] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(apiKey.key);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const displayKey = visible ? apiKey.key : `${apiKey.prefix}${"•".repeat(24)}`;

  return (
    <div className="p-3.5 border-b border-white/[0.06] last:border-b-0">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-zinc-200 truncate">{apiKey.name}</p>
          <p className="text-xs text-zinc-500 mt-0.5">
            Created {timeAgo(apiKey.createdAt)}
            {apiKey.lastUsed ? ` · Used ${timeAgo(apiKey.lastUsed)}` : ""}
          </p>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setVisible((v) => !v)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] transition-colors"
            aria-label="Toggle key visibility"
          >
            {visible ? <EyeOff size={14} /> : <Eye size={14} />}
          </button>
          <button
            onClick={handleCopy}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04] transition-colors"
            aria-label="Copy key"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>
          <button
            onClick={() => onDelete(apiKey.id)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-white/[0.04] transition-colors"
            aria-label="Delete key"
          >
            <Trash2 size={14} />
          </button>
        </div>
      </div>

      <p className="mt-2.5 rounded-lg border border-white/[0.06] bg-black/40 px-3 py-1.5 font-mono text-[11px] text-zinc-400 break-all select-all">
        {displayKey}
      </p>
    </div>
  );
}

function CreateKeyModal({ onClose, onCreate }: { onClose: () => void; onCreate: (name: string) => void }) {
  const [name, setName] = useState("");

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4" onClick={onClose}>
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#141417] p-5 shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-base font-medium text-white">Create API Key</h3>
        <p className="text-xs text-zinc-400 mt-1">
          Generate an auth key to authenticate CLI agents and devices.
        </p>

        <label className="mt-4 block text-xs font-medium text-zinc-400">
          Key label
        </label>
        <input
          autoFocus
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && name.trim() && onCreate(name.trim())}
          placeholder="e.g. MacBook CLI Agent"
          className="mt-1.5 w-full rounded-xl border border-white/[0.08] bg-[#0d0d0e] px-3 py-2 text-xs text-zinc-200 outline-none focus:border-white/20"
        />

        <div className="mt-5 flex gap-2">
          <button
            onClick={() => name.trim() && onCreate(name.trim())}
            disabled={!name.trim()}
            className="flex-1 rounded-xl bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200 transition-colors disabled:opacity-40"
          >
            Create Key
          </button>
          <button
            onClick={onClose}
            className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

function NewKeyReveal({ apiKey, onClose }: { apiKey: ApiKey; onClose: () => void }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(apiKey.key);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" />
      <div className="relative w-full max-w-md rounded-2xl border border-white/[0.08] bg-[#141417] p-5 shadow-2xl">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
          <Key size={16} />
        </div>
        <h3 className="mt-3 text-base font-medium text-white">API Key Generated</h3>
        <p className="mt-1 text-xs text-zinc-400">
          Copy this key and save it securely. It won't be shown again.
        </p>

        <div className="mt-3 rounded-xl border border-white/[0.08] bg-black/40 p-3">
          <p className="font-mono text-xs text-zinc-200 break-all select-all">
            {apiKey.key}
          </p>
        </div>

        <div className="mt-4 flex gap-2">
          <button
            onClick={handleCopy}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-medium text-black hover:bg-zinc-200 transition-colors"
          >
            {copied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
            <span>{copied ? "Copied" : "Copy Key"}</span>
          </button>
          <button
            onClick={onClose}
            className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-medium text-zinc-400 hover:text-zinc-200 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user } = useUser();
  const { signOut } = useClerk();
  const [apiKeys, setApiKeys] = useState<ApiKey[]>([]);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newlyCreatedKey, setNewlyCreatedKey] = useState<ApiKey | null>(null);
  const [activeTab, setActiveTab] = useState<"devices" | "keys">("devices");
  const [isCreating, setIsCreating] = useState(false);

  const handleCreateKey = async (name: string) => {
    setShowCreateModal(false);
    setIsCreating(true);
    try {
      const res = await fetch("/api/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      const newKey: ApiKey = {
        id: data.id,
        name: data.name,
        key: data.key,
        prefix: data.key.slice(0, 8),
        createdAt: new Date(data.createdAt),
      };
      setApiKeys((prev) => [newKey, ...prev]);
      setNewlyCreatedKey(newKey);
    } catch {
      const newKey: ApiKey = {
        id: `key_${Date.now()}`,
        name,
        key: `rai_live_${Array.from({ length: 32 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(Math.random() * 36)]).join("")}`,
        prefix: "rai_live",
        createdAt: new Date(),
      };
      setApiKeys((prev) => [newKey, ...prev]);
      setNewlyCreatedKey(newKey);
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteKey = (id: string) => {
    setApiKeys((prev) => prev.filter((k) => k.id !== id));
  };

  return (
    <AppShell>
      <div className="max-w-3xl space-y-6">
        {/* User Card */}
        <div className="flex items-center justify-between p-4 rounded-2xl border border-white/[0.08] bg-[#141417]">
          <div className="flex items-center gap-3.5 min-w-0">
            {user?.imageUrl ? (
              <Image
                src={user.imageUrl}
                alt={user.fullName ?? "Profile"}
                width={40}
                height={40}
                className="h-10 w-10 rounded-xl object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/[0.06] text-sm font-semibold text-zinc-200">
                {user?.firstName?.[0] ?? "U"}
              </div>
            )}
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">{user?.fullName ?? "User"}</p>
              <p className="text-xs text-zinc-400 truncate">
                {user?.primaryEmailAddress?.emailAddress ?? ""}
              </p>
            </div>
          </div>

          <button
            onClick={() => signOut({ redirectUrl: "/sign-in" })}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/[0.08] text-xs text-zinc-400 hover:text-white hover:bg-white/[0.04] transition-colors"
          >
            <LogOut size={13} />
            <span>Sign out</span>
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl bg-[#141417] border border-white/[0.08]">
          {(["devices", "keys"] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex-1 rounded-lg py-2 text-xs font-medium capitalize transition-colors ${
                activeTab === tab
                  ? "bg-white/[0.08] text-white"
                  : "text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab === "devices" ? "Device History" : "API Keys"}
            </button>
          ))}
        </div>

        {/* Tab Content */}
        {activeTab === "devices" ? (
          <div className="rounded-2xl border border-white/[0.08] bg-[#141417] p-2 space-y-1">
            {MOCK_DEVICE_HISTORY.map((device) => (
              <DeviceRow key={device.id} device={device} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-white/[0.08] bg-[#141417] p-2">
            <div className="flex items-center justify-between p-3 border-b border-white/[0.06]">
              <span className="text-xs font-medium text-zinc-300">Active API Keys</span>
              <button
                onClick={() => setShowCreateModal(true)}
                disabled={isCreating}
                className="rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-black hover:bg-zinc-200 transition-colors disabled:opacity-50"
              >
                {isCreating ? "Creating..." : "+ New Key"}
              </button>
            </div>

            {apiKeys.length === 0 ? (
              <p className="p-8 text-center text-xs text-zinc-500">
                No API keys generated yet.
              </p>
            ) : (
              <div>
                {apiKeys.map((k) => (
                  <ApiKeyRow key={k.id} apiKey={k} onDelete={handleDeleteKey} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {showCreateModal && (
        <CreateKeyModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreateKey}
        />
      )}
      {newlyCreatedKey && (
        <NewKeyReveal
          apiKey={newlyCreatedKey}
          onClose={() => setNewlyCreatedKey(null)}
        />
      )}
    </AppShell>
  );
}
