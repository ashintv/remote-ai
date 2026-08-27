import os from "os";
import path from "path";
import { Application } from "./app/application.js";
import { Logger } from "./app/logger.js";

const logger = new Logger(import.meta.url);

// ─── CLI argument parsing ─────────────────────────────────────────────────────

async function parseArgs(argv: string[]): Promise<{ dir: string; relay: string; token: string; roomId: string }> {
  const args = argv.slice(2);
  let dir = process.cwd();
  let relay = process.env["RELAY_URL"] ?? "ws://localhost:4000/socket";
  let token = process.env["RELAY_TOKEN"] ?? "";
  let apiKey = process.env["RELAY_API_KEY"] ?? "";
  let roomId = process.env["ROOM_ID"] ?? "mock_room_01";

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--dir" && args[i + 1]) {
      dir = args[++i]!;
    } else if (arg === "--relay" && args[i + 1]) {
      relay = args[++i]!;
    } else if (arg === "--token" && args[i + 1]) {
      token = args[++i]!;
    } else if (arg === "--api-key" && args[i + 1]) {
      apiKey = args[++i]!;
    } else if (arg === "--room" && args[i + 1]) {
      roomId = args[++i]!;
    } else if (arg === "--help") {
      console.log(`
remote-ai CLI

Usage:
  remote-ai [--dir <path>] [--api-key <key>] [--token <jwt>] [--room <id>] [--relay <ws-url>]

Options:
  --dir      <path>    Working directory for agents (default: cwd)
  --relay    <url>     Relay WebSocket URL (default: ws://localhost:4000/socket)
  --api-key  <key>     API Key created by the web application
  --token    <jwt>     Room token from POST /room on the relay server
  --room     <id>      Room identifier to join (default: mock_room_01)
  --help               Show this help message
      `.trim());
      process.exit(0);
    }
  }

  // If token is missing, attempt to register room with API key or fetch token
  if (!token) {
    try {
      const httpUrl = relay.replace(/^ws(s?):\/\//, "http$1://").replace(/\/socket.*$/, "");
      const deviceName = os.hostname() || "Local Machine";
      const osName = `${os.type()} ${os.arch()}`;
      const resolvedCwd = path.resolve(dir);

      logger.info(`Initializing room "${roomId}" at ${httpUrl}/room...`);
      const res = await fetch(`${httpUrl}/room`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          client_type: "cli",
          room_id: roomId,
          device: deviceName,
          os: osName,
          cwd: resolvedCwd,
          api_key: apiKey || undefined,
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as { tokens?: { cli?: string }; token?: string; room_id?: string; user_email?: string };
        if (data.tokens?.cli || data.token) {
          token = data.tokens?.cli || data.token!;
          logger.info(`Room "${roomId}" initialized (device: ${deviceName}, user: ${data.user_email || "anonymous"})`);
        }
      }
    } catch (err) {
      logger.warn(`Could not register room via HTTP: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // If still no token but apiKey is provided, connect directly using API key
  if (!token && apiKey) {
    token = apiKey;
  }

  if (!token) {
    logger.error("--api-key or --token is required (or specify --room or run relay server on port 4000)");
    process.exit(1);
  }

  return { dir, relay, token, roomId };
}

// ─── Boot ─────────────────────────────────────────────────────────────────────

const { dir, relay, token, roomId } = await parseArgs(process.argv);

logger.info(`Starting remote-ai CLI (dir: ${dir}, room: ${roomId}, relay: ${relay})`);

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
