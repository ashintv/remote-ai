"use client";

import { useState, useEffect, type ChangeEvent } from "react";
import { Copy, Check, Terminal, Wifi, ArrowRight, X, AlertCircle, Eye, EyeOff, KeyRound } from "lucide-react";
import { requestRoomToken } from "../lib/socketClient";

interface ConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConnectRoom: (roomId: string, token: string, wsUrl?: string) => void;
  currentRoomId?: string;
  isConnected?: boolean;
}

type RealtimeProviderId = "relay" | "livekit" | "ably" | "pusher" | "custom";

const REALTIME_PROVIDERS: Array<{
  id: RealtimeProviderId;
  label: string;
  rank: "🥇" | "🥈" | "🥉" | "4" | "5";
  bestFor: string;
  credentialsHint: string;
  defaultHttpUrl?: string;
  defaultWsUrl: string;
  supportsRelayRoomApi: boolean;
}> = [
  {
    id: "relay",
    label: "Built-in Relay",
    rank: "4",
    bestFor: "Default local setup",
    credentialsHint: "Auto API key + room tokens",
    defaultHttpUrl: "http://localhost:4000",
    defaultWsUrl: "ws://localhost:4000/socket",
    supportsRelayRoomApi: true,
  },
  {
    id: "livekit",
    label: "LiveKit",
    rank: "🥇",
    bestFor: "Rich realtime",
    credentialsHint: "LiveKit room + access tokens",
    defaultWsUrl: "wss://your-project.livekit.cloud",
    supportsRelayRoomApi: false,
  },
  {
    id: "ably",
    label: "Ably",
    rank: "🥈",
    bestFor: "Pure realtime messaging",
    credentialsHint: "Ably token auth / API key",
    defaultWsUrl: "wss://realtime.ably.io",
    supportsRelayRoomApi: false,
  },
  {
    id: "pusher",
    label: "Pusher",
    rank: "🥉",
    bestFor: "Simple WebSocket apps",
    credentialsHint: "Channel auth token",
    defaultWsUrl: "wss://ws-<cluster>.pusher.com/app/<app-key>",
    supportsRelayRoomApi: false,
  },
  {
    id: "custom",
    label: "Custom",
    rank: "5",
    bestFor: "Bring your own endpoint",
    credentialsHint: "Custom signed token",
    defaultWsUrl: "wss://your-realtime-endpoint",
    supportsRelayRoomApi: false,
  },
];

function getProviderConfig(providerId: RealtimeProviderId) {
  return REALTIME_PROVIDERS.find((item) => item.id === providerId) ?? REALTIME_PROVIDERS[0];
}

function getStoredProvider(): RealtimeProviderId {
  if (typeof window === "undefined") return "relay";
  const saved = localStorage.getItem("rai_realtime_provider");
  return REALTIME_PROVIDERS.some((item) => item.id === saved) ? (saved as RealtimeProviderId) : "relay";
}

function generateLocalApiKey(): string {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  const random = Array.from({ length: 32 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join("");
  return `rai_live_${random}`;
}

export function ConnectModal({
  isOpen,
  onClose,
  onConnectRoom,
  currentRoomId,
}: ConnectModalProps) {
  const [roomIdInput, setRoomIdInput] = useState(currentRoomId || "");
  const [provider, setProvider] = useState<RealtimeProviderId>(() => getStoredProvider());
  const [relayHttpUrl, setRelayHttpUrl] = useState(() => {
    const providerConfig = getProviderConfig(getStoredProvider());
    if (typeof window === "undefined") return providerConfig.defaultHttpUrl || "http://localhost:4000";
    return localStorage.getItem("rai_relay_http_url") || providerConfig.defaultHttpUrl || "http://localhost:4000";
  });
  const [relayWsUrl, setRelayWsUrl] = useState(() => {
    const providerConfig = getProviderConfig(getStoredProvider());
    if (typeof window === "undefined") return providerConfig.defaultWsUrl;
    return localStorage.getItem("rai_relay_ws_url") || providerConfig.defaultWsUrl;
  });
  const [customToken, setCustomToken] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("rai_realtime_web_token") || localStorage.getItem("rai_realtime_token") || "";
  });
  const [customCliToken, setCustomCliToken] = useState(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("rai_realtime_cli_token") || "";
  });
  const [apiKey, setApiKey] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem("rai_active_api_key") || "";
  });
  const [showApiKey, setShowApiKey] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const selectedProvider = getProviderConfig(provider);

  // Auto-generate or retrieve API key on open
  useEffect(() => {
    if (!isOpen) return;
    if (!selectedProvider.supportsRelayRoomApi || apiKey) return;

    fetch("/api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "CLI Connect Key" }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.key) {
          setApiKey(data.key);
          localStorage.setItem("rai_active_api_key", data.key);
        } else {
          const fallback = generateLocalApiKey();
          setApiKey(fallback);
          localStorage.setItem("rai_active_api_key", fallback);
        }
      })
      .catch(() => {
        const fallback = generateLocalApiKey();
        setApiKey(fallback);
        localStorage.setItem("rai_active_api_key", fallback);
      });
  }, [apiKey, isOpen, selectedProvider.supportsRelayRoomApi]);

  if (!isOpen) return null;

  const handleCreateOrJoin = async () => {
    setLoading(true);
    setError(null);
    try {
      localStorage.setItem("rai_realtime_provider", provider);
      localStorage.setItem("rai_relay_ws_url", relayWsUrl);
      localStorage.setItem("rai_realtime_room_id", roomIdInput.trim());

      if (selectedProvider.supportsRelayRoomApi) {
        localStorage.setItem("rai_relay_http_url", relayHttpUrl);
        const webResult = await requestRoomToken(relayHttpUrl, roomIdInput.trim() || undefined, "web");
        const cliResult = await requestRoomToken(relayHttpUrl, webResult.room_id, "cli");
        setCreatedToken(cliResult.token);
        setRoomIdInput(webResult.room_id);

        onConnectRoom(webResult.room_id, webResult.token, relayWsUrl);
      } else {
        const roomId = roomIdInput.trim();
        const token = customToken.trim();
        const cliToken = customCliToken.trim() || token;

        if (!roomId) {
          throw new Error("Room Identifier is required for non-relay providers");
        }
        if (!token) {
          throw new Error("Connection token is required for non-relay providers");
        }

        localStorage.setItem("rai_realtime_web_token", token);
        localStorage.setItem("rai_realtime_cli_token", cliToken);
        localStorage.setItem("rai_realtime_token", token);
        setCreatedToken(null);
        onConnectRoom(roomId, token, relayWsUrl);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to connect to relay server");
    } finally {
      setLoading(false);
    }
  };

  const cliCommand = selectedProvider.supportsRelayRoomApi
    ? createdToken
      ? `npm --prefix cli start -- --token "${createdToken}" --relay "${relayWsUrl}"`
      : `npm --prefix cli start -- --api-key "${apiKey || "<api_key>"}" --relay "${relayWsUrl}"`
    : `npm --prefix cli start -- --token "${customCliToken || customToken || "<cli_token>"}" --room "${roomIdInput || "<room_id>"}" --relay "${relayWsUrl}"`;

  const handleProviderConfigUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        wsUrl?: string;
        roomId?: string;
        webToken?: string;
        cliToken?: string;
      };

      if (parsed.wsUrl) setRelayWsUrl(parsed.wsUrl);
      if (parsed.roomId) setRoomIdInput(parsed.roomId);
      if (parsed.webToken) setCustomToken(parsed.webToken);
      if (parsed.cliToken) setCustomCliToken(parsed.cliToken);
      setError(null);
    } catch {
      setError("Invalid provider config file. Expected JSON with wsUrl/roomId/webToken/cliToken.");
    } finally {
      e.target.value = "";
    }
  };

  const handleCopyCommand = async () => {
    await navigator.clipboard.writeText(cliCommand);
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 2000);
  };

  const handleCopyApiKey = async () => {
    if (!apiKey) return;
    await navigator.clipboard.writeText(apiKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in duration-100">
      <div className="relative w-full max-w-lg rounded-2xl border border-white/[0.08] bg-[#141417] p-5 shadow-2xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/[0.06] border border-white/[0.08] text-amber-400">
              <Wifi size={16} />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-white">Realtime Connection</h2>
              <p className="text-xs text-zinc-400">
                Connect your web session to a relay-compatible realtime service
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            aria-label="Close"
          >
            <X size={15} />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs text-red-300">
            <AlertCircle size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Connection Options */}
        <div className="space-y-2 text-xs">
          <div>
            <label className="block text-zinc-400 mb-1 text-[11px]">Realtime Provider:</label>
            <div className="overflow-hidden rounded-xl border border-white/[0.08]">
              <div className="grid grid-cols-[48px_1fr_1fr] bg-[#0e0e11] px-3 py-2 text-[11px] text-zinc-500">
                <span>#</span>
                <span>Provider</span>
                <span>Best for</span>
              </div>
              {REALTIME_PROVIDERS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => {
                    const config = getProviderConfig(option.id);
                    setProvider(option.id);
                    setRelayWsUrl(config.defaultWsUrl);
                    if (config.defaultHttpUrl) setRelayHttpUrl(config.defaultHttpUrl);
                    setError(null);
                    setCreatedToken(null);
                  }}
                  className={`grid w-full grid-cols-[48px_1fr_1fr] items-center border-t border-white/[0.06] px-3 py-2 text-left text-xs transition-colors ${
                    provider === option.id ? "bg-white/[0.06] text-white" : "hover:bg-white/[0.03] text-zinc-300"
                  }`}
                >
                  <span>{option.rank}</span>
                  <span>{option.label}</span>
                  <span className="text-zinc-400">{option.bestFor}</span>
                </button>
              ))}
            </div>
            <p className="mt-1 text-[11px] text-zinc-500">{selectedProvider.credentialsHint}</p>
          </div>

          <div>
            <label className="block text-zinc-400 mb-1 text-[11px]">
              Room Identifier ({selectedProvider.supportsRelayRoomApi ? "Optional" : "Required"}):
            </label>
            <input
              type="text"
              placeholder="e.g. room_demo or blank for auto-assigned"
              value={roomIdInput}
              onChange={(e) => setRoomIdInput(e.target.value)}
              className="w-full rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-2 text-xs text-zinc-200 font-mono focus:border-white/20 outline-none"
            />
          </div>

          {selectedProvider.supportsRelayRoomApi && (
            <div>
              <label className="block text-zinc-400 mb-1 text-[11px]">Relay HTTP:</label>
              <input
                type="text"
                value={relayHttpUrl}
                onChange={(e) => setRelayHttpUrl(e.target.value)}
                className="w-full rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-300 font-mono outline-none"
              />
            </div>
          )}

          <div>
            <label className="block text-zinc-400 mb-1 text-[11px]">
              {selectedProvider.supportsRelayRoomApi ? "Relay WS:" : "Realtime WS URL:"}
            </label>
            <input
              type="text"
              value={relayWsUrl}
              onChange={(e) => setRelayWsUrl(e.target.value)}
              className="w-full rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-300 font-mono outline-none"
            />
          </div>

          {!selectedProvider.supportsRelayRoomApi && (
            <div className="space-y-2">
              <div>
                <label className="block text-zinc-400 mb-1 text-[11px]">Web Token:</label>
                <input
                  type="text"
                  value={customToken}
                  onChange={(e) => setCustomToken(e.target.value)}
                  placeholder="Paste provider token for web session"
                  className="w-full rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-300 font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 text-[11px]">CLI Token (optional):</label>
                <input
                  type="text"
                  value={customCliToken}
                  onChange={(e) => setCustomCliToken(e.target.value)}
                  placeholder="Optional separate token for CLI"
                  className="w-full rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-300 font-mono outline-none"
                />
              </div>

              <div>
                <label className="block text-zinc-400 mb-1 text-[11px]">Upload Provider Config JSON:</label>
                <input
                  type="file"
                  accept="application/json,.json"
                  onChange={handleProviderConfigUpload}
                  className="w-full rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-1.5 text-xs text-zinc-300 outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {selectedProvider.supportsRelayRoomApi && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-1.5 text-zinc-300 font-medium">
                <KeyRound size={13} className="text-amber-400" />
                <span>Auto-Generated API Key:</span>
              </label>
              <button
                onClick={() => setShowApiKey((v) => !v)}
                className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                {showApiKey ? <EyeOff size={12} /> : <Eye size={12} />}
                <span>{showApiKey ? "Hide Key" : "Reveal Key"}</span>
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-xl bg-[#0e0e11] border border-white/[0.08] px-3 py-2 text-xs font-mono text-zinc-200">
              <span className="flex-1 truncate select-all">
                {showApiKey ? apiKey : apiKey ? `${apiKey.slice(0, 9)}••••••••••••••••••••••••••••` : "Generating..."}
              </span>
              <button
                onClick={handleCopyApiKey}
                className="flex items-center gap-1 text-zinc-400 hover:text-white transition-colors shrink-0"
                title="Copy API key"
              >
                {copiedKey ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
                <span className="text-[11px]">{copiedKey ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>
        )}

        <button
          onClick={handleCreateOrJoin}
          disabled={loading}
          className="w-full flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-white hover:bg-zinc-200 text-black font-semibold text-xs transition-colors disabled:opacity-50"
        >
          <span>{loading ? "Connecting..." : createdToken ? "Re-connect Room" : `Connect via ${selectedProvider.label}`}</span>
          <ArrowRight size={13} />
        </button>

        {/* CLI Terminal Command */}
        <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span className="flex items-center gap-1.5">
              <Terminal size={13} className="text-zinc-500" />
              <span>Run in Terminal:</span>
            </span>
            <button
              onClick={handleCopyCommand}
              className="flex items-center gap-1 text-amber-400 hover:text-amber-300 transition-colors"
            >
              {copiedCli ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
              <span className="text-[11px] font-medium">{copiedCli ? "Copied" : "Copy Command"}</span>
            </button>
          </div>

          <div className="p-3 rounded-xl bg-[#09090b] border border-white/[0.06] font-mono text-xs text-zinc-300 overflow-x-auto leading-relaxed">
            <code>{cliCommand}</code>
          </div>
        </div>
      </div>
    </div>
  );
}
