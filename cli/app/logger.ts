import path from "path";
import winston from "winston";

const { combine, timestamp, printf, colorize } = winston.format;

const buildFormat = (filename: string) =>
  combine(
    colorize({ all: true }),
    timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    printf(({ timestamp, level, message }) => {
      const upper = level.replace(/\x1B\[[0-9;]*m/g, "").toUpperCase();
      const coloredLevel = level.replace(level.replace(/\x1B\[[0-9;]*m/g, ""), upper);
      return `[${timestamp}] [${filename}] [${coloredLevel}] - ${message}`;
    })
  );

export class Logger {
  private readonly winston: winston.Logger;

  /**
   * @param filepath  Pass `import.meta.url` — only the basename is used.
   * @example
   *   const logger = new Logger(import.meta.url);
   */
  constructor(filepath: string) {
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
