import express from "express";
import { createServer } from "http";
import { config } from "dotenv";
import { Logger } from "./services/logger.js";
import { tryRedisStore } from "./services/redis.js";
import { getRoomStore } from "./services/rooms.js";
import { roomRouter } from "./routes/room.js";
import { attachWebSocketServer } from "./services/socket.js";
import { authenticateUpgrade } from "./middlewares/auth.js";
import { socketRouter } from "./routes/socket.js";

config();

const logger = new Logger(import.meta.url);

// ─── Config ───────────────────────────────────────────────────────────────────

const PORT = parseInt(process.env.PORT ?? "3000", 10);
const JWT_SECRET = process.env.JSON_SECRET;
if (!JWT_SECRET) {
  logger.error("JSON_SECRET is not set — aborting");
  process.exit(1);
}

// ─── Storage ──────────────────────────────────────────────────────────────────

const redisStore = await tryRedisStore();
getRoomStore(redisStore ?? undefined); // initialise singleton

// ─── HTTP app ─────────────────────────────────────────────────────────────────

const app = express();
app.use(express.json());

app.get("/health", (_req, res) => {
  res.json({ status: "ok", version: "1.0.0" });
});

app.use(roomRouter(JWT_SECRET));
app.use(socketRouter);

// ─── HTTP server + WebSocket upgrade ─────────────────────────────────────────

const httpServer = createServer(app);

attachWebSocketServer(
  httpServer,
  getRoomStore(),
  (req) => authenticateUpgrade(req, JWT_SECRET)
);

httpServer.listen(PORT, () => {
  logger.info(`Relay server listening on port ${PORT}`);
});
