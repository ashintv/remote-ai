import { randomUUID } from "crypto";
import { spawn } from "child_process";
import { buildPrompt } from "../agents/runner.js";
import { Logger } from "../app/logger.js";
import type { AgentRunner } from "../agents/runner.js";
import type { AgentCapabilities, RunOptions } from "../agents/types.js";

const logger = new Logger(import.meta.url);

// ─── agy stream-json line shapes ─────────────────────────────────────────────

interface AgyStepUpdate {
  event: "step_update";
  step_update: {
    conversation_id: string;
    step_type: string;
    state: string;
    text_delta?: string;
  };
}

interface AgyResult {
  event: "result";
  result: {
    conversation_id: string;
    status: string;
    response: string;
    duration_seconds: number;
  };
}

type AgyLine = AgyStepUpdate | AgyResult | { event: string };

// ─── Runner ───────────────────────────────────────────────────────────────────

export class AgyRunner implements AgentRunner {
  readonly name = "agy" as const;
  readonly capabilities: AgentCapabilities;

  private readonly bin: string;
  private readonly cwd: string;

  /**
   * Maps our session_id → agy's own conversation_id.
   * Only populated after agy responds with an init event containing conversation_id.
   * We pass --conversation only when we have agy's real id.
   */
  private readonly sessionMap = new Map<string, string>();

  constructor(bin: string, cwd: string, capabilities: AgentCapabilities) {
    this.bin = bin;
    this.cwd = cwd;
    this.capabilities = capabilities;
  }

  newSession(): string {
    return randomUUID();
  }

  /**
   * Maps RunOptions → agy CLI flags (verified against agy 1.1.22).
   *
   * agy real flags:
   *   --output-format stream-json   NDJSON events:
   *                                   {"event":"step_update","step_update":{"text_delta":"..."}}
   *                                   {"event":"result","result":{"status":"SUCCESS",...}}
   *   --print=<prompt>              single-turn non-interactive run
   *   --conversation <id>           resume a previous conversation by ID
   *   --mode accept-edits|plan      execution mode (optional)
   *
   * agy has NO --skill flag.
   * Skills are injected as a natural-language prefix via buildPrompt().
   */
  async *run(options: RunOptions): AsyncGenerator<string> {
    const args: string[] = ["--output-format", "stream-json"];

    const mode = options.mode ?? this.capabilities.active_mode;
    if (mode && mode !== "default") {
      args.push("--mode", mode);
    }

    // Only pass --conversation if we have agy's real conversation_id for this session
    const agyConvId = this.sessionMap.get(options.session_id);
    if (agyConvId) {
      args.push("--conversation", agyConvId);
    }

    const prompt = buildPrompt(options, this.capabilities.supports_skill_flag);
    args.push(`--print=${prompt}`);

    logger.info(`[agy] session=${options.session_id} mode=${mode} skill=${options.skill ?? "none"}`);

    const proc = spawn(this.bin, args, {
      cwd: this.cwd,
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
    });

    proc.stderr.on("data", (d: Buffer) => {
      logger.warn(`[agy] stderr: ${d.toString().trim()}`);
    });

    // Parse NDJSON — yield text_delta from step_update, return on result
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
      if (buffer.trim()) lines.push(buffer);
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

      // Drain batch — yield content first, handle result last
      // so lines arriving in the same chunk as result are not dropped
      const batch = lines.splice(0);
      let resultLine: AgyResult | null = null;

      for (const raw of batch) {
        let parsed: AgyLine;
        try {
          parsed = JSON.parse(raw) as AgyLine;
        } catch {
          logger.warn(`[agy] non-JSON stdout: ${raw}`);
          continue;
        }

        if (parsed.event === "init") {
          const init = parsed as { event: string; conversation_id: string };
          if (init.conversation_id) {
            this.sessionMap.set(options.session_id, init.conversation_id);
            logger.info(`[agy] session ${options.session_id} → agy conv ${init.conversation_id}`);
          }
        } else if (parsed.event === "step_update") {
          const su = (parsed as AgyStepUpdate).step_update;
          if (su.text_delta) {
            yield su.text_delta;
          }
        } else if (parsed.event === "result") {
          resultLine = parsed as AgyResult;
        }
      }

      if (resultLine) {
        logger.info(`[agy] task complete — status: ${resultLine.result.status}, duration: ${resultLine.result.duration_seconds}s`);
        return;
      }
    }

    if (error) {
      logger.error(`[agy] process error: ${(error as Error).message}`);
      throw error;
    }
  }

  dispose(): void {
    // agy is stateless between runs — nothing to clean up
  }
}
