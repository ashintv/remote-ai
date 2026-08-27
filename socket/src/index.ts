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

const PORT = parseInt(process.env.PORT ?? "4000", 10);
const JWT_SECRET = process.env.JSON_SECRET ?? process.env.JWT_SECRET ?? "remote-ai-secret-default-key";

// ─── Storage ──────────────────────────────────────────────────────────────────

const redisStore = await tryRedisStore();
getRoomStore(redisStore ?? undefined); // initialise singleton

// ─── HTTP app ─────────────────────────────────────────────────────────────────

const app = express();

// Enable CORS for web UI client
app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (_req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }
  next();
});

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
