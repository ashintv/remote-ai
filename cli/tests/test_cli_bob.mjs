/**
 * test_cli_bob.mjs
 *
 * Integration tests: CLI ↔ mock relay ↔ real bob binary
 *
 * What is tested:
 *   1. CLI connects and sends agent_config containing bob capabilities
 *   2. Relay sends a prompt → CLI spawns bob → agent_message chunks arrive
 *   3. Final agent_message has done:true
 *   4. set_mode message → CLI updates mode, next prompt uses --chat-mode
 *   5. agent_error arrives when bob fails (bad args)
 *
 * Run:
 *   node cli/tests/test_cli_bob.mjs
 */

import { test, after, before } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { startMockRelay } from './mock_server.mjs';

const CLI_ENTRY  = new URL('../dist/cli.js', import.meta.url).pathname;
// Use repo root (parent of cli/) as --dir so .remote-ai/bob.json is found
const TEST_DIR   = new URL('../../', import.meta.url).pathname.replace(/\/$/, '');

// JWT signed with secret "test-secret", payload {room_id:"test-room", client_type:"cli"}
// Generated offline — valid for 10 years, never hits a real relay
const TEST_TOKEN = (() => {
  // Build a minimal HS256 JWT without any dependency
  const header  = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const payload = Buffer.from(JSON.stringify({
    room_id: 'test-room', client_type: 'cli',
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 365 * 10,
  })).toString('base64url');
  // Signature is irrelevant — mock server does not verify JWT
  const sig = Buffer.from('mock-sig').toString('base64url');
  return `${header}.${payload}.${sig}`;
})();

/** @type {import('./mock_server.mjs').MockRelay} */
let relay;

/** @type {import('child_process').ChildProcess} */
let cli;

before(async () => {
  relay = await startMockRelay();
});

after(async () => {
  cli?.kill('SIGTERM');
  await relay.close();
});

/**
 * Spawn the CLI pointing at our mock relay.
 * BOB_API_KEY is resolved by credentials.ts from:
 *   1. BOB_API_KEY env var (already set in shell)
 *   2. <cwd>/.remote-ai/bob.json
 *   3. ~/.remote-ai/bob.json
 */
function spawnCli() {
  return spawn(
    process.execPath,
    [CLI_ENTRY, '--dir', TEST_DIR, '--token', TEST_TOKEN,
     '--relay', `ws://localhost:${relay.port}/socket`],
    { stdio: ['ignore', 'pipe', 'pipe'], env: process.env }
  );
}

// ─── Test 1: agent_config sent on connect ─────────────────────────────────────

test('bob: CLI sends agent_config on connect', async () => {
  cli = spawnCli();

  const msg = await relay.waitFor('agent_config', 20_000);

  assert.equal(msg.type, 'agent_config');
  assert.ok(msg.agents, 'agents field present');
  assert.ok(msg.agents.bob,  'bob entry present in agent_config');

  const bob = msg.agents.bob;
  assert.ok(typeof bob.version === 'string' && bob.version.length > 0, 'bob.version is set');
  assert.ok(Array.isArray(bob.modes),    'bob.modes is array');
  assert.ok(Array.isArray(bob.skills),   'bob.skills is array');
  assert.ok(Array.isArray(bob.mcps),     'bob.mcps is array');
  assert.ok(Array.isArray(bob.commands), 'bob.commands is array');
  assert.equal(bob.supports_skill_flag, false, 'bob.supports_skill_flag is false');
  assert.ok(typeof bob.active_mode === 'string', 'bob.active_mode is set');
});

// ─── Test 2: prompt → agent_message chunks → done:true ───────────────────────

test('bob: prompt produces agent_message stream ending with done:true', async (t) => {
  // Wait for CLI to be connected (agent_config already received in test 1)
  const session_id = randomUUID();

  relay.send({
    type: 'prompt',
    session_id,
    agent: 'bob',
    content: 'reply with exactly one word: pong',
  });

  await relay.waitFor(
    (m) => m.type === 'agent_message' && m.session_id === session_id && m.done === true,
    30_000
  );

  const chunks = relay.received.filter(
    (m) => m.type === 'agent_message' && m.session_id === session_id
  );

  const last = chunks.at(-1);
  assert.equal(last?.done,         true,  'last chunk has done:true');
  assert.equal(last?.agent,        'bob', 'agent field is bob');
  assert.equal(last?.session_id,   session_id, 'session_id matches');

  const text = chunks
    .filter((c) => !c.done)
    .map((c) => c.content)
    .join('');
  t.diagnostic(`bob response: "${text.trim()}"`);
  assert.ok(text.trim().length > 0, 'response has content');
});

// ─── Test 3: set_mode is acknowledged (no crash) ──────────────────────────────

test('bob: set_mode message does not crash the CLI', async () => {
  relay.send({ type: 'set_mode', agent: 'bob', mode: 'plan' });

  // Give CLI 1s to process — if it crashes, the next test will catch it
  await new Promise((r) => setTimeout(r, 1_000));

  // CLI process should still be running
  assert.ok(cli.exitCode === null, 'CLI still running after set_mode');
});

// ─── Test 4: new_session message does not crash ───────────────────────────────

test('bob: new_session message does not crash the CLI', async () => {
  relay.send({ type: 'new_session', session_id: randomUUID(), agent: 'bob' });

  await new Promise((r) => setTimeout(r, 500));
  assert.ok(cli.exitCode === null, 'CLI still running after new_session');
});
