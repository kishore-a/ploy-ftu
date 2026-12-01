# Ploy Launchpad — an AI-native first-time user experience

A new user pastes their website (or describes their business in one line). An agent reads the site, saves
their brand guidelines, asks one question, builds a first win for their goal (on-brand ads + landing page,
a sourced competitor comparison page, or a full website), publishes it, and ends with a growth plan whose
upgrade offer names the thing they just made.

**Live:** https://ploy-ftu-steel.vercel.app · **Funnel:** `/admin?key=…`

## Deliverables

| | |
|---|---|
| Live app | https://ploy-ftu-steel.vercel.app (try the three examples on the start screen) |
| Loom, part 1: three personas | https://www.loom.com/share/613bca044bfb4d03bc88c21131647bca |
| Loom, part 2: how I built it | https://www.loom.com/share/63257181669748369993006bf0eac481 |
| Key decisions | [`docs/key-decisions.pdf`](docs/key-decisions.pdf) |
| Architecture diagram | [`docs/architecture.png`](docs/architecture.png) (Excalidraw source: [`docs/architecture.excalidraw`](docs/architecture.excalidraw)) |
| Coding agent transcript | Attached to the submission |

![Architecture](docs/architecture.png)

## How it works

```
Browser (useChat)  ──POST /api/chat──▶  runAgent: streamText + tools, rails re-checked every step
                                         ├─ researchWebsite → Firecrawl (markdown + brand + JSON extract)
                                         ├─ saveProfile / setGoal → Supabase (route picked from `routes` table)
                                         ├─ findCompetitor → Exa search
                                         ├─ generateAds → fal (product photo as reference) → Supabase Storage
                                         ├─ createPage / publishPage → Supabase (`pages`, rendered at /s/[slug])
                                         └─ showPlan → value-anchored upgrade offer
```

- **Agent on rails** (`src/domain/phases.ts`, `src/agent/runAgent.ts`): the phase
  (research → goal → build → launch → done) is derived from saved data, never chosen by the model.
  `prepareStep` reloads it before every step, so tools unlock mid-reply (tap a goal → the same reply builds).
- **Scrape → infer → ask**: facts carry a source badge (`scraped` / `inferred` / `asked`); the only
  questions are `askUser` client-side tool calls rendered as tappable chips.
- **Tools never throw** (`src/agent/defineTool.ts`): failures return `{ok:false, reason}`, the agent
  explains and continues; every failure is a `tool.failed` event.
- **Server owns history** (`src/agent/messages.ts`): the browser sends only its newest message; only
  validated `askUser` answers are accepted from it.
- **Vendors behind interfaces** (`src/services/*`) and **repositories** (`src/db/*`, memory + Supabase,
  one shared contract test suite).
- **Pages are structured JSON** rendered by shared, brand-themed sections (`src/templates/*`); only images
  we generated or scraped can appear.

## Run locally

```bash
cp .env.example .env.local      # fill in what you have
npm install
npm run db:migrate              # needs SUPABASE_DB_URL
npm run dev
```

Missing keys degrade per service in development: no Supabase → in-memory DB; no Firecrawl/Exa/fal →
deterministic mocks (`blocked.test` / `slow.test` rehearse failures); no LLM key → a scripted stand-in model.
Production refuses to start without its keys.

| Script | What it does |
|---|---|
| `npm test` / `npm run coverage` | Vitest (logic layers ~85% covered) |
| `npm run test:db` | Repository contract suite against the real Supabase project (cleans up after itself) |
| `npm run typecheck` | Next typegen + `tsc` |
| `npm run db:migrate` / `db:check` | Apply migrations + seed routes / health check |
| `npm run try:scrape -- a.com b.com` | Run the Firecrawl adapter against real sites |
| `npm run try:competitor` | Compare Exa query phrasings |

## Stack

Next.js 16 (App Router, Cache Components), React 19, Tailwind 4, Vercel AI SDK 7 + AI Elements,
Claude Opus 5.5 (Anthropic API, or Vercel AI Gateway), Supabase (Postgres + Storage), fal
(`nano-banana-2/edit`), Firecrawl, Exa, Vercel.
