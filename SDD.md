# Helix — Software Design Document

**Version:** 0.1 (Initial Draft)
**Status:** Pre-implementation
**Date:** April 17, 2026
**Owner:** Robert

> **Naming note:** "Helix" is a working codename. Finalize after trademark/domain availability check. Alternative candidates: Aeon, Vitalis, Meridian, Longev, Halflife.

---

## 1. Overview

Helix is a desktop-first research tracker and AI integration tool for longevity science. It gives researchers, biotech professionals, and engaged laypeople a single pane of glass for tracking biomedical research, clinical trials, preprints, and funding activity relevant to aging biology — and exposes that structured data to AI assistants (Claude Desktop, Cursor, ChatGPT, Windsurf) via the Model Context Protocol (MCP).

Core value proposition: instead of manually searching PubMed, ClinicalTrials.gov, and a dozen preprint servers, users define tracked topics once and Helix continuously surfaces relevant new work. When they want deeper analysis, their AI assistant queries Helix's MCP tools directly — no copy-paste, no API juggling, no token cost to Helix.

This builds conceptually on the BioSignal prototype (Python PubMed tracker) but productizes it with a real UI, richer data sources, cross-platform distribution, and an MCP layer that turns the user's existing AI subscription into a superpower.

---

## 2. Problem Statement

Following longevity research as a non-institutional user is tedious:

- PubMed alerts are email-based, unstructured, not AI-consumable, and arrive in formats that are painful to skim
- Google Scholar is a black box with no usable API for tooling
- Institutional tools (Scopus, Dimensions, Web of Science) are enterprise-priced and wrong for individual users
- Twitter/X used to be the de facto "what's new" layer but API monetization degraded it
- No existing tool exposes biomedical research data to AI assistants via MCP

The result: enthusiasts and professionals alike miss relevant work, waste hours on manual triage, and can't leverage their AI subscriptions for domain-specific analysis.

---

## 3. Goals & Non-Goals

### V1 Goals

- Ship a cross-platform (Windows/macOS) Electron app that is useful standalone, without an AI subscription
- Expose 5–7 high-value MCP tools compatible with Claude Desktop, Cursor, and any MCP-compliant client
- Track user-defined topics across PubMed, ClinicalTrials.gov, bioRxiv, medRxiv with automatic daily refresh
- Ship at $0 marginal cost per user (no paid upstream APIs required)
- Local-first data storage — nothing leaves the user's machine except calls to public endpoints and license validation

### Non-Goals (V1)

- Mobile apps
- Team / collaboration features
- Full-text paper summarization generated *by* Helix (users' own AI handles this via MCP)
- Closed-access journal content (legally and technically infeasible)
- Deep patent search
- Social / Twitter integration (blocked by paid API)
- Built-in LLM inference or chat interface inside Helix itself

---

## 4. Target Users

**Primary**
- Hobbyist longevity researchers who follow the field closely and already pay for Claude Pro, Cursor, or ChatGPT Plus
- Biotech professionals tracking competitive landscape outside their institution's paid tools
- Grad students and postdocs in aging-adjacent fields

**Secondary**
- Longevity-curious clinicians
- Biotech analysts and investors doing due diligence
- Science journalists covering the space

**Not target (V1)**
- Institutional researchers with paid Scopus/Dimensions access (already served)
- General public with no scientific literacy (wrong UX level)

---

## 5. Core Features (V1)

### 5.1 Dashboard (launch screen)
- "What's new" feed aggregating results across tracked topics, sorted by recency and relevance score
- Pinned trial tracker showing status of user-flagged clinical trials
- Suggested queries the user can ask their AI assistant (click-to-copy)
- Quick-search bar for ad-hoc queries

### 5.2 Tracked Topics
- User defines topics in natural language ("epigenetic reprogramming", "senolytics Phase 2", "GLP-1 aging effects")
- System translates each topic into structured queries against each data source
- User can manually tune the translation per source if results are off
- Daily background refresh (configurable interval)

### 5.3 Paper & Trial Library
- Save items, tag, annotate
- Export to BibTeX, RIS, or Markdown
- Citation graph browsing via OpenAlex

### 5.4 MCP Server Integration
- One-click "Connect to Claude Desktop" flow generates the config snippet and copies to clipboard
- Parallel flows for Cursor, Windsurf, VS Code + Copilot
- MCP tools (see §8) callable by the user's AI client

### 5.5 Weekly Digest (Pro)
- Optional email digest summarizing the week's activity across tracked topics
- Generated locally from cached data and delivered via transactional email

---

## 6. Technical Architecture

### 6.1 High-level components

```
┌─────────────────────────────────────────────┐
│                 Electron App                │
│  ┌─────────────┐       ┌─────────────────┐  │
│  │  Renderer   │◄─────►│  Main Process   │  │
│  │  (React UI) │  IPC  │  (Node.js)      │  │
│  └─────────────┘       └────────┬────────┘  │
│                                 │           │
│         ┌───────────────────────┼──────┐    │
│         ▼                       ▼      ▼    │
│  ┌─────────────┐  ┌──────────────┐  ┌─────┐ │
│  │ MCP Server  │  │  Background  │  │ SQL │ │
│  │ (stdio+HTTP)│  │  Job Runner  │  │ite  │ │
│  └──────┬──────┘  └──────┬───────┘  └──▲──┘ │
│         │                │              │   │
└─────────┼────────────────┼──────────────┼───┘
          │                │              │
          ▼                ▼              │
    ┌──────────┐    ┌────────────┐        │
    │ AI       │    │ External   │────────┘
    │ Clients  │    │ APIs       │
    │ (Claude, │    │ (PubMed,   │
    │ Cursor)  │    │ CT.gov,    │
    └──────────┘    │ bioRxiv...)│
                    └────────────┘
```

### 6.2 Process model

- **Main process** (Electron main, Node.js): Owns lifecycle, window management, auto-updater, MCP server host, background job scheduler, SQLite connection
- **Renderer process** (Chromium): React-based UI, communicates with main via typed IPC
- **MCP server**: Runs inside the main process; supports both stdio transport (for Claude Desktop's child-process model) and localhost HTTP on configurable port (default `37777`) for HTTP-based clients
- **Background workers**: `node:worker_threads` for heavier scraping/parsing tasks without blocking the main loop

### 6.3 Data flow

1. User defines a tracked topic in the UI
2. Renderer sends typed IPC message to main
3. Main persists to SQLite and schedules an immediate first fetch
4. Background worker hits each data source's API, normalizes results, upserts into SQLite
5. Renderer is notified via IPC event; dashboard updates live
6. When the user's AI client calls an MCP tool, the MCP handler reads from SQLite for cached data or hits the source API directly for live queries

### 6.4 Refresh schedule

- Tracked topics: every 6 hours (user-configurable)
- Trial status for pinned trials: every 24 hours
- OpenAlex citation updates: weekly (lower time-sensitivity)
- Jittered start times to avoid thundering-herd against public APIs

---

## 7. Data Sources

All V1 sources are free and public. An optional free API key for PubMed is recommended for higher rate limits.

| Source | Purpose | Auth | Rate Limit | Notes |
|--------|---------|------|------------|-------|
| NCBI E-utilities (PubMed) | Peer-reviewed papers | None / free key | 3/s no key, 10/s with key | `esearch`, `esummary`, `efetch` |
| ClinicalTrials.gov API v2 | Trial status | None | Generous | RESTful JSON |
| bioRxiv API | Biology preprints | None | Reasonable | Recent work surfaces here first |
| medRxiv API | Clinical preprints | None | Reasonable | Same pattern as bioRxiv |
| OpenAlex | Citation graphs, institutions, authors | None (polite pool w/ email) | ~100k/day | Excellent for "cites this paper" |
| Europe PMC | Full-text search of OA papers | None | Reasonable | Complementary to PubMed |
| Semantic Scholar | Similar-paper discovery | Free key | 100/s with key | Best for "more like this" |
| NIH RePORTER | US grant funding | None | Reasonable | Who's funded to study what |
| openFDA | Drug approvals, adverse events | Optional free key | 1k/day no key, 120k/day w/ key | Trial-related context |
| Crossref | DOI metadata fallback | None | Polite pool w/ email | Universal metadata |

### Deferred to V2+
- USPTO / Google Patents
- NIH funding BigQuery exports
- Open conference proceedings (ARDD, Longevity Summit)

---

## 8. MCP Tool Specifications (V1)

Tools are defined using the MCP TypeScript SDK. Each tool accepts JSON input, returns JSON output, and includes a description optimized for AI tool selection.

### 8.1 `search_pubmed`
Queries PubMed for papers matching a natural-language description.

- **Input:** `{ query: string, max_results?: number, date_range?: string }`
- **Output:** List of `{ pmid, title, authors, journal, abstract, pub_date, doi }`

### 8.2 `get_trial_status`
Returns full status and amendment history for a clinical trial.

- **Input:** `{ nct_id: string }`
- **Output:** Trial object with phase, status, sponsor, outcomes, amendment history

### 8.3 `list_new_in_topics`
Returns what's new since a given date across the user's tracked topics.

- **Input:** `{ since?: ISO8601, topics?: string[] }`
- **Output:** List of new papers, trials, preprints with source attribution

### 8.4 `find_similar_papers`
Given a paper, returns related work via Semantic Scholar.

- **Input:** `{ doi?: string, pmid?: string, limit?: number }`
- **Output:** List of similar papers with similarity scores

### 8.5 `get_author_profile`
Recent work by a specific researcher (e.g., "David Sinclair", "Maria Blasco").

- **Input:** `{ name: string, affiliation?: string }`
- **Output:** Disambiguated author with recent publications and h-index

### 8.6 `search_grants`
Find NIH grants on a topic.

- **Input:** `{ query: string, fiscal_year?: number, status?: string }`
- **Output:** List of grants with PI, institution, funding amount, abstract

### 8.7 `get_citation_context`
For a given paper, return recent papers that cite it.

- **Input:** `{ doi?: string, pmid?: string, since?: ISO8601 }`
- **Output:** List of citing papers with citation context where available

---

## 9. Data Model (SQLite Schema Sketch)

```sql
CREATE TABLE papers (
  id INTEGER PRIMARY KEY,
  pmid TEXT UNIQUE,
  doi TEXT,
  title TEXT NOT NULL,
  abstract TEXT,
  authors_json TEXT,
  journal TEXT,
  pub_date TEXT,
  source TEXT,
  fetched_at TEXT NOT NULL,
  raw_json TEXT
);

CREATE TABLE trials (
  id INTEGER PRIMARY KEY,
  nct_id TEXT UNIQUE NOT NULL,
  title TEXT,
  phase TEXT,
  status TEXT,
  sponsor TEXT,
  conditions_json TEXT,
  last_update TEXT,
  raw_json TEXT,
  fetched_at TEXT NOT NULL
);

CREATE TABLE topics (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  query_json TEXT,
  refresh_interval_hours INTEGER DEFAULT 6,
  last_refreshed TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE topic_items (
  topic_id INTEGER REFERENCES topics(id),
  item_type TEXT CHECK(item_type IN ('paper','trial','preprint','grant')),
  item_id INTEGER,
  relevance REAL,
  surfaced_at TEXT,
  PRIMARY KEY (topic_id, item_type, item_id)
);

CREATE TABLE saved_items (
  id INTEGER PRIMARY KEY,
  item_type TEXT,
  item_id INTEGER,
  tags_json TEXT,
  notes TEXT,
  saved_at TEXT
);

CREATE TABLE mcp_request_log (
  id INTEGER PRIMARY KEY,
  tool TEXT,
  input_json TEXT,
  duration_ms INTEGER,
  called_at TEXT
);
```

Migrations managed via a lightweight custom runner (or `drizzle-kit` if Drizzle ORM is adopted — TBD during Phase 0).

---

## 10. UI / UX

### 10.1 Key screens
- **Dashboard** — Feed, pinned trials, suggested queries
- **Topics** — Manage tracked topics, edit query translation per source
- **Library** — Saved papers/trials with tags and notes
- **Trial Detail** — Amendment timeline, outcomes, related papers
- **Settings** — Optional API keys, refresh intervals, MCP connection setup, license

### 10.2 Design language
- Clean, dense information layout (Linear / Things / Obsidian reference, not consumer-cute)
- Dark mode first-class
- Minimal animation — this is a tool, not a toy
- Keyboard shortcuts for power users from day one

---

## 11. Licensing / Monetization

### Tier structure
- **Free** — 3 tracked topics, manual refresh, no MCP access, no digest
- **Pro — $9/mo or $79/yr** — Unlimited topics, auto-refresh, MCP access, weekly digest, priority rate-limit handling
- **Lifetime — $199 one-time** — Everything in Pro at today's feature set

### License validation
- Lemon Squeezy or Keygen.sh for license key issuance
- Local validation with 14-day offline grace period
- Soft nag screen beyond grace; never hard-block (customer-hostile lockouts destroy trust)

### Payments
- Lemon Squeezy (merchant of record, handles VAT/tax compliance) preferred over direct Stripe for solo-dev simplicity

---

## 12. Security & Privacy

- All user data stored locally in SQLite, encrypted at rest via SQLCipher
- No Helix-operated backend stores user queries or topics; server only handles license validation and optional digest email send
- Digest email address is the only PII collected
- Optional upstream API keys stored in OS keychain via `keytar`, never in plaintext files
- MCP HTTP server binds to `127.0.0.1` only; never exposed on public interfaces
- Code-signed binaries for Windows and macOS to avoid antivirus false positives and SmartScreen warnings
- Disclaimer in-app and in tool responses: *Helix surfaces research; it does not provide medical advice.*

---

## 13. Development Phases

### Phase 0: Foundation (Week 1)
- Electron + React + TypeScript scaffold via `electron-vite`
- SQLite setup with migrations
- Basic window, dark theme, skeleton routing, IPC pattern

### Phase 1: Data layer (Weeks 2–3)
- PubMed and ClinicalTrials.gov fetchers
- Normalization layer
- Tracked topic CRUD
- Background refresh scheduler

### Phase 2: UI (Weeks 4–5)
- Dashboard feed
- Topic management screens
- Library view
- Quick-search bar

### Phase 3: MCP integration (Week 6)
- MCP server using `@modelcontextprotocol/sdk`
- Implement V1 tools from §8
- Claude Desktop / Cursor / Windsurf connection flows

### Phase 4: Polish & launch prep (Weeks 7–8)
- Lemon Squeezy integration
- Auto-updater configuration
- Code signing on both platforms
- Marketing landing page
- Private beta with 10–15 users from longevity Twitter / LessWrong / r/longevity

### Phase 5: Public launch (Week 9)
- Product Hunt launch
- Show HN post
- Targeted outreach to Lifespan.io, Fight Aging!, Longevity Technology newsletters
- Monitor, fix, iterate

---

## 14. Tech Stack

| Area | Choice | Rationale |
|------|--------|-----------|
| Shell | Electron 30+ | Mature, cross-platform, leverages Project Echoes launcher muscle memory |
| UI framework | React 18 + TypeScript | Ecosystem, type safety, hiring signal |
| Bundler | Vite via `electron-vite` | Fast HMR, clean config |
| State | Zustand | Lightweight, appropriate at this scale |
| Styling | Tailwind + Radix primitives | Fast iteration, accessible defaults |
| Database | `better-sqlite3` + SQLCipher | Synchronous, fast, encrypted at rest |
| MCP SDK | `@modelcontextprotocol/sdk` (TypeScript) | Official, well-maintained, matches stack |
| HTTP client | `undici` | Modern, built into Node, fast |
| Licensing | Lemon Squeezy | Merchant of record handles tax globally |
| Auto-update | `electron-updater` | De facto standard |
| Packaging | `electron-builder` | Supports code signing on Win/Mac |
| Telemetry | Opt-in, self-hosted Plausible or none in V1 | Privacy-first |

### Why not .NET / MAUI / Avalonia
Strongest existing stack is .NET, and Avalonia + C# is technically feasible. However:
- MCP ecosystem is primarily TypeScript/Python; Node SDK is most mature
- Electron + TS lets the MCP server share types with the UI layer
- Longevity-audience users skew Mac-heavy; .NET desktop is weaker on macOS
- Time-to-ship matters more than language preference for an MVP

Revisit .NET if V1 validates and a rebuild is justified — until then, ship in the ecosystem the protocol lives in.

---

## 15. Open Questions & Risks

### Open questions
- Final naming / branding (placeholder: Helix)
- Web companion in V1, or desktop-only?
- Digest email delivery: self-host SMTP or use Resend free tier?
- Need a lightweight hosted backend for cross-device sync in V2?
- Drizzle ORM or raw better-sqlite3 queries?

### Risks

**Audience size** — Longevity nerds who also have an AI subscription may be smaller than hoped.
*Mitigation:* Core product is useful standalone; MCP is a premium add-on, not a requirement.

**NCBI rate limits under load** — At scale, individual clients may hit PubMed limits.
*Mitigation:* Optional hosted proxy for Pro users in V2; aggressive local caching in V1.

**MCP protocol evolution** — Spec is young and still changing (OAuth 2.1 added April 2026).
*Mitigation:* Track spec releases, keep SDK current, keep tool interfaces conservative.

**LLM hallucination on biomedical content** — Users could assume Claude + Helix = clinically correct and make bad decisions.
*Mitigation:* Clear disclaimers in-app, tool responses always include source citations, never use medical-advice language.

**Competition appearing** — Anthropic or a biotech company could ship something similar.
*Mitigation:* Move fast, build in public for distribution moat, own the longevity-specific niche before generalists arrive.

---

## 16. Success Metrics

### 6-month targets
- 500 free users
- 75 Pro subscribers (~$675 MRR)
- NPS ≥ 50
- Referenced in at least one longevity newsletter or podcast

### 12-month targets
- 2,500 free users
- 300 Pro subscribers (~$2,700 MRR)
- Cited as tooling in a peer-reviewed paper (stretch)
- Portfolio piece strong enough to reference in applications to Altos Labs / NewLimit / Retro Biosciences

---

## 17. Repository Layout (proposed)

```
helix/
├── apps/
│   ├── desktop/              # Electron app
│   │   ├── src/
│   │   │   ├── main/         # Main process
│   │   │   ├── renderer/     # React UI
│   │   │   ├── preload/      # IPC bridge
│   │   │   └── shared/       # Types shared between main/renderer
│   │   └── package.json
│   └── mcp-server/           # MCP server (can be run standalone too)
│       ├── src/
│       │   ├── tools/        # One file per MCP tool
│       │   └── index.ts
│       └── package.json
├── packages/
│   ├── data-sources/         # PubMed, CT.gov, bioRxiv adapters
│   ├── db/                   # SQLite schema + migrations
│   └── types/                # Shared TS types
├── docs/
│   ├── SDD.md                # This document
│   ├── ADRs/                 # Architecture decision records
│   └── api-notes/            # Notes on each external API
├── package.json              # pnpm workspace root
└── README.md
```

---

*End of document. Iterate freely — this is v0.1, not scripture.*
