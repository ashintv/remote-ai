# UI Integration Guide — `agy`

This document describes exactly how the web UI should render and interact
with the **agy** agent. Read `UI_integration_bob.md` for bob-specific behaviour.

---

## 1. Capability discovery

On CLI boot, agy's capabilities are probed and sent to the relay as an
`agent_config` message. The UI receives this over WebSocket **or** can
poll it via HTTP:

```
GET /room/:room_id/agents
Authorization: Bearer <token>
```

Response shape for agy:

```json
{
  "agents": {
    "agy": {
      "version": "1.2.3",
      "skills": [
        { "name": "design-web", "description": "Visual design guidance" }
      ],
      "modes": [],
      "mcps": [],
      "commands": [],
      "supports_skill_flag": false,
      "active_mode": "default",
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

## 2. Skills — render as a selectable list, use `/` prefix display only

agy **does not support a `--skill` flag**. Skills are injected as a
natural-language prefix into the prompt by the CLI runner.

The UI **must not** pass the `/` character in the wire message — it is a
display-only convention for the skill picker.

### How to render

- Fetch `agents.agy.skills[]` from `agent_config` or the HTTP endpoint.
- Display them as a **searchable list / pill picker** (e.g. `>_ /design-web`).
- When the user selects a skill, show it as a pill in the input bar.
- The `/` is **visual only** — strip it before sending.

### Wire message (skill selected)

```json
{
  "type": "prompt",
  "session_id": "abc-123",
  "agent": "agy",
  "content": "summarise this file",
  "skill": "design-web"
}
```

> `skill` value has no `/` prefix.

### What CLI does

```
RunOptions { prompt: "summarise this file", skill: "design-web" }
→ spawn("agy", ["--non-interactive", "--session", "abc-123",
                "Use the design-web skill.\nsummarise this file"])
```

---

## 3. Modes — agy has no native mode support

`agents.agy.modes` will typically be empty `[]`.

- **Do not render a mode dropdown for agy** unless `modes.length > 0`.
- If modes are present (future agy versions), render as a dropdown —
  see `bob` section for the dropdown pattern.
- Mode is sent separately as `set_mode`, never embedded in a prompt.

---

## 4. MCPs — not applicable for agy

`agents.agy.mcps` is empty `[]`. Do not render an MCP section for agy.

---

## 5. Commands — none for agy

`agents.agy.commands` is empty `[]`. No command palette entry for agy.

---

## 6. Permissions

Render the **Permissions** dropdown (🔒 icon, bottom bar) using
`agents.agy.permissions`:

| Field | UI control |
|---|---|
| `read_files` | Toggle: "Can read files" |
| `write_files` | Toggle: "Can write files" |
| `run_commands` | Toggle: "Can run shell commands" |
| `use_mcps` | Toggle: "Can use MCP tools" |
| `allowed_skills` | Multi-select from `skills[]`; `["*"]` = "All skills" |
| `allowed_modes` | Not applicable (agy has no modes) |

Permissions are **display only** in the UI — they are enforced server-side
by the relay before forwarding any prompt. If a prompt is blocked the relay
returns:

```json
{ "type": "permission_denied", "reason": "Skill \"design-web\" is not permitted for agent \"agy\"" }
```

Show this as an inline error in the chat thread.

---

## 7. New session (`+` button)

Send:

```json
{ "type": "new_session", "session_id": "<new-uuid>", "agent": "agy" }
```

The UI should generate a new `session_id` (UUID) and track it locally.
All subsequent prompts for this session use the new `session_id`.

---

## 8. Agent label in chat thread

Every `agent_message` carries the agent name — use it to label the bubble:

```json
{ "type": "agent_message", "agent": "agy", "session_id": "...", "content": "...", "done": false }
```

- Render each chunk as it arrives (streaming).
- When `done: true`, mark the message as complete (stop the spinner).
- `done: true` messages have `content: ""` — do not append them.

---

## 9. Summary table

| Feature | agy support | UI rendering |
|---|---|---|
| Skills | ✅ (prompt injection) | Pill picker, strip `/` before send |
| Modes | ❌ (no native support) | Hide dropdown unless `modes.length > 0` |
| MCPs | ❌ | Hidden |
| Commands | ❌ | Hidden |
| Permissions | ✅ (relay-enforced) | 🔒 dropdown |
| Multi-session | ✅ | `+` button → new session_id |
| Streaming | ✅ | Render chunks, stop on `done: true` |
