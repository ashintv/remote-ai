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
} from "lucide-react";
import { MOCK_SESSIONS, formatUptime, type Session } from "../../lib/sessions";

interface Message {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  toolCall?: {
    command: string;
    output?: string;
  };
  timestamp: Date;
}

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
  // Simple markdown parser for code blocks and paragraphs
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

        // Render standard text with inline code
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

function getInitialMessages(session: Session): Message[] {
  return [
    {
      id: "msg-1",
      role: "assistant",
      content: `Hello! I'm **${session.agent}** running live on your **${session.device}** (${session.os || "Device"}). I have active terminal and workspace access. What would you like me to inspect or execute?`,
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
      content: "I ran the test suite across the repository. All 24 unit and integration tests passed cleanly.",
      toolCall: {
        command: "npm test -- --run",
        output: "✓ tests/auth.test.ts (4 passed)\n✓ tests/sessions.test.ts (8 passed)\n✓ tests/stream.test.ts (12 passed)\n\nTest Files  3 passed (3)\nTests  24 passed (24)\nDuration  1.24s",
      },
      timestamp: new Date(Date.now() - 1000 * 60 * 11),
    },
  ];
}

export default function ChatPage({ params }: { params: Promise<{ sessionId: string }> }) {
  const { sessionId } = use(params);
  const router = useRouter();
  const session = MOCK_SESSIONS.find((item) => item.id === sessionId);

  const [messages, setMessages] = useState<Message[]>(() =>
    session ? getInitialMessages(session) : []
  );
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [uptime, setUptime] = useState(() => (session ? formatUptime(session.startedAt) : "0s"));
  const [showMenu, setShowMenu] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (!session) return;
    const interval = setInterval(() => {
      setUptime(formatUptime(session.startedAt));
    }, 1000);
    return () => clearInterval(interval);
  }, [session]);

  const handleSend = () => {
    const text = input.trim();
    if (!text || isStreaming) return;

    const userMessage: Message = {
      id: `usr_${Date.now()}`,
      role: "user",
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
    setIsStreaming(true);

    // Simulate authentic coding agent response
    setTimeout(() => {
      let replyContent = `Executed command and inspected output on **${session?.device || "device"}**.`;
      let toolOutput = undefined;

      if (text.toLowerCase().includes("git") || text.toLowerCase().includes("status")) {
        replyContent = "Current git working tree is clean and synced with `main`.";
        toolOutput = {
          command: "git status -sb",
          output: "## main...origin/main [up to date]\nnothing to commit, working tree clean",
        };
      } else if (text.toLowerCase().includes("cpu") || text.toLowerCase().includes("memory") || text.toLowerCase().includes("top")) {
        replyContent = "System resources are healthy. CPU utilization is nominal at 4.2%.";
        toolOutput = {
          command: "top -l 1 | head -n 8",
          output: "Processes: 312 total, 2 running, 310 sleeping\nCPU usage: 4.20% user, 3.10% sys, 92.70% idle\nMemory: 16GB total, 9.4GB used, 6.6GB free",
        };
      } else {
        replyContent = `Processed instruction: "${text}".\n\n\`\`\`typescript\n// Agent task output\nexport async function handleStream() {\n  const session = await connectSession("${sessionId}");\n  return session.status;\n}\n\`\`\`\nEverything is operating smoothly.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ast_${Date.now()}`,
          role: "assistant",
          content: replyContent,
          toolCall: toolOutput,
          timestamp: new Date(),
        },
      ]);
      setIsStreaming(false);
    }, 900);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
  };

  if (!session) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[#0d0d0e] px-4 text-zinc-300">
        <p className="text-sm text-zinc-400">Session not found.</p>
        <button
          onClick={() => router.push("/dashboard")}
          className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-4 py-2 text-sm text-zinc-200 hover:bg-white/[0.08] transition-colors"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col bg-[#0d0d0e] text-zinc-100 antialiased overflow-hidden">
      {/* Minimal Top Header - Claude/ChatGPT Style */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/[0.06] bg-[#111113]/80 backdrop-blur-md px-4 z-20">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push("/dashboard")}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white transition-colors"
            aria-label="Back to dashboard"
          >
            <ArrowLeft size={17} />
          </button>

          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm text-white">{session.agent}</span>
            <span className="text-zinc-600">·</span>
            <span className="text-xs text-zinc-400">{session.device}</span>
          </div>

          <div className="hidden sm:flex items-center gap-1.5 ml-2 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[11px] font-mono">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>{uptime}</span>
          </div>
        </div>

        {/* Header Right Actions */}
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
                  setMessages(getInitialMessages(session));
                  setShowMenu(false);
                }}
                className="flex w-full items-center gap-2 px-3 py-2 text-xs text-zinc-300 hover:bg-white/[0.06] rounded-lg transition-colors"
              >
                <RotateCcw size={13} />
                <span>Reset conversation</span>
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
      </header>

      {/* Chat Messages Thread */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.map((message) => {
            const isUser = message.role === "user";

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
                  {isUser ? (
                    <p className="whitespace-pre-wrap text-[14.5px] leading-relaxed">
                      {message.content}
                    </p>
                  ) : (
                    <>
                      {/* Coding agent tool execution box if present */}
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

      {/* Bottom Input Area - ChatGPT / Claude Theme */}
      <footer className="shrink-0 p-4 pt-1 bg-gradient-to-t from-[#0d0d0e] via-[#0d0d0e] to-transparent">
        <div className="max-w-3xl mx-auto">
          {/* Quick Prompt Suggestions */}
          {messages.length <= 3 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              {[
                "Check system status",
                "Run test suite",
                "Show git status",
                "Inspect open ports",
              ].map((prompt) => (
                <button
                  key={prompt}
                  onClick={() => {
                    setInput(prompt);
                    textareaRef.current?.focus();
                  }}
                  className="whitespace-nowrap px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] text-xs text-zinc-400 hover:text-zinc-200 transition-colors"
                >
                  {prompt}
                </button>
              ))}
            </div>
          )}

          {/* Input Box */}
          <div className="relative rounded-2xl border border-white/[0.12] bg-[#18181b] focus-within:border-white/25 transition-all shadow-lg p-2 sm:p-2.5">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={handleInput}
              onKeyDown={handleKeyDown}
              placeholder={`Message ${session.agent}...`}
              className="w-full resize-none bg-transparent px-2.5 py-1 text-sm leading-relaxed text-zinc-100 placeholder:text-zinc-500 outline-none max-h-[180px]"
            />

            <div className="flex items-center justify-between pt-1 px-1">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500">
                <Code2 size={13} />
                <span className="font-mono text-[11px]">{session.agent}</span>
              </div>

              <button
                onClick={handleSend}
                disabled={!input.trim() || isStreaming}
                className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-black disabled:bg-white/[0.08] disabled:text-zinc-600 hover:bg-zinc-200 transition-colors disabled:cursor-not-allowed"
                aria-label="Send message"
              >
                {isStreaming ? <Square size={13} className="fill-current" /> : <ArrowUp size={16} strokeWidth={2.5} />}
              </button>
            </div>
          </div>

          <p className="mt-2 text-center text-[11px] text-zinc-500">
            Agent can run shell commands, edit files, and inspect device state. Shift + Return for new line.
          </p>
        </div>
      </footer>
    </div>
  );
}
