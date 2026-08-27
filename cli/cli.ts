import { Application } from "./app/application.js";
import { Logger } from "./app/logger.js";

const logger = new Logger(import.meta.url);

// ─── CLI argument parsing ─────────────────────────────────────────────────────

function parseArgs(argv: string[]): { dir: string; relay: string; token: string } {
  const args = argv.slice(2);
  let dir = process.cwd();
  let relay = process.env["RELAY_URL"] ?? "ws://localhost:3000/socket";
  let token = process.env["RELAY_TOKEN"] ?? "";

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--dir" && args[i + 1]) {
      dir = args[++i]!;
    } else if (arg === "--relay" && args[i + 1]) {
      relay = args[++i]!;
    } else if (arg === "--token" && args[i + 1]) {
      token = args[++i]!;
    } else if (arg === "--help") {
      console.log(`
remote-ai CLI

Usage:
  remote-ai --dir <path> --token <jwt> [--relay <ws-url>]

Options:
  --dir    <path>    Working directory for agents (default: cwd)
  --relay  <url>     Relay WebSocket URL (default: ws://localhost:3000/socket)
  --token  <jwt>     Room token from POST /room on the relay server
                     Can also be set via RELAY_TOKEN env var
  --help             Show this help message
      `.trim());
      process.exit(0);
    }
  }

  if (!token) {
    logger.error("--token is required (or set RELAY_TOKEN env var)");
    process.exit(1);
  }

  return { dir, relay, token };
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

const { dir, relay, token } = parseArgs(process.argv);

logger.info(`Starting remote-ai CLI (dir: ${dir}, relay: ${relay})`);

const app = new Application({ relayUrl: relay, roomToken: token, cwd: dir });

process.on("SIGINT", () => {
  logger.info("SIGINT received — shutting down");
  app.shutdown();
  process.exit(0);
});

process.on("SIGTERM", () => {
  logger.info("SIGTERM received — shutting down");
  app.shutdown();
  process.exit(0);
});

await app.boot();
