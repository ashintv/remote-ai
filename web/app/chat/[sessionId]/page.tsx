"use client";

import { use, useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  Terminal,
  Sparkles,
  MoreVertical,
  Trash2,
  Square,
  RotateCcw,
  Code2,
  Lock,
  ChevronDown,
  Zap,
  Plus,
  Compass,
  AlertTriangle,
  FolderTree,
  Wrench,
  Wifi,
  Folder,
} from "lucide-react";
import { MOCK_SESSIONS, MOCK_AGENTS, formatUptime, type Session } from "../../lib/sessions";
import type {
  AgentCapabilities,
  AgentName,
  ChatMessage,
  Permission,
} from "../../lib/types";
import { RelaySocketClient, requestRoomToken } from "../../lib/socketClient";
import { ConnectModal } from "../../components/ConnectModal";

// ─── CWD Breadcrumb (Last directory slightly bigger & prominent) ───────────────

function CwdBreadcrumb({ path }: { path: string }) {
  const normalized = path.replace(/\\/g, "/");
  const isTilde = normalized.startsWith("~");
  const isAbs = normalized.startsWith("/");

  const parts = normalized.split("/").filter(Boolean);
  if (parts.length === 0) {
    return <span className="font-mono text-xs text-zinc-300">/</span>;
  }

  const lastDir = parts[parts.length - 1]!;
  const parentParts = parts.slice(0, -1);

  let prefix = "";
  if (isTilde) {
    prefix = "~/" + (parentParts.length > 1 ? parentParts.slice(1).join("/") + "/" : "");
  } else if (isAbs) {
    prefix = "/" + (parentParts.length > 0 ? parentParts.join("/") + "/" : "");
  } else if (parentParts.length > 0) {
    prefix = parentParts.join("/") + "/";
  }

  return (
    <div className="flex items-center gap-1 font-mono leading-none truncate max-w-[280px] sm:max-w-[360px]" title={path}>
      <Folder size={11} className="text-zinc-500 shrink-0" />
      {prefix && (
        <span className="text-[11px] text-zinc-500 font-normal truncate">{prefix}</span>
      )}
      <span className="text-[12.5px] font-semibold text-zinc-200 shrink-0 tracking-tight">
        {lastDir}
      </span>
    </div>
  );
}

// ─── Formatted Markdown & Code Blocks ──────────────────────────────────────────

function CodeBlock({ code, language }: { code: string; language?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-3 overflow-hidden rounded-xl border border-white/[0.08] bg-[#0c0c0e]">
      <div className="flex items-center justify-between border-b border-white/[0.06] bg-white/[0.02] px-3.5 py-1.5 text-xs text-zinc-400 font-mono">
        <span>{language || "code"}</span>
        <button
          onClick={handleCopy}
          className="flex items-center gap-1 hover:text-zinc-200 transition-colors p-1 rounded"
          aria-label="Copy code"
        >
          {copied ? <Check size={13} className="text-emerald-400" /> : <Copy size={13} />}
          <span className="text-[11px]">{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-4 font-mono text-xs leading-relaxed text-zinc-200 overflow-x-auto">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function FormattedContent({ text }: { text: string }) {
  const parts = text.split(/(```[\s\S]*?```)/g);

  return (
    <div className="space-y-3 leading-relaxed text-[14.5px] text-zinc-200">
      {parts.map((part, index) => {
        if (part.startsWith("```") && part.endsWith("```")) {
          const lines = part.slice(3, -3).trim().split("\n");
          let language = "";
          let code = part.slice(3, -3).trim();

          if (lines[0] && !lines[0].includes(" ") && lines.length > 1) {
            language = lines[0];
            code = lines.slice(1).join("\n");
          }

          return <CodeBlock key={index} code={code} language={language} />;
        }

        const inlineParts = part.split(/(`[^`]+`)/g);

        return (
          <p key={index} className="whitespace-pre-wrap">
            {inlineParts.map((sub, i) => {
              if (sub.startsWith("`") && sub.endsWith("`")) {
                return (
                  <code
                    key={i}
                    className="px-1.5 py-0.5 mx-0.5 rounded-md bg-white/[0.08] font-mono text-xs text-zinc-200"
                  >
                    {sub.slice(1, -1)}
                  </code>
                );
              }
              return sub;
            })}
          </p>
        );
      })}
    </div>
  );
}

// ─── Initial Messages ─────────────────────────────────────────────────────────

function getInitialMessages(session: Session, agent: AgentName): ChatMessage[] {
  if (agent === "bob") {
    return [
      {
        id: "msg-1",
        role: "assistant",
        agent: "bob",
        content: `Hello! I'm **bob** running live on your **${session.device}** in \`${session.cwd || "~/Desktop/tv/remote-ai"}\`. Type \`/\` in your prompt as a shortcut to insert skills or slash commands.`,
        timestamp: new Date(Date.now() - 1000 * 60 * 15),
      },
      {
        id: "msg-2",
        role: "user",
        content: "Check the test suite status and summary.",
        timestamp: new Date(Date.now() - 1000 * 60 * 12),
      },
      {
        id: "msg-3",
        role: "assistant",
        agent: "bob",
        content: "I ran the test suite across the repository. All unit and integration tests passed cleanly.",
        toolCall: {
          command: "npm test",
          output: "✓ tests/cli_bob.test.ts (5 passed)\n✓ tests/cli_agy.test.ts (5 passed)\n\nTest Files  2 passed (2)\nTests  10 passed (10)",
        },
        timestamp: new Date(Date.now() - 1000 * 60 * 11),
      },
    ];
  }

  return [
    {
      id: "msg-agy-1",
      role: "assistant",
      agent: "agy",
      content: `Hello! I'm **agy** (Antigravity) running live on your **${session.device}** in \`${session.cwd || "~/Desktop/tv/remote-ai"}\`. Type \`/\` to insert skills like \`/design-web\`. What would you like to build?`,
      timestamp: new Date(Date.now() - 1000 * 60 * 10),
    },
  ];
}

// ─── Main Chat Component ──────────────────────────────────────────────────────

export default function ChatPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  const router = useRouter();

  const initialSession = MOCK_SESSIONS.find((item) => item.id === sessionId) || {
    id: sessionId,
    device: "MacBook Pro M3",
    deviceType: "desktop" as const,
    agent: "Bob & Agy (Multi-Agent)",
    primaryAgent: "bob" as AgentName,
    startedAt: new Date(),
    status: "active" as const,
    os: "macOS Sonoma",
    cwd: "~/Desktop/tv/remote-ai",
    isMock: sessionId.startsWith("mock_") || sessionId === "mock_room_01",
    roomId: sessionId,
  };

  const [session, setSession] = useState<Session>(initialSession);
  const [activeAgent, setActiveAgent] = useState<AgentName>(initialSession.primaryAgent || "bob");
  const [agentsConfig, setAgentsConfig] = useState<Record<AgentName, AgentCapabilities>>({
    bob: { ...MOCK_AGENTS.bob },
    agy: { ...MOCK_AGENTS.agy },
  });

  const [activeMode, setActiveMode] = useState<string>("agent");
  const [currentSessionId, setCurrentSessionId] = useState<string>(() => `sess_${Date.now()}`);

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    getInitialMessages(initialSession, initialSession.primaryAgent || "bob")
  );

  const [input, setInput] = useState("");
  const [slashMatchIndex, setSlashMatchIndex] = useState<number>(-1);
  const [slashQuery, setSlashQuery] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [uptime, setUptime] = useState(() => formatUptime(session.startedAt));

  // Dropdown States
  const [showAgentDropdown, setShowAgentDropdown] = useState(false);
  const [showPermissionsPopover, setShowPermissionsPopover] = useState(false);
  const [showModeDropdown, setShowModeDropdown] = useState(false);
  const [showSlashSelector, setShowSlashSelector] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);

  // Socket & Live state
  const [wsStatus, setWsStatus] = useState<"disconnected" | "connecting" | "connected" | "mock">(
    session.isMock ? "mock" : "disconnected"
  );
  const socketClientRef = useRef<RelaySocketClient | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Active agent's capabilities
  const currentCaps = agentsConfig[activeAgent] || MOCK_AGENTS[activeAgent];
  const perms = currentCaps.permissions;

  // Features flags for active agent
  const hasModes = Boolean(currentCaps.modes && currentCaps.modes.length > 0);

  // Filter skills and commands based on user's inline `/` search
  const filteredSkills = (currentCaps.skills || []).filter((s) =>
    s.name.toLowerCase().includes(slashQuery.toLowerCase())
  );
  const filteredCommands = (currentCaps.commands || []).filter((c) =>
    c.flag.toLowerCase().replace(/^\//, "").includes(slashQuery.toLowerCase())
  );

  // Sync mode when switching activeAgent only
  useEffect(() => {
    setShowModeDropdown(false);
    setShowSlashSelector(false);
    setShowPermissionsPopover(false);

    const caps = agentsConfig[activeAgent] || MOCK_AGENTS[activeAgent];
    if (caps.active_mode) {
      setActiveMode(caps.active_mode);
    } else if (caps.modes && caps.modes[0]) {
      setActiveMode(caps.modes[0].id);
    } else {
      setActiveMode("default");
    }
  }, [activeAgent]);

  // Auto-scroll chat
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  // Uptime ticker
  useEffect(() => {
    const interval = setInterval(() => {
      setUptime(formatUptime(session.startedAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [session]);

  // Auto-connect to relay server room on mount
  useEffect(() => {
    let unmounted = false;

    async function autoConnect() {
      try {
        const savedProvider = typeof window !== "undefined" ? localStorage.getItem("rai_realtime_provider") || "relay" : "relay";
        if (savedProvider !== "relay") {
          const wsUrl =
            typeof window !== "undefined"
              ? localStorage.getItem("rai_relay_ws_url") || "ws://localhost:4000/socket"
              : "ws://localhost:4000/socket";
          const roomId = (typeof window !== "undefined" ? localStorage.getItem("rai_realtime_room_id") : null) || session.roomId || sessionId;
          const token =
            (typeof window !== "undefined"
              ? localStorage.getItem("rai_realtime_web_token") || localStorage.getItem("rai_realtime_token")
              : null) || "";

          if (!token) return;
          connectToSocketRoom(roomId, token, wsUrl);
          return;
        }

        const relayHttpUrl =
          typeof window !== "undefined" ? localStorage.getItem("rai_relay_http_url") || "http://localhost:4000" : "http://localhost:4000";
        const relayWsUrl =
          typeof window !== "undefined"
            ? localStorage.getItem("rai_relay_ws_url") || "ws://localhost:4000/socket"
            : "ws://localhost:4000/socket";
        const roomId = session.roomId || sessionId;
        const savedKey = typeof window !== "undefined" ? localStorage.getItem("rai_active_api_key") || undefined : undefined;

        const webResult = await requestRoomToken(relayHttpUrl, roomId, "web", savedKey);
        if (!unmounted && webResult?.token) {
          connectToSocketRoom(webResult.room_id, webResult.token, relayWsUrl);
        }
      } catch (err) {
        console.log("Local relay not reachable, running in mock mode:", err);
      }
    }

    void autoConnect();

    return () => {
      unmounted = true;
      socketClientRef.current?.disconnect();
    };
  }, [sessionId]);

  // ─── WebSocket Client Setup ─────────────────────────────────────────────────

  const connectToSocketRoom = (roomId: string, token: string, wsUrl = "ws://localhost:4000/socket") => {
    socketClientRef.current?.disconnect();
    setWsStatus("connecting");

    const client = new RelaySocketClient({
      wsUrl,
      token,
      callbacks: {
        onOpen: () => {
          setWsStatus("connected");
          setSession((s) => ({ ...s, isMock: false, roomId }));
        },
        onClose: () => {
          setWsStatus("disconnected");
        },
        onError: (err) => {
          console.error("Socket error:", err);
          setWsStatus("disconnected");
        },
        onAgentConfig: (discoveredAgents) => {
          setAgentsConfig((prev) => ({
            ...prev,
            ...(discoveredAgents as Record<AgentName, AgentCapabilities>),
          }));
        },
        onAgentMessage: (msg) => {
          if (msg.done) {
            setIsStreaming(false);
            setMessages((prev) =>
              prev.map((m) => (m.isStreaming ? { ...m, isStreaming: false } : m))
            );
            return;
          }

          setMessages((prev) => {
            const last = prev[prev.length - 1];
            if (last && last.role === "assistant" && last.isStreaming) {
              return [
                ...prev.slice(0, -1),
                { ...last, content: last.content + msg.content, agent: msg.agent },
              ];
            }

            return [
              ...prev,
              {
                id: `ast_${Date.now()}`,
                role: "assistant",
                agent: msg.agent,
                content: msg.content,
                timestamp: new Date(),
                isStreaming: true,
              },
            ];
          });
        },
        onAgentError: (msg) => {
          setIsStreaming(false);
          setMessages((prev) => [
            ...prev,
            {
              id: `err_${Date.now()}`,
              role: "error",
              agent: msg.agent,
              content: `**Agent Error (${msg.agent}):** ${msg.error}`,
              timestamp: new Date(),
            },
          ]);
        },
        onPermissionDenied: (reason) => {
          setIsStreaming(false);
          setMessages((prev) => [
            ...prev,
            {
              id: `denied_${Date.now()}`,
              role: "error",
              content: `**Relay Security Policy Violation:** ${reason}`,
              timestamp: new Date(),
            },
          ]);
        },
        onStatusUpdate: (status) => {
          if (status === "cli_disconnected") {
            setMessages((prev) => [
              ...prev,
              {
                id: `status_${Date.now()}`,
                role: "system",
                content: "⚠️ Remote CLI agent disconnected.",
                timestamp: new Date(),
              },
            ]);
          } else if (status === "cli_connected") {
            setMessages((prev) => [
              ...prev,
              {
                id: `status_${Date.now()}`,
                role: "system",
                content: "✅ Remote CLI agent connected.",
                timestamp: new Date(),
              },
            ]);
          }
        },
      },
    });

    client.connect();
    socketClientRef.current = client;
  };

  // ─── Actions & Handlers ─────────────────────────────────────────────────────

  const handleTogglePermission = (key: keyof Pick<Permission, "read_files" | "write_files" | "run_commands" | "use_mcps">) => {
    setAgentsConfig((prev) => ({
      ...prev,
      [activeAgent]: {
        ...prev[activeAgent],
        permissions: {
          ...prev[activeAgent].permissions,
          [key]: !prev[activeAgent].permissions[key],
        },
      },
    }));
  };

  const handleSetMode = (mode: string) => {
    setActiveMode(mode);
    setAgentsConfig((prev) => ({
      ...prev,
      [activeAgent]: {
        ...prev[activeAgent],
        active_mode: mode,
      },
    }));
    setShowModeDropdown(false);

    if (socketClientRef.current?.isConnected) {
      socketClientRef.current.setMode({ agent: activeAgent, mode });
    }
  };

  const handleNewSession = () => {
    const newId = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setCurrentSessionId(newId);
    setMessages(getInitialMessages(session, activeAgent));

    if (socketClientRef.current?.isConnected) {
      socketClientRef.current.newSession({ agent: activeAgent, sessionId: newId });
    }
  };

  // ─── Inline Shortcut Insertion in Prompt ────────────────────────────────────

  const handleSelectSkill = (skillName: string) => {
    const cleanSkill = skillName.replace(/^\/+/, "").trim();
    const tag = `/${cleanSkill} `;

    if (slashMatchIndex >= 0) {
      const before = input.slice(0, slashMatchIndex);
      const after = input.slice(slashMatchIndex).replace(/^\/[^\s]*/, "");
      setInput(before + tag + after.trimStart());
    } else {
      setInput((prev) => prev ? `${prev} ${tag}` : tag);
    }

    setShowSlashSelector(false);
    textareaRef.current?.focus();
  };

  const handleSelectCommand = (flag: string) => {
    if (slashMatchIndex >= 0) {
      const before = input.slice(0, slashMatchIndex);
      const after = input.slice(slashMatchIndex).replace(/^\/[^\s]*/, "");
      setInput(`${before}${flag} ${after.trimStart()}`);
    } else {
      setInput(flag);
    }

    setShowSlashSelector(false);
    textareaRef.current?.focus();
  };

  // ─── Send Prompt Handler (Extracts skill & keeps '/' in prompt) ──────────────

  const handleSend = () => {
    const rawText = input.trim();
    if (!rawText || isStreaming) return;

    let skillToSend: string | undefined = undefined;

    // Detect if user typed `/<skill_name>` in the prompt
    for (const skill of currentCaps.skills || []) {
      const regex = new RegExp(`\\/${skill.name}\\b`, "i");
      if (regex.test(rawText)) {
        skillToSend = skill.name; // / eliminated for wire message!
        break;
      }
    }

    // Check client permission for allowed skill
    if (skillToSend && currentCaps.permissions.allowed_skills) {
      const allowed = currentCaps.permissions.allowed_skills;
      if (!allowed.includes("*") && !allowed.includes(skillToSend)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `denied_${Date.now()}`,
            role: "error",
            content: `**Permission Denied:** Skill \`"${skillToSend}"\` is not permitted for agent \`"${activeAgent}"\`.`,
            timestamp: new Date(),
          },
        ]);
        return;
      }
    }

    // Check client permission for allowed mode
    if (hasModes && currentCaps.permissions.allowed_modes) {
      const allowed = currentCaps.permissions.allowed_modes;
      if (!allowed.includes("*") && !allowed.includes(activeMode)) {
        setMessages((prev) => [
          ...prev,
          {
            id: `denied_${Date.now()}`,
            role: "error",
            content: `**Permission Denied:** Mode \`"${activeMode}"\` is not permitted for agent \`"${activeAgent}"\`.`,
            timestamp: new Date(),
          },
        ]);
        return;
      }
    }

    // User message representation (keeps natural text with /skill)
    const userMessage: ChatMessage = {
      id: `usr_${Date.now()}`,
      role: "user",
      content: rawText,
      agent: activeAgent,
      skill: skillToSend,
      mode: hasModes ? activeMode : undefined,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    setShowSlashSelector(false);

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    setIsStreaming(true);

    // Live Socket dispatch: wire message strictly eliminates '/' on skill property
    if (socketClientRef.current?.isConnected) {
      socketClientRef.current.sendPrompt({
        sessionId: currentSessionId,
        agent: activeAgent,
        content: rawText, // retains prompt text
        skill: skillToSend, // strictly without '/'
        mode: hasModes ? activeMode : undefined,
      });
      return;
    }

    // Mock Simulation Mode (for Bob & Agy)
    setTimeout(() => {
      let reply = "";
      let toolCall: { command: string; output?: string } | undefined = undefined;

      if (rawText.startsWith("/reset")) {
        reply = `Conversation context cleared for agent **${activeAgent}**.`;
      } else if (rawText.startsWith("/compact")) {
        reply = `Conversation history compacted and optimized. Context window usage reduced.`;
      } else if (skillToSend) {
        if (activeAgent === "agy") {
          reply = `*(Agy skill prompt injection: \`/${skillToSend}\`)*\n\n\`\`\`typescript\n// Executed with /${skillToSend}\nexport const config = {\n  skill: "${skillToSend}",\n  agent: "${activeAgent}",\n  active: true\n};\n\`\`\`\nEverything is operating smoothly.`;
        } else {
          reply = `*(Bob runner applied skill \`/${skillToSend}\` in \`${activeMode}\` mode)*\n\n\`\`\`typescript\n// Executed with /${skillToSend} in ${activeMode} mode\nexport async function handleAction() {\n  return "success";\n}\n\`\`\`\nTask completed.`;
        }
      } else if (rawText.toLowerCase().includes("git") || rawText.toLowerCase().includes("status")) {
        reply = "Current git working tree is clean and synced with `main`.";
        toolCall = {
          command: "git status -sb",
          output: "## main...origin/main [up to date]\nnothing to commit, working tree clean",
        };
      } else if (rawText.toLowerCase().includes("test")) {
        reply = "I ran the test suite across the repository. All 10 unit and integration tests passed cleanly.";
        toolCall = {
          command: "npm test",
          output: "✓ tests/cli_bob.test.ts (5 passed)\n✓ tests/cli_agy.test.ts (5 passed)\n\nTest Files  2 passed (2)\nTests  10 passed (10)",
        };
      } else {
        reply = `Processed instruction on **${activeAgent}** (mode: **${activeMode}**): "${rawText}".\n\n\`\`\`typescript\nexport async function execute() {\n  return "completed";\n}\n\`\`\`\nReady for next instruction.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ast_${Date.now()}`,
          role: "assistant",
          agent: activeAgent,
          content: reply,
          toolCall,
          timestamp: new Date(),
        },
      ]);
      setIsStreaming(false);
    }, 850);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      if (showSlashSelector) {
        if (filteredSkills.length > 0) {
          e.preventDefault();
          handleSelectSkill(filteredSkills[0]!.name);
          return;
        } else if (filteredCommands.length > 0) {
          e.preventDefault();
          handleSelectCommand(filteredCommands[0]!.flag);
          return;
        }
      }
      e.preventDefault();
      handleSend();
    } else if (e.key === "Escape") {
      setShowSlashSelector(false);
    }
  };

  // Detect '/' anywhere in the textarea input and show inline selector
  const handleInput = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    const cursorPos = e.target.selectionStart ?? val.length;
    setInput(val);

    // Look for '/' immediately preceding the cursor
    const textBeforeCursor = val.slice(0, cursorPos);
    const lastSlashIdx = textBeforeCursor.lastIndexOf("/");

    if (lastSlashIdx !== -1) {
      const charBeforeSlash = lastSlashIdx > 0 ? textBeforeCursor[lastSlashIdx - 1] : " ";
      if (charBeforeSlash === " " || charBeforeSlash === "\n" || lastSlashIdx === 0) {
        const query = textBeforeCursor.slice(lastSlashIdx + 1);
        if (!/\s/.test(query)) {
          setSlashMatchIndex(lastSlashIdx);
          setSlashQuery(query);
          setShowSlashSelector(true);
        } else {
          setShowSlashSelector(false);
        }
      } else {
        setShowSlashSelector(false);
      }
    } else {
      setShowSlashSelector(false);
    }

    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
  };

  return (
    <div className="flex h-screen flex-col bg-[#0d0d0e] text-zinc-100 antialiased overflow-hidden">
      {/* ─── Top Header: CWD on Top, Device Name Below, & Agent Switcher ──────── */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] bg-[#111113]/80 backdrop-blur-md px-3 sm:px-4 z-20">
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => router.push("/dashboard")}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={17} />
          </button>

          {/* 1. DIR ON TOP & DEVICE NAME UNDER IT */}
          <div className="flex flex-col justify-center min-w-0">
            <div className="min-w-0">
              <CwdBreadcrumb path={session.cwd || "~/Desktop/tv/remote-ai"} />
            </div>
            <div className="mt-0.5 min-w-0">
              <span className="text-[11px] text-zinc-500 font-mono truncate block">
                {session.device}
              </span>
            </div>
          </div>

          <span className="text-zinc-700 hidden sm:inline">|</span>

          {/* 2. AGENT SWITCHER DROPDOWN (NEXT TO IT) */}
          <div className="relative shrink-0">
            <button
              onClick={() => setShowAgentDropdown((v) => !v)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-semibold text-zinc-100 transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <span
                  className={`h-2 w-2 rounded-full ${
                    activeAgent === "bob" ? "bg-amber-400" : "bg-indigo-400"
                  }`}
                />
                <span className="capitalize">{activeAgent}</span>
              </div>
              <span className="text-[10px] font-mono font-normal text-zinc-400">
                v{currentCaps.version}
              </span>
              <ChevronDown size={13} className="text-zinc-400 ml-0.5" />
            </button>

            {showAgentDropdown && (
              <div className="absolute left-0 top-full mt-1.5 w-44 rounded-xl border border-white/[0.08] bg-[#17171a] p-1 shadow-2xl z-50">
                {(["bob", "agy"] as AgentName[]).map((agentKey) => (
                  <button
                    key={agentKey}
                    onClick={() => {
                      setActiveAgent(agentKey);
                      setShowAgentDropdown(false);
                    }}
                    className={`flex items-center justify-between w-full px-3 py-2 text-xs rounded-lg transition-colors ${
                      activeAgent === agentKey
                        ? "bg-white/[0.08] text-white font-medium"
                        : "text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          agentKey === "bob" ? "bg-amber-400" : "bg-indigo-400"
                        }`}
                      />
                      <span className="capitalize">{agentKey}</span>
                    </div>
                    {activeAgent === agentKey && (
                      <Check size={13} className="text-emerald-400" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Active Connection & Uptime Badge */}
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            {wsStatus === "connected" ? (
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>Live CLI · {uptime}</span>
              </div>
            ) : wsStatus === "connecting" ? (
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/20 text-amber-400 text-[11px] font-mono">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
                <span>Connecting to Port 4000...</span>
              </div>
            ) : (
              <button
                onClick={() => setShowConnectModal(true)}
                className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-400 hover:text-zinc-200 text-[11px] font-mono transition-colors"
                title="Relay server not connected — click to connect"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-zinc-500" />
                <span>Offline · Connect</span>
              </button>
            )}
          </div>
        </div>

        {/* Header Right Actions */}
        <div className="flex items-center gap-2">
          {/* New Session Button */}
          <button
            onClick={handleNewSession}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-300 transition-colors"
            title="Start new conversation session"
          >
            <Plus size={14} />
            <span className="hidden sm:inline">New Session</span>
          </button>

          {/* More Options Menu */}
          <div className="relative">
            <button
              onClick={() => setShowMenu((v) => !v)}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
              aria-label="Options"
            >
              <MoreVertical size={16} />
            </button>

            {showMenu && (
              <div className="absolute right-0 top-full mt-1.5 w-44 rounded-xl border border-white/[0.08] bg-[#17171a] p-1 shadow-2xl z-50">
                <button
                  onClick={() => {
                    handleNewSession();
                    setShowMenu(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.06] rounded-lg transition-colors"
                >
                  <RotateCcw size={13} />
                  <span>Reset conversation</span>
                </button>
                <button
                  onClick={() => {
                    setShowConnectModal(true);
                    setShowMenu(false);
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.06] rounded-lg transition-colors"
                >
                  <Wifi size={13} />
                  <span>Relay connection</span>
                </button>
                <button
                  onClick={() => {
                    setShowMenu(false);
                    router.push("/dashboard");
                  }}
                  className="flex w-full items-center gap-2 px-3 py-2 text-xs text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                >
                  <Trash2 size={13} />
                  <span>Close session</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ─── Chat Messages Thread ────────────────────────────────────────────── */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.map((message) => {
            const isUser = message.role === "user";
            const isError = message.role === "error";
            const isSystem = message.role === "system";

            if (isSystem) {
              return (
                <div key={message.id} className="flex justify-center my-2">
                  <span className="px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.06] text-xs text-zinc-400 font-mono">
                    {message.content}
                  </span>
                </div>
              );
            }

            if (isError) {
              return (
                <div
                  key={message.id}
                  className="flex items-start gap-3 p-3.5 rounded-2xl bg-red-500/10 border border-red-500/20 text-red-300 text-xs leading-relaxed"
                >
                  <AlertTriangle size={16} className="text-red-400 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <FormattedContent text={message.content} />
                  </div>
                </div>
              );
            }

            return (
              <div
                key={message.id}
                className={`flex gap-3.5 ${isUser ? "justify-end" : "justify-start"}`}
              >
                {!isUser && (
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#27272a] border border-white/[0.08] text-amber-400 mt-0.5">
                    <Sparkles size={14} />
                  </div>
                )}

                <div
                  className={`relative max-w-[85%] sm:max-w-[78%] ${
                    isUser
                      ? "rounded-2xl bg-[#27272a] px-4 py-3 text-zinc-100 border border-white/[0.06]"
                      : "space-y-2 pt-0.5"
                  }`}
                >
                  {/* Assistant Header Tag */}
                  {!isUser && (
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-[11px] font-mono font-semibold uppercase text-zinc-300">
                        {message.agent || activeAgent}
                      </span>
                      <span className="text-[10px] text-zinc-500 font-mono">
                        {message.timestamp.toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                  )}

                  {isUser ? (
                    <div>
                      <FormattedContent text={message.content} />
                    </div>
                  ) : (
                    <>
                      {/* Tool Execution Box */}
                      {message.toolCall && (
                        <div className="mb-3 rounded-xl border border-white/[0.08] bg-[#121215] overflow-hidden text-xs">
                          <div className="flex items-center gap-2 px-3 py-1.5 bg-white/[0.02] border-b border-white/[0.06] text-zinc-400 font-mono">
                            <Terminal size={12} className="text-zinc-500" />
                            <span>{message.toolCall.command}</span>
                          </div>
                          {message.toolCall.output && (
                            <pre className="p-3 font-mono text-[11px] leading-relaxed text-zinc-400 overflow-x-auto bg-black/30">
                              <code>{message.toolCall.output}</code>
                            </pre>
                          )}
                        </div>
                      )}

                      <FormattedContent text={message.content} />
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {/* Streaming Indicator */}
          {isStreaming && (
            <div className="flex gap-3.5 items-start">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#27272a] border border-white/[0.08] text-amber-400">
                <Sparkles size={14} />
              </div>
              <div className="flex items-center gap-1.5 py-2">
                <span className="h-2 w-2 rounded-full bg-zinc-500 animate-pulse" />
                <span className="h-2 w-2 rounded-full bg-zinc-500 animate-pulse [animation-delay:200ms]" />
                <span className="h-2 w-2 rounded-full bg-zinc-500 animate-pulse [animation-delay:400ms]" />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>
      </main>

      {/* ─── Bottom Input Area with Inline '/' Shortcut & Mode Selector ───────── */}
      <footer className="shrink-0 p-4 pt-1 bg-gradient-to-t from-[#0d0d0e] via-[#0d0d0e] to-transparent">
        <div className="max-w-3xl mx-auto space-y-2">
          {/* ─── INLINE '/' SHORTCUT SELECTOR (APPEARS WHEN TYPING '/') ────── */}
          {showSlashSelector && (filteredSkills.length > 0 || filteredCommands.length > 0) && (
            <div className="rounded-2xl border border-white/[0.1] bg-[#18181b] p-2 shadow-2xl mb-2 animate-in fade-in duration-100 max-h-56 overflow-y-auto">
              {/* Skills group */}
              {filteredSkills.length > 0 && (
                <div>
                  <div className="px-2 py-1 text-[10.5px] font-mono text-zinc-400 uppercase tracking-wider">
                    Skills ({activeAgent})
                  </div>
                  {filteredSkills.map((skill) => (
                    <button
                      key={skill.name}
                      onClick={() => handleSelectSkill(skill.name)}
                      className="flex items-center justify-between w-full p-2 rounded-xl hover:bg-white/[0.06] text-left text-xs transition-colors group"
                    >
                      <div className="flex items-center gap-2">
                        <Zap size={13} className="text-amber-400 group-hover:scale-110 transition-transform" />
                        <span className="font-mono text-amber-300 font-medium">/{skill.name}</span>
                      </div>
                      <span className="text-zinc-400 text-[11px] truncate max-w-[60%]">
                        {skill.description}
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {/* Commands group */}
              {filteredCommands.length > 0 && (
                <div className={filteredSkills.length > 0 ? "mt-2 pt-2 border-t border-white/[0.06]" : ""}>
                  <div className="px-2 py-1 text-[10.5px] font-mono text-zinc-400 uppercase tracking-wider">
                    Commands ({activeAgent})
                  </div>
                  {filteredCommands.map((cmd) => (
                    <button
                      key={cmd.flag}
                      onClick={() => handleSelectCommand(cmd.flag)}
                      className="flex items-center justify-between w-full p-2 rounded-xl hover:bg-white/[0.06] text-left text-xs transition-colors"
                    >
                      <span className="font-mono text-zinc-300 font-medium">{cmd.flag}</span>
                      <span className="text-zinc-400 text-[11px] truncate">{cmd.description}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Clean Input Box Container */}
          <div className="relative rounded-2xl border border-white/[0.12] bg-[#18181b] focus-within:border-white/25 transition-all shadow-lg p-2 sm:p-2.5">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${activeAgent}... (type / for shortcuts)`}
              className="w-full resize-none bg-transparent px-2.5 py-1 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 outline-none max-h-[180px]"
            />

            {/* Bottom Controls Bar */}
            <div className="flex items-center justify-between pt-1 px-1">
              <div className="flex items-center gap-2 overflow-x-auto scrollbar-none">
                {/* Agent Tag */}
                <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-mono">
                  <Code2 size={13} />
                  <span className="capitalize">{activeAgent}</span>
                </div>

                {/* ─── MODE SELECTOR DROPDOWN (FOR BOB) ────────────────────── */}
                {hasModes && (
                  <div className="relative z-30">
                    <button
                      type="button"
                      onClick={() => setShowModeDropdown((v) => !v)}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] text-xs font-mono text-zinc-200 transition-colors"
                    >
                      <Compass size={12} className="text-amber-400" />
                      <span className="capitalize">{activeMode}</span>
                      <ChevronDown size={11} className="opacity-60" />
                    </button>

                    {showModeDropdown && (
                      <div className="absolute bottom-full left-0 mb-2 w-48 rounded-xl border border-white/[0.1] bg-[#1a1a1e] p-1.5 shadow-2xl z-50">
                        <div className="px-2 py-1 text-[10.5px] font-mono text-zinc-400 uppercase tracking-wider border-b border-white/[0.06] mb-1">
                          Bob Modes
                        </div>
                        <div className="space-y-0.5 max-h-48 overflow-y-auto">
                          {currentCaps.modes.map((mode) => (
                            <button
                              key={mode.id}
                              type="button"
                              onClick={() => handleSetMode(mode.id)}
                              className={`flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors ${
                                activeMode === mode.id
                                  ? "bg-amber-500/20 text-amber-300 font-medium border border-amber-500/30"
                                  : "text-zinc-300 hover:text-white hover:bg-white/[0.06]"
                              }`}
                            >
                              <span>{mode.label}</span>
                              {activeMode === mode.id && (
                                <Check size={13} className="text-amber-400" />
                              )}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Side Actions: Permissions Tick List + Send Button */}
              <div className="flex items-center gap-2">
                {/* ─── PERMISSION TICK LIST BUTTON (NEAR SEND BUTTON) ───────── */}
                <div className="relative z-30">
                  <button
                    type="button"
                    onClick={() => setShowPermissionsPopover((v) => !v)}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-zinc-300 hover:text-white transition-colors"
                    title="Permissions Checklist"
                  >
                    <Lock size={12} className="text-amber-400" />
                    <span className="text-[11px] font-mono hidden sm:inline">Permissions</span>
                    <ChevronDown size={11} className="opacity-60" />
                  </button>

                  {/* Permissions Tick List Popover */}
                  {showPermissionsPopover && (
                    <div className="absolute bottom-full right-0 mb-2 w-64 rounded-2xl border border-white/[0.1] bg-[#18181b] p-3 shadow-2xl z-50 space-y-2.5 animate-in fade-in duration-100">
                      <div className="flex items-center justify-between border-b border-white/[0.06] pb-2">
                        <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                          <Lock size={13} className="text-amber-400" />
                          <span>{activeAgent.toUpperCase()} Permissions</span>
                        </span>
                        <span className="text-[10px] font-mono text-zinc-400">
                          v{currentCaps.version}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs">
                        {/* Read files toggle */}
                        <button
                          type="button"
                          onClick={() => handleTogglePermission("read_files")}
                          className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-white/[0.04] text-zinc-200 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <FolderTree size={13} className="text-zinc-400" />
                            <span>Can read files</span>
                          </div>
                          <span
                            className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                              perms.read_files ? "bg-emerald-500 text-black font-bold" : "bg-white/10 text-transparent"
                            }`}
                          >
                            {perms.read_files && <Check size={11} strokeWidth={3} />}
                          </span>
                        </button>

                        {/* Write files toggle */}
                        <button
                          type="button"
                          onClick={() => handleTogglePermission("write_files")}
                          className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-white/[0.04] text-zinc-200 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <FolderTree size={13} className="text-zinc-400" />
                            <span>Can write files</span>
                          </div>
                          <span
                            className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                              perms.write_files ? "bg-emerald-500 text-black font-bold" : "bg-white/10 text-transparent"
                            }`}
                          >
                            {perms.write_files && <Check size={11} strokeWidth={3} />}
                          </span>
                        </button>

                        {/* Run commands toggle */}
                        <button
                          type="button"
                          onClick={() => handleTogglePermission("run_commands")}
                          className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-white/[0.04] text-zinc-200 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <Terminal size={13} className="text-zinc-400" />
                            <span>Can run commands</span>
                          </div>
                          <span
                            className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                              perms.run_commands ? "bg-emerald-500 text-black font-bold" : "bg-white/10 text-transparent"
                            }`}
                          >
                            {perms.run_commands && <Check size={11} strokeWidth={3} />}
                          </span>
                        </button>

                        {/* Use MCPs toggle */}
                        <button
                          type="button"
                          onClick={() => handleTogglePermission("use_mcps")}
                          className="flex items-center justify-between w-full p-2 rounded-lg hover:bg-white/[0.04] text-zinc-200 transition-colors"
                        >
                          <div className="flex items-center gap-2">
                            <Wrench size={13} className="text-zinc-400" />
                            <span>Can use MCP tools</span>
                          </div>
                          <span
                            className={`h-4 w-4 rounded flex items-center justify-center text-[10px] ${
                              perms.use_mcps ? "bg-emerald-500 text-black font-bold" : "bg-white/10 text-transparent"
                            }`}
                          >
                            {perms.use_mcps && <Check size={11} strokeWidth={3} />}
                          </span>
                        </button>
                      </div>

                      {/* MCPs list (if any for Bob) */}
                      {currentCaps.mcps && currentCaps.mcps.length > 0 && (
                        <div className="pt-2 border-t border-white/[0.06] text-[11px] text-zinc-400">
                          <span className="font-mono text-zinc-300">MCPs: </span>
                          <span>{currentCaps.mcps.map((m) => m.name).join(", ")}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Send Button */}
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || isStreaming}
                  className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-black disabled:bg-white/[0.08] disabled:text-zinc-600 hover:bg-zinc-200 transition-colors disabled:cursor-not-allowed shrink-0"
                  aria-label="Send message"
                >
                  {isStreaming ? (
                    <Square size={13} className="fill-current" />
                  ) : (
                    <ArrowUp size={16} strokeWidth={2.5} />
                  )}
                </button>
              </div>
            </div>
          </div>

          <p className="text-center text-[11px] text-zinc-500">
            Type <code className="font-mono text-zinc-400">/</code> to insert skills directly into your prompt. Shift + Return for new line.
          </p>
        </div>
      </footer>

      {/* Connect Modal */}
      <ConnectModal
        isOpen={showConnectModal}
        onClose={() => setShowConnectModal(false)}
        onConnectRoom={connectToSocketRoom}
        currentRoomId={session.roomId}
        isConnected={wsStatus === "connected"}
      />
    </div>
  );
}
