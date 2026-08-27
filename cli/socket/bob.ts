import { randomUUID } from "crypto";
import { spawn } from "child_process";
import { buildPrompt } from "../agents/runner.js";
import { bobEnv } from "../agents/credentials.js";
import { Logger } from "../app/logger.js";
import type { AgentRunner } from "../agents/runner.js";
import type { AgentCapabilities, RunOptions } from "../agents/types.js";
import type { BobCredentials } from "../agents/credentials.js";

const logger = new Logger(import.meta.url);

// ─── bob stream-json line shapes ─────────────────────────────────────────────

interface BobMessageLine {
  type: "message";
  role: "user" | "assistant";
  content: string;
}

interface BobResultLine {
  type: "result";
  status: string;
  stats: { task_id: string; duration_ms: number };
}

type BobLine = BobMessageLine | BobResultLine | { type: string };

// ─── Runner ───────────────────────────────────────────────────────────────────

export class BobRunner implements AgentRunner {
  readonly name = "bob" as const;
  readonly capabilities: AgentCapabilities;

  private readonly bin: string;
  private readonly cwd: string;
  private readonly creds: BobCredentials | null;

  private readonly sessionMap = new Map<string, string>();

  constructor(bin: string, cwd: string, capabilities: AgentCapabilities, creds: BobCredentials | null = null) {
    this.bin = bin;
    this.cwd = cwd;
    this.capabilities = capabilities;
    this.creds = creds;
  }

  newSession(): string {
    return randomUUID();
  }

  /**
   * Maps RunOptions → bob CLI flags (verified against bob v2.0.1).
   *
   * bob v2 headless subcommand:
   *   bob run [options] <prompt>
   *
   *   --format stream-json   stream NDJSON — one JSON object per line:
   *                            {"type":"message","role":"assistant","content":"..."}
   *                            {"type":"result","status":"success","stats":{...}}
   *   --mode <slug>          built-in or custom mode slug (default: "agent")
   *   -w <path>              workspace directory
   *   -r <task-id>           resume a specific task (preserves session context)
   *
   * Yields: assistant content chunks.
   * Completes when the {"type":"result"} line arrives or the process exits.
   */
  async *run(options: RunOptions): AsyncGenerator<string> {
    const args: string[] = ["run", "-f", "stream-json", "-w", this.cwd];

    const mode = options.mode ?? this.capabilities.active_mode;
    if (mode && mode !== "agent") {
      args.push("--mode", mode);
    }

    // Only pass -r if we have bob's real task_id for this session
    const bobTaskId = this.sessionMap.get(options.session_id);
    if (bobTaskId) {
      args.push("-r", bobTaskId);
    }

    const prompt = buildPrompt(options, this.capabilities.supports_skill_flag);
    args.push(prompt);

    logger.info(`[bob] session=${options.session_id} mode=${mode ?? "agent"} skill=${options.skill ?? "none"}`);

    const env = bobEnv(this.creds);
    const proc = spawn(this.bin, args, {
      cwd: this.cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env,
    });

    proc.stderr.on("data", (d: Buffer) => {
      logger.warn(`[bob] stderr: ${d.toString().trim()}`);
    });

    // Parse NDJSON line by line — yield assistant content, stop on result
    let buffer = "";
    let done = false;
    let error: Error | null = null;
    const lines: string[] = [];
    let notify: (() => void) | null = null;

    proc.stdout.on("data", (chunk: Buffer) => {
      buffer += chunk.toString();
      const parts = buffer.split("\n");
      buffer = parts.pop() ?? "";
      for (const part of parts) {
        if (part.trim()) { lines.push(part); notify?.(); notify = null; }
      }
    });

    proc.on("close", () => {
      if (buffer.trim()) { lines.push(buffer); }
      done = true;
      notify?.(); notify = null;
    });

    proc.on("error", (err) => {
      error = err;
      done = true;
      notify?.(); notify = null;
    });

    while (!done || lines.length > 0) {
      if (lines.length === 0) {
        await new Promise<void>((r) => { notify = r; });
      }

      // Drain the current batch — yield content first, handle result last
      // so message lines arriving in the same chunk as result are not dropped
      const batch = lines.splice(0);
      let resultLine: BobResultLine | null = null;

      for (const raw of batch) {
        let parsed: BobLine;
        try {
          parsed = JSON.parse(raw) as BobLine;
        } catch {
          logger.warn(`[bob] non-JSON stdout: ${raw}`);
          continue;
        }

        if (parsed.type === "message") {
          const msg = parsed as BobMessageLine;
          if (msg.role === "assistant" && msg.content) {
            yield msg.content;
          }
        } else if (parsed.type === "result") {
          resultLine = parsed as BobResultLine;
          if (resultLine.stats?.task_id) {
            this.sessionMap.set(options.session_id, resultLine.stats.task_id);
            logger.info(`[bob] session ${options.session_id} → bob task ${resultLine.stats.task_id}`);
          }
        }
      }

      if (resultLine) {
        logger.info(`[bob] task complete — status: ${resultLine.status}, duration: ${resultLine.stats.duration_ms}ms`);
        proc.kill(); // process won't self-exit — kill it
        return;
      }
    }

    if (error) {
      logger.error(`[bob] process error: ${(error as Error).message}`);
      throw error;
    }
  }

  dispose(): void {
    // bob is stateless between runs — nothing to clean up
  }
}
