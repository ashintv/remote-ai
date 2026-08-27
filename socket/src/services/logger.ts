import path from "path";
import winston from "winston";

const { combine, timestamp, printf, colorize } = winston.format;

/**
 * Custom log format:
 *   [2025-07-14 10:23:01] [auth.ts] [INFO] - Message
 */
const buildFormat = (filename: string) =>
  combine(
    colorize({ all: true }),
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    printf(({ timestamp, level, message }) => {
      const upper = level.replace(/\x1B\[[0-9;]*m/g, "").toUpperCase();
      const coloredLevel = level.replace(
        level.replace(/\x1B\[[0-9;]*m/g, ""),
        upper
      );
      return `[${timestamp}] [${filename}] [${coloredLevel}] - ${message}`;
    })
  );

export class Logger {
  private readonly winston: winston.Logger;

  /**
   * @param filepath  Pass `import.meta.url` (ESM) or `__filename` (CJS).
   *                  Only the base filename is used in the log line.
   *
   * @example
   *   // ESM (this project uses "type":"module")
   *   const logger = new Logger(import.meta.url);
   *   logger.info("Server started");
   */
  constructor(filepath: string) {
    // Works for both a file:// URL (import.meta.url) and a plain path (__filename)
    const filename = path.basename(
      filepath.startsWith("file://") ? new URL(filepath).pathname : filepath
    );

    this.winston = winston.createLogger({
      level: "info",
      format: buildFormat(filename),
      transports: [new winston.transports.Console()],
    });
  }

  info(message: string, ...meta: unknown[]): void {
    this.winston.info(message, ...meta);
  }

  warn(message: string, ...meta: unknown[]): void {
    this.winston.warn(message, ...meta);
  }

  error(message: string, ...meta: unknown[]): void {
    this.winston.error(message, ...meta);
  }
}
