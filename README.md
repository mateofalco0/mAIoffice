# Office

A web app where your Claude Code agents work as characters in a pixel-art office. You talk to
**chelo**, the orchestrator, create agents from a form, watch them work at their desks, and approve
or deny what they want to do, all from the browser.

```
 browser  ⇄  server  ⇄  connector  ⇄  claude (Claude Code)
 (web/)     (server/)   (connector/)   on your machine
```

- The **web app** draws the office, the chat and the roster.
- The **server** holds accounts and passes messages between your browser and your connector.
- The **connector** runs on the machine where Claude Code is installed. It starts Claude Code
  sessions, turns what they do into events for the page, and asks you before anything risky.
- The **protocol** is the set of messages the three share. It is defined once in Python and the
  web app generates its TypeScript types from it, so they cannot drift apart.

Claude Code always runs on **your** machine, signed in with **your** account. The server never sees
your Claude credentials or your code.

## Requirements

- [Claude Code](https://code.claude.com) installed and signed in, on the machine that runs the connector
- Python 3.12+ and [uv](https://docs.astral.sh/uv/)
- Node 20+

## Run it locally

Open three terminals.

**1. The server**

```bash
cd server
uv sync
uv run uvicorn office_server.main:create_app_from_environment --factory --port 8000
```

**2. The web app**

```bash
cd web
npm install
npm run generate:types        # builds the TypeScript types from the protocol
VITE_SERVER_URL=ws://127.0.0.1:8000 npm run dev
```

Open http://127.0.0.1:5173, choose **I need an account**, and sign up.

**3. The connector**

In the app, press **Connector token**. It shows a token once, with the command to run it:

```bash
cd connector
uv sync
OFFICE_CONNECTOR_TOKEN=<the token> uv run python -m office_connector --server ws://127.0.0.1:8000
```

The page says when the connector is online. From then on you can chat with chelo, create agents
with **New agent**, and click an agent in the roster to talk to it.

## What you can do

- **Create agents** with a name, description, model, tools, turn limit and instructions. An agent
  is a file in `~/.claude/agents`, the format Claude Code already reads.
- **Approve or deny** every action that needs permission. The agent waits with an exclamation mark
  over its head until you answer. No answer in two minutes counts as a no.
- **Delegate**: chelo hands work to your agents, and the one doing the work is the one that moves.
- **See what it costs**: each agent shows the spend Claude Code estimates for its session. It is an
  estimate, not the bill.
- **Pick up where you left off**: restarting the connector keeps each agent's conversation, and a
  dropped connection reconnects on its own.

## Connector options

| Option | Default | What it does |
|---|---|---|
| `--server` / `OFFICE_SERVER_URL` | required | The server address, such as `ws://127.0.0.1:8000` |
| `--token` / `OFFICE_CONNECTOR_TOKEN` | required | Your connector token (prefer the variable: arguments show up in `ps`) |
| `--workdir` | current folder | The folder Claude works in |
| `--agents-dir` | `~/.claude/agents` | Where agents are saved |
| `--budget-usd` | `1.0` | Spending cap for each agent session |
| `--permission-timeout` | `120` | Seconds you have to answer a permission request |
| `--orchestrator-mode` | `delegate` | `delegate` lets chelo hand work to your agents; `chat` only lets it talk |
| `--state-dir` | `~/.office-connector` | Where conversations are remembered |
| `--claude-path` | `claude` | The Claude Code executable |

## Server settings

All of them are environment variables.

| Variable | Default | What it does |
|---|---|---|
| `OFFICE_DATABASE_PATH` | `~/.office-server/office.db` | The SQLite file with accounts |
| `OFFICE_ALLOWED_ORIGINS` | the local dev addresses | Pages allowed to use the visitor's cookie, comma separated |
| `OFFICE_SECURE_COOKIES` | off | Set to `true` behind HTTPS so the cookie never travels in the clear |
| `OFFICE_SESSION_DAYS` | `14` | How long a sign-in lasts |

## Things to know

- **The connector token is a key to your machine.** With `delegate`, whoever has it can ask chelo
  to read your files, because reads do not ask for approval. Keep it secret. Tokens cannot be
  revoked from the app yet.
- **Your Claude Code settings apply to the agents.** Your global `CLAUDE.md` and hooks are loaded in
  every session the connector starts, so an agent may follow your rules, such as asking before it
  edits a file.
- **Passwords and tokens are never stored as typed.** Passwords use scrypt, and tokens are kept as
  a SHA-256 fingerprint.
- **One account, one connector.** A newer connector replaces the older one.

## Project layout

```
protocol/    the messages everyone shares (pydantic), and the JSON Schema the web app reads
server/      accounts, sign-in, and the relay between browser and connector (FastAPI, SQLite)
connector/   runs Claude Code sessions on your machine (asyncio, websockets, MCP)
web/         the office, chat and roster (React, TypeScript, canvas)
```

Each Python package keeps three layers apart: presentation (routes, command line), domain (the
rules) and data access (SQLite, processes, WebSockets). The domain only knows small interfaces, so
the way Claude is run can be replaced without touching it.

## Development

Every package has its tests, linter and type checker, and requires 100% coverage.

```bash
cd protocol  && uv run pytest && uv run ruff check . && uv run mypy
cd server    && uv run pytest && uv run ruff check . && uv run mypy
cd connector && uv run pytest && uv run ruff check . && uv run mypy
cd web       && npm test && npm run lint && npm run typecheck
```

`npm test` regenerates the TypeScript types from the protocol first. When you change a message in
`protocol/`, the web app stops compiling until it is updated.

## Not done yet

- Publishing the server and the web app (HTTPS, hosting) and an easy way to install the connector
- Saving your agents in your account, so they follow you to another machine
- Listing and revoking connector tokens, and changing your password
- An email assistant office
- Running Claude Code through the connector on behalf of other people needs a look at Anthropic's
  terms first: their documentation says products should not offer Claude.ai sign-in or pool
  subscription limits for their users. Today every person runs their own connector with their own
  Claude Code account.
