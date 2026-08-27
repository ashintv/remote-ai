import { spawn } from "child_process";
import { Logger } from "../app/logger.js";

const logger = new Logger(import.meta.url);

/**
 * Spawns an agent binary with the given args and cwd,
 * and yields stdout line by line as an async generator.
 *
 * stderr is logged as warnings — not forwarded to the relay.
 * The generator completes when the process exits.
 */
export async function* spawnAndStream(
  bin: string,
  args: string[],
  cwd: string,
  env?: NodeJS.ProcessEnv
): AsyncGenerator<string> {
  logger.info(`Spawning: ${bin} ${args.join(" ")} (cwd: ${cwd})`);

  const proc = spawn(bin, args, {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
    env: env ?? process.env,
  });

  let buffer = "";
  let done = false;
  let error: Error | null = null;

  const chunks: string[] = [];
  let resolve: (() => void) | null = null;

  proc.stdout.on("data", (data: Buffer) => {
    buffer += data.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (line.trim()) chunks.push(line);
    }
    resolve?.();
    resolve = null;
  });

  proc.stderr.on("data", (data: Buffer) => {
    logger.warn(`[${bin}] stderr: ${data.toString().trim()}`);
  });

  proc.on("close", (code) => {
    if (buffer.trim()) chunks.push(buffer);
    buffer = "";
    if (code !== 0 && code !== null) {
      error = new Error(`${bin} exited with code ${code}`);
    }
    done = true;
    resolve?.();
    resolve = null;
  });

  proc.on("error", (err) => {
    error = err;
    done = true;
    resolve?.();
    resolve = null;
  });

  // Yield chunks as they arrive, waiting when the queue is empty
  while (!done || chunks.length > 0) {
    if (chunks.length === 0) {
      await new Promise<void>((r) => { resolve = r; });
    }
    while (chunks.length > 0) {
      yield chunks.shift()!;
    }
  }

  if (error) {
    logger.error(`[${bin}] process error: ${(error as Error).message}`);
    throw error;
  }
}
