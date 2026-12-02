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

- [Claude Code](https://code.claude.com) installed and signed in, on the machine you run Office on
- Python 3.12+ and [uv](https://docs.astral.sh/uv/)
- Node 20+ (only to build the web app once)

## Quick start: one command

```bash
./scripts/build-app.sh      # once: builds the web app into the program
cd app
uv sync
uv run maioffice            # starts everything and opens your browser
```

That starts the server, the page and the connector in a single process, all on your computer, and
prints a link:

```
Office is running. Open this link:
http://127.0.0.1:8000/api/local-login?key=...
Press Ctrl+C to stop.
```

There is nothing to sign up for. The link carries a key that only this computer knows; opening it
signs you in and takes you to the office. The key is saved in `~/.office`, so the link stays the
same every time and you can bookmark it. Ctrl+C closes everything, Claude Code sessions included.

| Option | Default | What it does |
|---|---|---|
| `--port` | `8000` | The port to listen on |
| `--workdir` | current folder | The folder Claude works in |
| `--home` / `OFFICE_HOME` | `~/.office` | Where Office keeps its data |
| `--agents-dir` | `~/.claude/agents` | Where the agents you create are saved |
| `--budget-usd` | `1.0` | Spending cap for each agent session |
| `--orchestrator-mode` | `delegate` | `delegate` lets chelo hand work to your agents; `chat` only lets it talk |
| `--claude-path` | `claude` | The Claude Code executable |
| `--web-dir` | built into the program | A built copy of the web app |
| `--no-open` | off | Do not open the browser |

## Run it as separate pieces

This is how to work on Office, or how a hosted version would run: the server and the page in one
place, and the connector on each person's own computer. Open three terminals.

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

The page says when the connector is online.

## What you can do

- **Create agents** with a name, description, model, tools, turn limit and instructions. An agent
  is a file in `~/.claude/agents`, the format Claude Code already reads.
- **Work in four sectors.** The office has a room in each corner, built from the start, and chelo
  sits in the middle. Rename a room from **Sectors**, and pick the room of each agent when you
  create it. A room holds five agents, the five of the cheloassistant flow. Agents you wrote by hand
  work in the first room.
- **Drag an agent to another room** with the pointer, by the character or its desk. Only its room
  changes; its file is not rewritten. A room with no free desk refuses it.
- **See who is working.** Only an agent with something to do sits at its desk: it runs there when
  you or chelo ask it something, and stays until it is done. The others play ping pong, swim or walk
  around the office and into the sectors, and change places every twenty seconds, even when only one
  is free. Chelo stays put.
- **Teach an agent** to change what you wrote when you made it: description, instructions, model,
  tools, turn limit, sector and connected apps. The name stays, because it is how the agent is found.
- **Talk to one agent at a time.** Picking an agent shows only your conversation with it. What the
  office says (an agent was created, an error) shows in chelo's.
- **Hear when an agent finishes.** A short sound plays when an agent that was working goes idle.
  **Sound: on** in the top bar turns it all off, and each card has its own button to mute that
  agent. The choice is kept in your browser.
- **Keep the cost down.** Each agent's card shows how full its context is. Every session loads
  without your skills and commands, and without connected apps unless you pick them for that agent
  (Gmail, Google Drive, Docs, Sheets; the last two are made through Drive), which on a quick test cut
  a session's starting context from about 32k to about 8k tokens. Every task of an agent but chelo
  starts with an empty conversation, so a long job does not carry the last one along. **New
  conversation** does the same for chelo on demand. An agent's connected apps are added to its list of
  tools for you, because that list is closed: anything it does not name is out of the agent's reach.
  Gmail has to be authorized for Claude Code first (`/mcp` in Claude Code). **Gmail in Office reads
  mail and writes drafts, and nothing more**: the tools that send, reply, forward, delete, move to
  spam or change labels are left out of the agent's list and also denied in its session. Searching
  and opening mail happens without asking you; creating or changing a draft asks first.
- **Build a team.** An agent with the `Agent` tool in its file can hand work to the others, and
  Claude Code lets that go three levels deep. Write the loop in the lead's instructions: builder,
  reviewer, repeat until the reviewer passes it, with a limit on the rounds.
- **Dismiss an agent**: deletes its file for good, ends its session and takes it out of the office.
  The page asks twice first, and chelo cannot be dismissed.
- **Approve or deny** every action that needs permission. The agent waits with an exclamation mark
  over its head until you answer. No answer in two minutes counts as a no.
- **Delegate**: chelo hands work to your agents, and the one doing the work is the one that moves.
- **See what it costs**: each agent shows the spend Claude Code estimates for its session. It is an
  estimate, not the bill.
- **Pick up where you left off**: restarting the connector keeps each agent's conversation, and a
  dropped connection reconnects on its own.

## Connector options

These are for the connector when it runs on its own. `maioffice` passes sensible values for you.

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

- **The link `maioffice` prints is a key to your machine.** The server only listens on this
  computer, but anyone who can use it can ask chelo to read your files. Do not paste it anywhere.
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
app/         the maioffice command: server, page and connector in one process
scripts/     build-app.sh puts the built web app inside the maioffice package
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
cd app       && uv run pytest && uv run ruff check . && uv run mypy
cd web       && npm test && npm run lint && npm run typecheck
```

`npm test` regenerates the TypeScript types from the protocol first. When you change a message in
`protocol/`, the web app stops compiling until it is updated.

## Not done yet

- Publishing `maioffice` so it installs with one line (`uvx mai-office`): the name is free on PyPI
  but nothing has been published
- Publishing the server and the web app for other people (HTTPS, hosting)
- Saving your agents in your account, so they follow you to another machine
- Listing and revoking connector tokens, and changing your password
- An email assistant office
- Offering Office to other people as a hosted service needs a look at Anthropic's terms first:
  their documentation says products should not offer Claude.ai sign-in or pool subscription
  limits for their users. Run locally, every person uses their own Claude Code account.
