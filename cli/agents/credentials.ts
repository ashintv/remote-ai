import { readFileSync, existsSync } from "fs";
import { join, dirname } from "path";
import { homedir } from "os";
import { Logger } from "../app/logger.js";

const logger = new Logger(import.meta.url);

export interface BobCredentials {
  api_key: string;
}

/**
 * Find .remote-ai/bob.json by searching:
 *   1. BOB_API_KEY / BOBSHELL_API_KEY env vars
 *   2. configDir and parent directories
 *   3. ~/.remote-ai/bob.json
 */
export function loadBobCredentials(configDir: string): BobCredentials | null {
  // 1. env vars win (CI, manual export)
  const envKey = process.env["BOB_API_KEY"] || process.env["BOBSHELL_API_KEY"];
  if (envKey) {
    logger.info("bob: credentials from env var");
    return { api_key: envKey };
  }

  // 2. Search configDir and parent directories
  let currentDir = configDir;
  while (true) {
    const candidate = join(currentDir, ".remote-ai", "bob.json");
    if (existsSync(candidate)) {
      try {
        const parsed = JSON.parse(readFileSync(candidate, "utf8")) as BobCredentials;
        if (parsed.api_key) {
          logger.info(`bob: credentials loaded from ${candidate}`);
          return parsed;
        }
      } catch (err) {
        logger.warn(`bob: failed to read ${candidate}: ${err instanceof Error ? err.message : String(err)}`);
      }
    }
    const parent = dirname(currentDir);
    if (parent === currentDir) break;
    currentDir = parent;
  }

  // 3. User home directory
  const homePath = join(homedir(), ".remote-ai", "bob.json");
  if (existsSync(homePath)) {
    try {
      const parsed = JSON.parse(readFileSync(homePath, "utf8")) as BobCredentials;
      if (parsed.api_key) {
        logger.info(`bob: credentials loaded from ${homePath}`);
        return parsed;
      }
    } catch (err) {
      logger.warn(`bob: failed to read ${homePath}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  logger.warn("bob: no credentials file found and BOB_API_KEY not set");
  return null;
}

/**
 * Returns the env object to pass when spawning bob.
 * Injects BOB_API_KEY and BOBSHELL_API_KEY if credentials were found.
 */
export function bobEnv(creds: BobCredentials | null): NodeJS.ProcessEnv {
  if (!creds) return process.env;
  return {
    ...process.env,
    BOB_API_KEY: creds.api_key,
    BOBSHELL_API_KEY: creds.api_key,
  };
}

