import { execSync } from "child_process";
import { Logger } from "../app/logger.js";
import type { AgentCapabilities, AgentName, AgentSkill, AgentMode, AgentMcp, AgentCommand } from "./types.js";
import { DEFAULT_PERMISSIONS } from "./types.js";

const logger = new Logger(import.meta.url);

// ─── Probe helpers ────────────────────────────────────────────────────────────

function runSilent(cmd: string): string | null {
  try {
    return execSync(cmd, { encoding: "utf8", timeout: 5000, stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch {
    return null;
  }
}

function probeVersion(bin: string): string | null {
  return runSilent(`${bin} --version`);
}

// ─── Help text parsers ────────────────────────────────────────────────────────

/**
 * Parses modes from --help output.
 * Looks for lines like:  "  plan    Plan mode description"
 * under a "Modes:" / "Available modes:" section header.
 */
function parseModesFromHelp(help: string): AgentMode[] {
  const modes: AgentMode[] = [];
  const lines = help.split("\n");
  let inSection = false;

  for (const line of lines) {
    if (/modes?:/i.test(line)) { inSection = true; continue; }
    if (inSection) {
      if (line.trim() === "" && modes.length > 0) break; // blank line ends section
      const match = line.match(/^\s{2,}(\S+)\s{2,}(.+)/);
      if (match?.[1] && match[2]) {
        modes.push({ id: match[1].trim(), label: match[2].trim() });
      }
    }
  }
  return modes;
}

/**
 * Parses slash-commands from --help output.
 * Looks for lines containing /command patterns.
 */
function parseCommandsFromHelp(help: string): AgentCommand[] {
  const commands: AgentCommand[] = [];
  const seen = new Set<string>();

  for (const line of help.split("\n")) {
    const match = line.match(/\s+(\/\S+)\s{2,}(.+)/);
    if (match?.[1] && match[2] && !seen.has(match[1])) {
      seen.add(match[1]);
      commands.push({ flag: match[1].trim(), description: match[2].trim() });
    }
  }
  return commands;
}

/**
 * Parses MCP entries from --help or a dedicated mcp list command.
 * Looks for lines under "MCP" / "Tools:" section.
 */
function parseMcpsFromHelp(help: string): AgentMcp[] {
  const mcps: AgentMcp[] = [];
  const lines = help.split("\n");
  let inSection = false;

  for (const line of lines) {
    if (/mcp|tools?:/i.test(line)) { inSection = true; continue; }
    if (inSection) {
      if (line.trim() === "" && mcps.length > 0) break;
      const match = line.match(/^\s{2,}(\S+)\s{2,}(.+)/);
      if (match?.[1] && match[2]) {
        mcps.push({ name: match[1].trim(), description: match[2].trim() });
      }
    }
  }
  return mcps;
}

// ─── Agent-specific capability probes ────────────────────────────────────────

function probeBobCapabilities(version: string): AgentCapabilities {
  const help = runSilent("bob --help") ?? "";

  // bob has no --list-skills flag — skills come from bob extensions list
  // or are parsed from the skills directory; fall back to empty if unavailable
  const skillsRaw = runSilent("bob extensions list") ?? "";
  const skills: AgentSkill[] = skillsRaw
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("(node:")) // strip Node warnings
    .map((l) => {
      const [name, ...rest] = l.split(/\s{2,}/);
      return { name: (name ?? l).trim(), description: (rest.join("  ").trim() || name) ?? "" };
    });

  // v2: modes come from "bob run --help" → --mode flag description
  // Fall back to known built-in slugs if parsing fails
  const runHelp = runSilent("bob run --help") ?? "";
  const modeMatch = runHelp.match(/--mode[^\n]*\n([^-]{1,300})/s);
  const KNOWN_MODES = ["agent", "plan", "ask", "code", "advanced",
                       "documentation-writer", "carbon-react", "engine-mode"];
  const modes: AgentMode[] = KNOWN_MODES.map((id) => ({
    id,
    label: id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
  }));
  void modeMatch; // parsed for future use

  // MCPs from bob mcp list
  const mcpRaw = runSilent("bob mcp list") ?? "";
  const mcps: AgentMcp[] = mcpRaw
    .split("\n")
    .filter((l) => l.trim() && !l.startsWith("(node:") && !l.startsWith("bob mcp"))
    .map((l) => {
      const [name, ...rest] = l.split(/\s{2,}/);
      return { name: (name ?? l).trim(), description: (rest.join("  ").trim() || name) ?? "" };
    });

  const commands = parseCommandsFromHelp(help);

  logger.info(`bob: ${skills.length} skills, ${modes.length} modes, ${mcps.length} mcps`);

  return {
    version,
    skills,
    modes,
    mcps,
    commands,
    supports_skill_flag: false,  // bob has no --skill flag → prompt injection
    active_mode: modes[0]?.id ?? "agent",
    permissions: { ...DEFAULT_PERMISSIONS },
  };
}

function probeAgyCapabilities(version: string): AgentCapabilities {
  const help = runSilent("agy --help 2>&1") ?? "";

  // agy uses "agy plugin list" for skill/plugin enumeration
  const skillsRaw = runSilent("agy plugin list") ?? "";
  const skills: AgentSkill[] = skillsRaw
    .split("\n")
    .filter((l) => l.trim() && l !== "No imported plugins.")
    .map((l) => {
      const [name, ...rest] = l.split(/\s{2,}/);
      return { name: (name ?? l).trim(), description: (rest.join("  ").trim() || name) ?? "" };
    });

  // agy modes from --mode flag: accept-edits | plan
  const modeMatch = help.match(/--mode\s+[^\n]*\(([^)]+)\)/);
  const parsedModes: AgentMode[] = modeMatch?.[1]
    ? modeMatch[1]
        .split(",")
        .map((s) => s.trim().replace(/['"]/g, ""))
        .filter(Boolean)
        .map((id) => ({
          id,
          label: id.split("-").map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" "),
        }))
    : [
        { id: "accept-edits", label: "Accept Edits" },
        { id: "plan",         label: "Plan"         },
      ];

  const modes: AgentMode[] = [
    { id: "default", label: "Default" },
    ...parsedModes.filter((m) => m.id !== "default"),
  ];

  // agy MCPs from agy mcp list
  const mcpRaw = runSilent("agy mcp list") ?? "";
  const mcps: AgentMcp[] = mcpRaw
    .split("\n")
    .filter((l) => l.trim() && l !== "No MCP servers configured.")
    .map((l) => {
      const [name, ...rest] = l.split(/\s{2,}/);
      return { name: (name ?? l).trim(), description: (rest.join("  ").trim() || name) ?? "" };
    });

  const commands = parseCommandsFromHelp(help);

  logger.info(`agy: ${skills.length} skills, ${modes.length} modes, ${mcps.length} mcps`);

  return {
    version,
    skills,
    modes,
    mcps,
    commands,
    supports_skill_flag: false,  // agy has no --skill flag → prompt injection
    active_mode: "default",
    permissions: { ...DEFAULT_PERMISSIONS },
  };
}

// ─── Public registry builder ──────────────────────────────────────────────────

export interface DiscoveredAgent {
  name: AgentName;
  bin: string;
  capabilities: AgentCapabilities;
}

const AGENTS: { name: AgentName; bin: string; probe: (v: string) => AgentCapabilities }[] = [
  { name: "bob", bin: "bob", probe: probeBobCapabilities },
  { name: "agy", bin: "agy", probe: probeAgyCapabilities },
];

/**
 * Probes the system for installed agents.
 * Returns only the agents that are actually available (version command succeeds).
 */
export function discoverAgents(): DiscoveredAgent[] {
  const found: DiscoveredAgent[] = [];

  for (const { name, bin, probe } of AGENTS) {
    const version = probeVersion(bin);
    if (!version) {
      logger.warn(`${name} not found on PATH — skipping`);
      continue;
    }
    logger.info(`${name} found: ${version}`);
    const capabilities = probe(version);
    found.push({ name, bin, capabilities });
  }

  if (found.length === 0) {
    logger.error("No supported agents found. Install bob or agy.");
  }

  return found;
}
