# 🌐 Remote AI

> **Control your autonomous AI coding agents from anywhere — local machine, cloud VM, homelab, or container — without exposing open inbound ports.**

[![Version](https://img.shields.io/badge/version-v0.1.0--mvp-amber.svg?style=flat-square)](https://github.com/ashintv/remote-ai)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-blue.svg?style=flat-square&logo=typescript)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16.3-black.svg?style=flat-square&logo=next.js)](https://nextjs.org/)
[![WebSocket](https://img.shields.io/badge/Relay-WebSocket%20(Port%204000)-emerald.svg?style=flat-square)](https://github.com/ashintv/remote-ai)
[![License](https://img.shields.io/badge/license-MIT-zinc.svg?style=flat-square)](LICENSE)

---

## ⚡ The Problem & The Solution

| Traditional Remote Dev | Remote AI |
| :--- | :--- |
| ❌ Complex SSH tunneling, port-forwarding, or ngrok setup | ✅ **Outbound-only WebSocket relay** (zero inbound ports exposed) |
| ❌ Clunky terminal on mobile / tablets | ✅ **Modern, responsive Web UI & Mobile IDE** |
| ❌ Tied to a single agent runtime | ✅ **Multi-Agent Runner** (Bob 2.0, Agy 1.1, and custom agents) |
| ❌ Dangerous raw shell access | ✅ **Granular permission gates** (Read/Write/Exec/MCP controls) |
| ❌ Manual IP management | ✅ **Auto-discovery** mapped directly to your user identity & API key |

---

## 📸 Screenshots & Interface

<div align="center">
  <img src="assets/dashboard.png" alt="Remote AI Dashboard" width="100%" />
  <p><em>Real-time Workspaces Dashboard: Auto-discovering live CLI runners across multiple machines with active uptime tickers and working directory breadcrumbs.</em></p>
</div>

<br/>

<div align="center">
  <img src="assets/chat-interface.png" alt="Remote AI Chat Interface" width="100%" />
  <p><em>Remote Chat Interface: Multi-agent switcher (Bob / Agy), live streaming code output, tool invocation outputs, and inline skill autocomplete.</em></p>
</div>

<br/>

<div align="center">
  <img src="assets/connect-modal.png" alt="Relay Connection Modal" width="80%" />
  <p><em>One-Click Connect: Auto-generated masked API keys and ready-to-run CLI startup commands.</em></p>
</div>

<br/>

<div align="center">
  <img src="assets/permissions-checklist.png" alt="Permissions Checklist" width="80%" />
  <p><em>Granular Safety Gates: Enforce runtime permissions directly from the browser before agent actions execute on your remote machine.</em></p>
</div>

---

## 🏗️ Architecture

Remote AI uses a **decoupled, outbound-only relay architecture**. Your target machine initiates an outbound WebSocket connection to the relay server — meaning it works seamlessly behind NATs, corporate firewalls, and cloud VPCs without opening any firewall ports.

```
┌────────────────────────────────────────────────────────┐
│                   Web & Mobile Client                  │
│   (Next.js 16 · Modern Dark UI · Clerk Authentication) │
└───────────────────────────▲────────────────────────────┘
                            │  HTTPS / WSS (Port 4000)
                            ▼
┌────────────────────────────────────────────────────────┐
│                 Socket Relay Server                    │
│   (Express · WebSocket Server · In-Memory / Redis)     │
│   • JWT & API Key Verification                         │
│   • User-Email Room Mapping                            │
│   • Bi-directional Message & Token Routing             │
│   • Capability & Permission Enforcement                │
└───────────────────────────▲────────────────────────────┘
                            │  WSS (Outbound Only)
                            ▼
┌────────────────────────────────────────────────────────┐
│                   Remote CLI Runner                    │
│   (Local Mac / Windows / Linux / Cloud VM / Container)  │
│                                                        │
│   ├── Agent Registry (Auto-discovers Bob, Agy, etc.)   │
│   ├── Host Metadata (Hostname, OS, CWD Breadcrumbs)    │
│   └── Local Agent Execution Engines & MCP Servers      │
└────────────────────────────────────────────────────────┘
```

---

## ✨ Key Features

- **🚀 Control From Anywhere**: Access and prompt your local coding agents from your phone, tablet, or browser while away from your desk.
- **🔒 Zero Inbound Ports**: Target machines connect outward to the relay. No router port forwarding, no static IPs, and no insecure exposed ports.
- **🔑 Identity-Bound API Keys**: Sign into the web app, generate a single API key, and launch your CLI. Rooms are automatically tied to your user identity.
- **🤖 First-Class Multi-Agent Support**:
  - **Bob (`v2.0.1`)**: Autonomous agent engine featuring 8 runtime modes (`agent`, `plan`, `ask`, `code`, etc.) and Model Context Protocol (MCP) integrations.
  - **Agy (`v1.1.22`)**: Lightweight, high-velocity agent with dynamic prompt injection and skill mapping.
- **⚡ Inline Skill Shortcuts (`/<skill_name>`)**: Type `/` anywhere in your prompt to trigger interactive skill autocomplete.
- **🛡️ Runtime Security Checklist**: Toggle `read_files`, `write_files`, `run_commands`, and `use_mcps` permissions in real-time right next to the send button.
- **📂 Dynamic CWD Breadcrumbs**: Instantly see which directory and machine your agent is operating in with prominent active directory highlights.
- **📡 Real-Time Token Streaming**: Watch agent thought processes, tool executions, and file diffs stream back live.

---

## 🚀 Quickstart Guide

### Prerequisites
- **Node.js**: v20.x or higher
- **npm** or **pnpm**

---

### Step 1: Start the Relay Server
The relay server orchestrates message routing and room management on port `4000`.

```bash
cd socket
npm install
npm run dev
```
> *The relay server will listen on `http://localhost:4000` (HTTP) and `ws://localhost:4000/socket` (WebSocket).*

---

### Step 2: Start the Web Dashboard
Launch the web interface on port `3000`.

```bash
cd web
npm install
npm run dev
```
1. Open [`http://localhost:3000`](http://localhost:3000) in your browser.
2. Sign in and open the **Connect Modal**.
3. Choose a realtime provider:
   - **Built-in Relay** (default local setup)
   - **LiveKit**, **Ably**, **Pusher**, or **Custom** (bring your own relay-compatible endpoint + token)
4. For Built-in Relay, view or copy your auto-generated API Key.
5. For non-relay providers, set:
   - Room ID
   - Web token
   - Optional CLI token
   - Optional uploaded JSON config (`wsUrl`, `roomId`, `webToken`, `cliToken`)

---

### Step 3: Run the CLI on Your Target Machine
Run the CLI on the computer, server, or cloud VM where your code lives:

```bash
npm --prefix cli start -- --api-key "rai_live_YOUR_API_KEY"
```

*Or with optional parameters:*
```bash
npm --prefix cli start -- \
  --api-key "rai_live_YOUR_API_KEY" \
  --dir "/path/to/project" \
  --relay "ws://localhost:4000/socket"
```

*For non-relay providers, use an explicit token:*
```bash
npm --prefix cli start -- \
  --token "PROVIDER_TOKEN" \
  --room "room_demo" \
  --relay "wss://your-realtime-endpoint"
```

Once started:
- The CLI registers your device name (e.g., `MacBook Pro M3`), OS, and project directory.
- The web dashboard will automatically display your live machine with a pulsating 🟢 **Live CLI** badge.
- Click **Open Chat** to begin pairing with your remote agent!

---

## 🛠️ CLI Options & Flags

| Flag | Default | Description |
| :--- | :--- | :--- |
| `--api-key <key>` | `""` | API Key generated from the web app (`rai_live_...`) |
| `--token <jwt>` | `""` | Explicit room token from the relay server |
| `--dir <path>` | `process.cwd()` | Target working directory for agent execution |
| `--room <id>` | `mock_room_01` | Specific room identifier to create or join |
| `--relay <url>` | `ws://localhost:4000/socket` | Relay server WebSocket endpoint |
| `--help` | — | Display CLI usage guidelines |

---

## 📦 Project Structure

```
remote-ai/
├── web/                  # Next.js 16 Frontend Web Application
│   ├── app/
│   │   ├── chat/[sessionId]/  # Multi-Agent live chat interface
│   │   ├── dashboard/         # Real-time room and workspace discovery
│   │   ├── api/keys/          # API key generation (signed JWTs)
│   │   └── lib/               # WebSocket client & session utilities
│   └── components/            # UI Modals, Shell, and Permission guards
│
├── socket/               # Relay Server & WebSocket Hub (Port 4000)
│   ├── src/
│   │   ├── routes/            # HTTP Room & metadata endpoints
│   │   ├── middlewares/       # API Key & JWT token verification
│   │   └── services/          # WebSocket router, Room store, Redis backend
│
├── cli/                  # Agent Runner & Local Terminal Bridge
│   ├── agents/                # Bob and Agy runner adapters
│   ├── app/                   # Application bootstrapper & discovery
│   ├── socket/                # Relay client with auto-reconnect
│   └── cli.ts                 # CLI entry point
│
└── assets/               # Screenshots, diagrams, and media assets
```

---

## 🧪 Testing

Run the automated agent integration suite (validates agent capabilities, mode switching, prompt execution, and skill prefixing):

```bash
npm --prefix cli test
```

```
✔ agy: CLI sends agent_config on connect
✔ agy: prompt produces agent_message stream ending with done:true
✔ agy: skill is injected as natural-language prefix
✔ bob: CLI sends agent_config on connect
✔ bob: prompt produces agent_message stream ending with done:true
✔ bob: set_mode message does not crash the CLI
✔ bob: new_session message does not crash the CLI
```

---

## ⚠️ MVP Status & Known Limitations

> [!NOTE]
> **Remote AI is currently an active MVP (v0.1.0-mvp)**.
> While the core agent execution, WebSocket relay, and authentication pipelines are fully operational, expect rapid enhancements in upcoming releases.

- **Storage**: Defaults to in-memory room storage with optional Redis backend.
- **Relay Scaling**: Currently optimized for single-hub setups; distributed mesh relays are in progress.
- **Mobile PWA**: Mobile-responsive web layout available; native standalone PWA wrapper coming soon.

---

## 📄 License

This project is licensed under the [MIT License](LICENSE).
