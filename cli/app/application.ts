import { randomUUID } from "crypto";
import { Logger } from "./logger.js";
import { discoverAgents } from "../agents/registry.js";
import { BobRunner } from "../socket/bob.js";
import { AgyRunner } from "../socket/agy.js";
import { RelayClient } from "../socket/client.js";
import { loadBobCredentials } from "../agents/credentials.js";
import type { AgentRunner } from "../agents/runner.js";
import type {
  AgentName,
  AgentConfigMessage,
  AgentMessage,
  AgentErrorMessage,
  InboundMessage,
  PromptMessage,
  SetModeMessage,
  NewSessionMessage,
} from "../agents/types.js";

const logger = new Logger(import.meta.url);

export interface AppOptions {
  relayUrl: string;   // e.g. "ws://localhost:3000/socket"
  roomToken: string;  // JWT from POST /room
  cwd: string;        // working directory passed via --dir
}

export class Application {
  private readonly runners = new Map<AgentName, AgentRunner>();
  private relay: RelayClient | null = null;

  constructor(private readonly options: AppOptions) {}

  // ─── Boot ─────────────────────────────────────────────────────────────────

  async boot(): Promise<void> {
    logger.info(`Booting — cwd: ${this.options.cwd}`);

    // 1. Discover agents
    const discovered = discoverAgents();
    if (discovered.length === 0) {
      logger.error("No agents available — exiting");
      process.exit(1);
    }

    // Load credentials once at boot
    const bobCreds = loadBobCredentials(this.options.cwd);

    for (const { name, bin, capabilities } of discovered) {
      const runner: AgentRunner =
        name === "bob"
          ? new BobRunner(bin, this.options.cwd, capabilities, bobCreds)
          : new AgyRunner(bin, this.options.cwd, capabilities);
      this.runners.set(name, runner);
      logger.info(`Registered runner: ${name}`);
    }

    // 2. Connect to relay — send agent_config once connected
    await new Promise<void>((resolve) => {
      this.relay = new RelayClient(
        this.options.relayUrl,
        this.options.roomToken,
        (msg) => this.handleInbound(msg),
        () => {
          this.sendAgentConfig();
          resolve();
        }
      );
      this.relay.connect();
    });

    logger.info("Application ready — waiting for prompts");
  }

  // ─── agent_config ─────────────────────────────────────────────────────────

  private sendAgentConfig(): void {
    const agents: AgentConfigMessage["agents"] = {};
    for (const [name, runner] of this.runners) {
      agents[name] = runner.capabilities;
    }
    this.relay?.send({ type: "agent_config", agents });
    logger.info(`Sent agent_config for: ${Object.keys(agents).join(", ")}`);
  }

  // ─── Inbound message dispatch ─────────────────────────────────────────────

  private handleInbound(msg: InboundMessage): void {
    switch (msg.type) {
      case "prompt":
        void this.handlePrompt(msg);
        break;
      case "set_mode":
        this.handleSetMode(msg);
        break;
      case "new_session":
        this.handleNewSession(msg);
        break;
      case "ping":
        this.relay?.send({ type: "pong" });
        break;
    }
  }

  // ─── Prompt handling ──────────────────────────────────────────────────────

  private async handlePrompt(msg: PromptMessage): Promise<void> {
    const runner = this.runners.get(msg.agent);
    if (!runner) {
      logger.warn(`Prompt for unknown agent "${msg.agent}" — ignored`);
      return;
    }

    logger.info(`[${msg.agent}] prompt received (session: ${msg.session_id})`);

    const opts = {
      prompt: msg.content,
      session_id: msg.session_id,
      skill: msg.skill,
      mode: msg.mode ?? runner.capabilities.active_mode,
    };

    try {
      for await (const chunk of runner.run(opts)) {
        const out: AgentMessage = {
          type: "agent_message",
          agent: msg.agent,
          session_id: msg.session_id,
          content: chunk,
          done: false,
        };
        this.relay?.send(out);
      }
      // final done=true sentinel
      this.relay?.send({
        type: "agent_message",
        agent: msg.agent,
        session_id: msg.session_id,
        content: "",
        done: true,
      });
    } catch (err) {
      const error = err instanceof Error ? err.message : String(err);
      logger.error(`[${msg.agent}] run error: ${error}`);
      const out: AgentErrorMessage = {
        type: "agent_error",
        agent: msg.agent,
        session_id: msg.session_id,
        error,
      };
      this.relay?.send(out);
    }
  }

  // ─── Mode change ──────────────────────────────────────────────────────────

  private handleSetMode(msg: SetModeMessage): void {
    const runner = this.runners.get(msg.agent);
    if (!runner) return;
    runner.capabilities.active_mode = msg.mode;
    logger.info(`[${msg.agent}] mode set to "${msg.mode}"`);
  }

  // ─── New session ──────────────────────────────────────────────────────────

  private handleNewSession(msg: NewSessionMessage): void {
    const runner = this.runners.get(msg.agent);
    if (!runner) return;
    const id = runner.newSession();
    logger.info(`[${msg.agent}] new session created: ${id} (requested: ${msg.session_id})`);
  }

  // ─── Teardown ─────────────────────────────────────────────────────────────

  shutdown(): void {
    logger.info("Shutting down");
    for (const runner of this.runners.values()) runner.dispose();
    this.relay?.destroy();
  }
}

// keep linter happy — randomUUID used via runner.newSession internally
void randomUUID;
