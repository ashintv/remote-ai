import type {
  AgentCapabilities,
  AgentName,
  InboundSocketMessage,
  OutboundSocketMessage,
  PromptMessage,
  SetModeMessage,
  NewSessionMessage,
} from "./types";

export interface SocketClientCallbacks {
  onOpen?: () => void;
  onClose?: (code: number, reason: string) => void;
  onError?: (error: Event | Error) => void;
  onAgentConfig?: (agents: Partial<Record<AgentName, AgentCapabilities>>) => void;
  onAgentMessage?: (msg: {
    agent: AgentName;
    session_id: string;
    content: string;
    done: boolean;
  }) => void;
  onAgentError?: (msg: { agent: AgentName; session_id: string; error: string }) => void;
  onPermissionDenied?: (reason: string) => void;
  onStatusUpdate?: (status: "cli_connected" | "cli_disconnected", roomId: string) => void;
}

export interface SocketClientOptions {
  wsUrl?: string;     // e.g. "ws://localhost:4000/socket"
  token: string;      // Room token JWT
  callbacks: SocketClientCallbacks;
}

export class RelaySocketClient {
  private ws: WebSocket | null = null;
  private isDestroyed = false;
  private pingInterval: ReturnType<typeof setInterval> | null = null;

  constructor(private readonly options: SocketClientOptions) {}

  connect(): void {
    if (this.isDestroyed) return;

    const baseWsUrl = this.options.wsUrl || "ws://localhost:4000/socket";
    // Build connection URL with query token
    const url = new URL(baseWsUrl, typeof window !== "undefined" ? window.location.href : "http://localhost:4000");
    url.searchParams.set("token", this.options.token);

    try {
      this.ws = new WebSocket(url.toString());

      this.ws.onopen = () => {
        this.startPing();
        this.options.callbacks.onOpen?.();
      };

      this.ws.onclose = (event) => {
        this.stopPing();
        this.options.callbacks.onClose?.(event.code, event.reason);
      };

      this.ws.onerror = (error) => {
        this.options.callbacks.onError?.(error);
      };

      this.ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data) as InboundSocketMessage;
          this.handleInbound(msg);
        } catch {
          // ignore non-JSON frames
        }
      };
    } catch (err) {
      this.options.callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
    }
  }

  private handleInbound(msg: InboundSocketMessage): void {
    switch (msg.type) {
      case "agent_config":
        this.options.callbacks.onAgentConfig?.(msg.agents);
        break;

      case "agent_message":
        this.options.callbacks.onAgentMessage?.(msg);
        break;

      case "agent_error":
        this.options.callbacks.onAgentError?.(msg);
        break;

      case "permission_denied":
        this.options.callbacks.onPermissionDenied?.(msg.reason);
        break;

      case "status_update":
        this.options.callbacks.onStatusUpdate?.(msg.status, msg.room_id);
        break;

      case "ping":
        this.send({ type: "pong" });
        break;
    }
  }

  send(msg: OutboundSocketMessage): boolean {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return true;
    }
    return false;
  }

  sendPrompt(opts: {
    sessionId: string;
    agent: AgentName;
    content: string;
    skill?: string;
    mode?: string;
  }): boolean {
    // Strip leading "/" from skill if present
    const cleanSkill = opts.skill ? opts.skill.replace(/^\/+/, "").trim() : undefined;

    const payload: PromptMessage = {
      type: "prompt",
      session_id: opts.sessionId,
      agent: opts.agent,
      content: opts.content,
      ...(cleanSkill ? { skill: cleanSkill } : {}),
      ...(opts.mode ? { mode: opts.mode } : {}),
    };

    return this.send(payload);
  }

  setMode(opts: { agent: AgentName; mode: string }): boolean {
    const payload: SetModeMessage = {
      type: "set_mode",
      agent: opts.agent,
      mode: opts.mode,
    };
    return this.send(payload);
  }

  newSession(opts: { agent: AgentName; sessionId: string }): boolean {
    const payload: NewSessionMessage = {
      type: "new_session",
      session_id: opts.sessionId,
      agent: opts.agent,
    };
    return this.send(payload);
  }

  private startPing(): void {
    this.pingInterval = setInterval(() => {
      this.send({ type: "pong" });
    }, 20_000);
  }

  private stopPing(): void {
    if (this.pingInterval) {
      clearInterval(this.pingInterval);
      this.pingInterval = null;
    }
  }

  disconnect(): void {
    this.isDestroyed = true;
    this.stopPing();
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  get isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}

// ─── HTTP Helpers ─────────────────────────────────────────────────────────────

export async function requestRoomToken(
  httpRelayUrl = "http://localhost:4000",
  roomId?: string,
  clientType: "web" | "cli" = "web",
  apiKey?: string
): Promise<{ room_id: string; token: string; agents?: Partial<Record<AgentName, AgentCapabilities>> }> {
  const url = `${httpRelayUrl.replace(/\/$/, "")}/room`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_type: clientType,
      ...(roomId ? { room_id: roomId } : {}),
      ...(apiKey ? { api_key: apiKey } : {}),
    }),
  });

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    throw new Error(errorData.error || `Failed to get room token (status: ${res.status})`);
  }

  return res.json();
}
