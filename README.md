# Helix

Longevity research tracker + MCP server. Surfaces biomedical research (PubMed, ClinicalTrials.gov, bioRxiv, and more) and exposes it to AI assistants via the Model Context Protocol.

See [`SDD.md`](./SDD.md) for the full design document.

## Status

Phase 0 — MCP server scaffold with live `search_pubmed` and `get_trial_status` tools.

## Layout

```
helix/
├── apps/
│   └── mcp-server/          # @modelcontextprotocol/sdk server
├── packages/
│   ├── data-sources/        # PubMed, ClinicalTrials.gov adapters
│   └── types/               # Shared TS types
├── SDD.md                   # Software Design Document
└── README.md
```

## Prerequisites

- Node 20+ (22 recommended — see `.nvmrc`)
- pnpm 9+ (`npm install -g pnpm`)

## Setup

```bash
pnpm install
pnpm build
```

## Run the MCP server

Dev mode (tsx watch):

```bash
pnpm dev
```

Production mode (after `pnpm build`):

```bash
pnpm start
```

The server speaks MCP over stdio. You won't see interactive output — it's designed to be spawned by an MCP client like Claude Desktop.

## Connect to Claude Desktop

Edit your `claude_desktop_config.json`:

- macOS: `~/Library/Application Support/Claude/claude_desktop_config.json`
- Windows (standard installer): `%APPDATA%\Claude\claude_desktop_config.json`
- Windows (Microsoft Store install): `%LOCALAPPDATA%\Packages\Claude_<id>\LocalCache\Roaming\Claude\claude_desktop_config.json`

Add (merge with any existing keys):

```json
{
  "mcpServers": {
    "helix": {
      "command": "C:\\Program Files\\nodejs\\node.exe",
      "args": ["C:\\Users\\Robert\\source\\repos\\Unity\\Robs_Health\\apps\\mcp-server\\dist\\index.js"]
    }
  }
}
```

Use the absolute path to `node.exe` — Store-app Claude Desktop has a sandboxed PATH that may not resolve a bare `node`.

Restart Claude Desktop. You should see the `helix` server listed and three tools available: `ping`, `search_pubmed`, `get_trial_status`.

## Available tools (Phase 0)

| Tool | Purpose |
|---|---|
| `ping` | Health check — returns server name, version, timestamp |
| `search_pubmed` | Search PubMed for peer-reviewed papers |
| `get_trial_status` | Look up a clinical trial by NCT ID |

Phase 1 adds `find_similar_papers`, `list_new_in_topics`, `get_author_profile`, `search_grants`, `get_citation_context` — see SDD §8.

## Optional API keys

PubMed works without a key (3 req/s). Set `NCBI_API_KEY` for 10 req/s:

```bash
export NCBI_API_KEY=your_key_here
```
