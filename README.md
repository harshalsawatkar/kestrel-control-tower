# Kestrel Provisions — Supply Chain Control Tower

Executive Supply Chain Control Tower & Agentic Copilot built for Kestrel Provisions Pvt Ltd (`Next.js 15` · `TypeScript` · `DuckDB` · `Tailwind CSS` · `Recharts` · `Vercel AI SDK`).

Read **[DECISIONS.md](./DECISIONS.md)** first for architectural trade-offs, resolved stakeholder contradictions, discovered data anomalies, and production scaling analysis.

---

## Cold Start (One Machine, Clean Checkout)

### Prerequisites
- **Node.js 20+** (`v22.5+` or `v24` recommended for native `node:sqlite`; automatic Python 3 `sqlite3` fallback included for Node 20)
- **Python 3.10+** with `fastapi` and `uvicorn` (`pip install fastapi uvicorn`) — only required during live ingestion if the mock Partner API (`:8088`) and BazaarPulse static server (`:8080`) are not already running
- Kestrel operational SQLite database placed at `../data/kestrel_ops.db` (or set `KESTREL_DB_PATH=/absolute/path/to/kestrel_ops.db` in `.env`)

### 1-Command Startup
```bash
npm install
npm run tower
```
Open **[http://localhost:3000](http://localhost:3000)**.

What `npm run tower` does automatically on a clean checkout:
1. Checks if `.cache/external_bundle.json` exists. If not, runs `npm run ingest`—automatically spawning `../partner_api/server.py` (`:8088`) and `../bazaarpulse_site` (`:8080`) if they are not already running, walking all **41,500** Partner API freight invoices (with `429 Retry-After` & `503` exponential backoff + checkpoint resume) in parallel with crawling all **66** BazaarPulse city pages (strictly honoring `robots.txt` `Crawl-delay: 1`, taking ~90 seconds once).
2. Builds the production Next.js bundle (if not already built) and serves the Control Tower on port `3000`.
3. Hydrates Kestrel's read-only DuckDB semantic mart (`v_*`) from `kestrel_ops.db` (100% offline—no runtime DuckDB network extension downloads).

### Configuring AI (`Ask-Anything` & `60s Morning Brief`)
The deterministic Control Tower works out-of-the-box **with zero API keys**. To enable the **Ask-Anything Copilot** and **60s AI Morning Brief**, either:
- Click **`AI Key`** in the top-right header of the web UI and paste an **OpenAI**, **Google Gemini**, or **Anthropic** key (stored in browser `localStorage`), **or**
- Copy `.env.example` to `.env` and set one of:
  ```env
  GEMINI_API_KEY=AIza...
  # or OPENAI_API_KEY=sk-...
  # or ANTHROPIC_API_KEY=sk-ant-...
  ```

---

## Useful Commands

| Command | Description |
|---|---|
| `npm run tower` | End-to-end cold start: ingest (if uncached) → build → start production server on `:3000` |
| `npm run dev` | Start Next.js development server on `:3000` |
| `npm run ingest -- --refresh` | Force fresh pull of Partner API (`:8088`) and BazaarPulse (`:8080`) |
| `npm test` | Run automated Vitest suite (BazaarPulse 4-city parsers, Partner API 429/503 retries, C++ SQL guardrails, Section-5 golden queries, AI tools) |
| `npm run eval:live` | Run live end-to-end LLM multi-step tool evaluations (requires API key in `.env`) |

---

## Architecture Overview

```
┌──────────────────────────────────────────────────────────────────────────┐
│ Next.js 15 UI  (Command Center + 4 Deep-Dive Tabs + Slide-Over Copilot)  │
│  • Defaults to Q1 FY27 (Apr–Jun 2026) · Region selector · Cases↔Eaches   │
│  • 12-item Data Quality & Governance Drawer                              │
└───────────────┬──────────────────────────────────────────┬───────────────┘
                │ /api/dashboard                           │ /api/chat & /api/brief
                ▼                                          ▼
┌────────────────────────────────────┐   ┌─────────────────────────────────┐
│ Analytical KPI Engine              │   │ Vercel AI SDK v6 Agent Harness  │
│  • Zero-click Worst Performers     │   │  1. lookup_entity               │
│  • Service / Cold Chain / Money /  │   │  2. run_readonly_sql (C++ AST)  │
│    Shelf Price Position            │   │  3. decompose_metric_change     │
└───────────────┬────────────────────┘   │  4. get_data_quality_caveats    │
                │                        └─────────────────┬───────────────┘
                └────────────────────┬─────────────────────┘
                                     ▼
┌──────────────────────────────────────────────────────────────────────────┐
│ In-Memory DuckDB Semantic Mart (Read-Only over kestrel_ops.db + .cache)  │
│  v_order_lines_enriched · v_deliveries_enriched · v_returns_enriched     │
│  v_freight_invoices · v_price_position · v_inventory_latest · v_dq_audit │
└──────────────────────────────────────────────────────────────────────────┘
```
