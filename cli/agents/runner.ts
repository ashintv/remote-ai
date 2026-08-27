import type { AgentCapabilities, AgentName, RunOptions } from "./types.js";

/**
 * Every agent adapter implements this interface.
 * The Application only ever talks to AgentRunner — never to agent binaries directly.
 */
export interface AgentRunner {
  readonly name: AgentName;
  readonly capabilities: AgentCapabilities;

  /**
   * Run a prompt against the agent.
   * Yields streamed output chunks — each chunk is a raw string from the agent's stdout.
   * The generator completes when the agent process exits.
   */
  run(options: RunOptions): AsyncGenerator<string>;

  /**
   * Create a new session and return its id.
   * Sessions allow multiple parallel conversations with the same agent.
   */
  newSession(): string;

  /**
   * Clean up any persistent resources (long-running processes, temp files).
   */
  dispose(): void;
}

// ─── Shared prompt builder ────────────────────────────────────────────────────

/**
 * Builds the final prompt string to send to the agent binary.
 *
 * - If the runner supports --skill flag: prompt is sent as-is; the skill is
 *   passed separately via a CLI flag in the runner adapter.
 * - If the runner does NOT support --skill flag: the skill name is prepended
 *   as natural language so the agent understands the context.
 */
export function buildPrompt(options: RunOptions, supportsSkillFlag: boolean): string {
  if (options.skill && !supportsSkillFlag) {
    return `Use the ${options.skill} skill.\n${options.prompt}`;
  }
  return options.prompt;
}
