# UI Integration Guide — `bob`

> **Verified against:** `bob --help` (v1.0.6)

This document describes exactly how the web UI should render and interact
with the **bob** agent. Read `UI_integration_agy.md` for agy-specific behaviour.

---

## 1. Capability discovery

On CLI boot, bob's capabilities are probed and sent to the relay as an
`agent_config` message. The UI receives this over WebSocket **or** can
poll it via HTTP:

```
GET /room/:room_id/agents
Authorization: Bearer <token>
```

Response shape for bob:

```json
{
  "agents": {
    "bob": {
      "version": "2.1.0",
      "skills": [
        { "name": "design-web",    "description": "Visual design guidance" },
        { "name": "office-insights","description": "Read/edit Office files" },
        { "name": "shadcn",        "description": "shadcn/ui component help" }
      ],
      "modes": [
        { "id": "agent",  "label": "Agent"  },
        { "id": "plan",   "label": "Plan"   },
        { "id": "ask",    "label": "Ask"    }
      ],
      "mcps": [
        { "name": "filesystem", "description": "File system access" }
      ],
      "commands": [
        { "flag": "/reset",  "description": "Clear conversation context" },
        { "flag": "/compact","description": "Compact conversation history" }
      ],
      "supports_skill_flag": false,
      "active_mode": "agent",
      "permissions": {
        "read_files": true,
        "write_files": true,
        "run_commands": false,
        "use_mcps": true,
        "allowed_skills": ["*"],
        "allowed_modes": ["*"]
      }
    }
  }
}
```

---

## 2. Skills — render as a pill picker, use `/` prefix display only

bob **natively supports `--skill <name>`** — the CLI passes it as a flag.

The UI must not pass the `/` in the wire message. It is display-only.

### How to render

- Fetch `agents.bob.skills[]` from `agent_config` or the HTTP endpoint.
- Display as a **searchable pill picker** (e.g. `>_ /design-web`).
- When selected, show as a pill in the input bar alongside the text input.
- Strip `/` before sending — the `skill` field in the wire message is just
  the name (e.g. `"design-web"`).

### Wire message (skill selected)

```json
{
  "type": "prompt",
  "session_id": "abc-123",
  "agent": "bob",
  "content": "analyse this layout",
  "skill": "design-web",
  "mode": "agent"
}
```

### What CLI does

bob has **no `--skill` flag** — skills are injected as a natural-language prefix,
identical to agy:

```
RunOptions { prompt: "analyse this layout", skill: "design-web", mode: "agent" }
→ spawn("bob", ["-o", "stream-json", "--resume", "abc-123",
                "Use the design-web skill.\nanalyse this layout"])
```

---

## 3. Modes — render as a dropdown (separate from prompt)

bob supports `--mode <id>`. Mode is **not** part of the prompt — it is a
persistent state that the UI tracks and sends as its own message when changed.

### How to render

- Fetch `agents.bob.modes[]` from `agent_config`.
- Render as a **dropdown** in the bottom bar (e.g. `Agent ↓`).
- Default selection = `agents.bob.active_mode` (initially `"agent"`).
- When the user changes the dropdown, send a `set_mode` message immediately
  — **do not wait for the next prompt**.

### Real bob mode values (from `--chat-mode` choices)

```
plan | code | advanced | ask | documentation-writer | carbon-react | engine-mode
```

### Wire message (mode changed)

```json
{ "type": "set_mode", "agent": "bob", "mode": "plan" }
```

The relay updates `room.agents.bob.active_mode` and notifies the CLI.
All subsequent prompts inherit the new mode unless overridden per-prompt.

### Per-prompt mode override

The `mode` field in a `prompt` message overrides the active mode for that
single prompt only. The dropdown state is not changed.

```json
{
  "type": "prompt",
  "agent": "bob",
  "content": "review this architecture",
  "mode": "ask"
}
```

---

## 4. MCPs — display in Permissions / info panel

`agents.bob.mcps[]` lists the MCP servers configured in bob.

- Render in the **Permissions dropdown** under a "Tools" section.
- Each MCP entry shows name + description.
- The `use_mcps` permission toggle enables/disables all MCP tool calls.
- Individual MCP filtering is not supported at this layer.

---

## 5. Commands — render in a command palette

`agents.bob.commands[]` lists slash commands bob understands internally
(e.g. `/reset`, `/compact`).

> These are **not** the same as skills. Commands control session state,
> not capabilities.

### How to render

- Expose a **command palette** (e.g. triggered by typing `/` in the input,
  or a dedicated button).
- Each entry shows `flag` + `description`.
- When selected, send as the `content` of a plain prompt — no `skill` field:

```json
{
  "type": "prompt",
  "session_id": "abc-123",
  "agent": "bob",
  "content": "/reset"
}
```

The CLI passes this string as-is to bob's stdin/args. bob handles it natively.

---

## 6. Permissions

Render the **Permissions** dropdown (🔒 icon, bottom bar):

| Field | UI control |
|---|---|
| `read_files` | Toggle: "Can read files" |
| `write_files` | Toggle: "Can write files" |
| `run_commands` | Toggle: "Can run shell commands" |
| `use_mcps` | Toggle: "Can use MCP tools" |
| `allowed_skills` | Multi-select from `skills[]`; `["*"]` = "All skills" |
| `allowed_modes` | Multi-select from `modes[]`; `["*"]` = "All modes" |

Permissions are relay-enforced. Violation returns:

```json
{ "type": "permission_denied", "reason": "Mode \"plan\" is not permitted for agent \"bob\"" }
```

Show this as an inline error in the chat thread under the blocked prompt.

---

## 7. New session (`+` button)

Send:

```json
{ "type": "new_session", "session_id": "<new-uuid>", "agent": "bob" }
```

Generate a UUID client-side and track the active session per agent.

---

## 8. Agent label in chat thread

Tag every response bubble with the agent name from `agent_message.agent`.
When multiple agents are running, this lets the user distinguish responses.

```
┌─────────────────────────────────────┐
│  bob   Here is the design review... │  ← agent label in bubble header
└─────────────────────────────────────┘
```

- Stream chunks as they arrive (`done: false`).
- Finalise the bubble when `done: true` arrives.
- `done: true` carries `content: ""` — do not append it to the rendered text.

---

## 9. Summary table

| Feature | bob support | UI rendering |
|---|---|---|
| Skills | ✅ (`--skill` flag) | Pill picker, strip `/` before send |
| Modes | ✅ (`--mode` flag) | Dropdown → `set_mode` message |
| MCPs | ✅ | Listed in Permissions panel |
| Commands | ✅ (`/reset` etc.) | Command palette, send as plain `content` |
| Permissions | ✅ (relay-enforced) | 🔒 dropdown with skill + mode multi-select |
| Multi-session | ✅ | `+` button → new session_id |
| Streaming | ✅ | Render chunks, stop on `done: true` |
