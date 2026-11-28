# Kestrel Provisions — Supply Chain Control Tower

Executive Supply Chain Control Tower & Agentic Copilot built for Kestrel Provisions Pvt Ltd (`Next.js 15` · `TypeScript` · `DuckDB` · `Tailwind CSS` · `Recharts` · `Vercel AI SDK`).

Read **[DECISIONS.md](./DECISIONS.md)** first for architectural trade-offs, resolved stakeholder contradictions, discovered data anomalies, and production scaling analysis.

---

## Cold Start (One Machine, Clean Checkout)

### Prerequisites
- **Node.js 20+** (`v22.5+` or `v24` recommended for native `node:sqlite`; automatic Python 3 `sqlite3` fallback included for Node 20)
- **Python 3.10+** with `fastapi` and `uvicorn` (`pip install fastapi uvicorn`) — only required during first-run ingestion if the mock Partner API (`:8088`) and BazaarPulse static server (`:8080`) are not already running
- **Operational Database (`kestrel_ops.db`, not committed per brief):** Place `kestrel_ops.db` at `./data/kestrel_ops.db` or `../data/kestrel_ops.db`, or set `KESTREL_DB_PATH=/absolute/path/to/kestrel_ops.db` in `.env`. Likewise, place `partner_api/` and `bazaarpulse_site/` either in the parent pack directory (`../`) or already running on `:8088` and `:8080`.

### 1-Command Startup
```bash
npm install
npm run tower
```
Open **[http://localhost:3000](http://localhost:3000)**.

What `npm run tower` does automatically on a clean checkout:
1. Checks if `.cache/external_bundle.json` exists. If not, runs `npm run ingest`—automatically spawning `partner_api/server.py` (`:8088`) and `bazaarpulse_site` (`:8080`) if they are not already running, walking all **41,500** Partner API freight invoices (with `429 Retry-After` & `503` exponential backoff + checkpoint resume) in parallel with crawling all **66** BazaarPulse city pages (strictly honoring `robots.txt` `Crawl-delay: 1`, taking ~90 seconds once).
2. Builds the production Next.js bundle (if not already built) and serves the Control Tower on port `3000`.
3. Hydrates Kestrel's read-only DuckDB semantic mart (`v_*`) from `kestrel_ops.db` (100% offline—no runtime DuckDB network extension downloads).

### Configuring AI (`Ask-Anything Copilot` & `60s Morning Brief`)
The deterministic Control Tower works out-of-the-box **with zero API keys** and opens directly to **Divya Raghavan (Super Admin)** with zero login friction. To enable the **Ask-Anything Copilot (`⌘K`)** and **60s Morning Brief**, either:
- Click the **Profile Avatar (`DR`)** in the top-right header → **Manage Account, AI Keys & IAM** and paste a **Google Gemini**, **OpenAI**, or **Anthropic** key (stored in browser `localStorage`), **or**
- Copy `.env.example` to `.env` and set one of:
  ```env
  GEMINI_API_KEY=AIza...
  # or OPENAI_API_KEY=sk-...
  # or ANTHROPIC_API_KEY=sk-ant-...
  ```

### Multi-Persona Views & Hierarchical RBAC
- Use the **top-right Profile Avatar menu** (or `/login`) to switch in 1 click between **Divya Raghavan** (Head of Ops — Cases, All India, full IAM authority), **Rakesh Menon** (National Sales — defaults to Eaches), **Regional Managers** (Sanjay / West, Priya / South — region-locked), and **Depot Supervisors**.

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

## Codebase Hierarchy

```text
src/
├── app/                         # Next.js App Router entrypoints & API routes (/api/dashboard, /chat, /brief, /ingest)
├── components/
│   ├── ui/                      # Parameterized reusable containers (SectionCard, KpiMetricCard, PaginatedDataTable,
│   │                            #   TrendChartCard, SlideOverDrawer, FloatingGlassWindow, AlertBanner, StatusBadge, DeltaPill)
│   ├── home/                    # Control Tower parent-child hierarchy
│   │   ├── HomeView.tsx         # Top-level Home orchestrator
│   │   ├── layout/              # TopNavbar, AccountMenu, NavigationDrawer
│   │   ├── copilot/             # Floating bottom-center glassmorphic pill <-> iOS/macOS window + SQLite chat history
│   │   ├── sections/            # ExecutiveKpiStrip, OverviewLens, ServiceCatalogLens, ColdChainLens, MoneyCarriersLens, ShelfPriceLens
│   │   └── drawers/             # DqGovernanceDrawer, AdminIamDrawer
│   └── auth/                    # AuthPortalView (/login)
└── lib/                         # DuckDB semantic mart (db.ts), OLAP queries (analytics.ts), ingestors & Vercel AI SDK tools
```
