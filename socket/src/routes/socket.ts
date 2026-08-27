import { Router } from "express";
import { Logger } from "../services/logger.js";

const logger = new Logger(import.meta.url);

/**
 * GET /socket
 *
 * This route only handles plain HTTP requests that reach /socket without
 * a WebSocket upgrade header. Real WS clients never hit this handler —
 * they are intercepted earlier by the "upgrade" event on the HTTP server
 * (see services/socket.ts → attachWebSocketServer).
 *
 * Returning 426 tells the client exactly what it must do.
 */
const router = Router();

router.get("/socket", (req, res) => {
  logger.warn(`Plain HTTP request on /socket from ${req.ip} — upgrade required`);
  res.set("Connection", "Upgrade");
  res.set("Upgrade", "websocket");
  res.status(426).json({
    error: "Upgrade Required",
    message: "This endpoint only accepts WebSocket connections. Connect with ws:// and supply a Bearer token.",
    headers_required: {
      Upgrade: "websocket",
      Connection: "Upgrade",
      Authorization: "Bearer <token>",
    },
  });
});

export { router as socketRouter };
