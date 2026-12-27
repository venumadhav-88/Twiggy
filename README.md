# Twiggy Genie

**Twiggy Genie** is a production-deployed, AI-powered food ordering platform built with **Next.js 15**, **Fastify 5**, **Prisma ORM**, **Supabase PostgreSQL 17**, **Google Gemini**, and the **Model Context Protocol (MCP)**.

It combines a Swiggy/Zomato-inspired editorial food-commerce experience with a conversational AI concierge, hard server-side dietary and allergen enforcement, confirmation-based checkout, real-time order tracking, **Genie Taste DNA**, **Genie Food Quests**, and **multi-role portals** for Customers, Restaurant Partners, and a Single-Owner Platform Administrator.

---

## Live Production URLs

| Surface | URL |
| --- | --- |
| **Web Application (Customer, Partner & Admin)** | https://twiggy-genie-web-mu.vercel.app |
| **Backend API + Remote MCP Server** | https://twiggy-genie-api-ochre.vercel.app |
| **API Health & DB Readiness** | https://twiggy-genie-api-ochre.vercel.app/api/health |
| **Remote MCP Endpoint (Streamable HTTP)** | https://twiggy-genie-api-ochre.vercel.app/mcp |
| **The Genie Experience (Interactive Showcase)** | https://twiggy-genie-web-mu.vercel.app/#genie-experience |
| **Multi-Role Login Portal** | https://twiggy-genie-web-mu.vercel.app/login |

---

## Key Features

### Core Food Commerce
- **Live Catalog:** 120 restaurants, 3,000 dishes, and 40 official evaluation intents across **6 Indian cities** (Bengaluru, Mumbai, Delhi, Hyderabad, Chennai, Pune).
- **Dedicated Discovery Flows:**
  - `/discover` — dish-first food discovery with dietary, Jain, spice, allergen, city, and price filters plus direct cart steppers.
  - `/restaurants` & `/restaurants/[id]` — kitchen directory and complete menu pages with availability checks.
- **Persistent Cart & Exact Pricing:** Server-computed decimal integer arithmetic (no floating-point rounding bugs), single-restaurant cart conflict detection, and safe cart replacement.
- **Secure Checkout & Lifecycle:** Short-lived, SHA-256 hashed, single-use confirmation IDs bound to user + cart snapshot + delivery address; explicit second approval step for high-value orders above **₹2,000**; durable simulated delivery lifecycle (`PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` / `CANCELLED`) with SSE live tracking and persistent notifications.

### AI Concierge & Remote MCP Server
- **Remote MCP Server (`/mcp`):** Official `@modelcontextprotocol/sdk` Streamable HTTP transport exposing all **8 mandatory tools** — `search_restaurants`, `get_menu`, `add_to_cart`, `view_cart`, `preview_order`, `place_order`, `track_order`, and `cancel_order`.
- **Gemini AI Agent (`/chat`):** Vercel AI SDK + Gemini (`gemini-3.5-flash-lite` in production) streaming real tool-call activity over SSE, wired directly to the remote MCP server with Bearer token propagation and persisted conversation history.
- **Defense-in-Depth Safety:** Prompt-injection detection & instruction/data separation (the dataset intentionally contains prompt-injected restaurant descriptions), strict Zod tool schemas, output redaction, and deterministic backend dietary/allergen guardrails (`VEG`, `JAIN`, `EGGETARIAN`, `NONVEG`).

### Signature Intelligence Features
- **Genie Taste DNA (`/taste-dna`):** 4-step interactive taste onboarding, animated SVG flavour radar chart, **Adventure Dial** (`COMFORT` / `BALANCED` / `EXPLORER`), explainable dish recommendations, continuous learning from views/likes/dislikes/cart/orders/ratings, profile history, and reset.
- **Genie Food Quests — Smart Meal Missions (`/quests`):** Daily missions, **Cuisine Explorer** progress across real catalog cuisines, customizable **Budget Challenges**, Smart Discovery missions, XP & levels (`250 XP` per level), daily streaks, 6 unlockable achievement badges, and an append-only XP ledger. Rewards are granted **only** after backend-verified `DELIVERED` orders with strict idempotency keys (cancelled/unverified/duplicate claims award `0` XP). Gemini generates short Zod-validated advisory narratives only and can never grant XP or bypass safety rules.
- **THE GENIE EXPERIENCE (`/#genie-experience`):** Unauthenticated interactive landing-page showcase featuring:
  - *Experience A (Taste DNA):* Animated layered SVG flavour constellation with 4 live sliders (`Mild ↔ Spicy`, `Sweet ↔ Savoury`, `Familiar ↔ Adventurous`, `Light ↔ Rich`) and real-time taste identity generation.
  - *Experience B (Food Quests):* Interactive animated SVG mission map around the central Genie Quest Hub with expandable mission previews and a 4-step learning loop (`Know Your Taste → Discover → Complete Your Quest → Evolve`).

### Multi-Role Portals (RBAC)
- **3-Tab `/login` Portal:** `Customer | Restaurant | Admin` with role mismatch checks and role-based redirects.
- **Customer Portal (`USER`):** Full discovery, AI Genie chat, Taste DNA, Food Quests, cart, checkout, tracking, profile, and addresses.
- **Restaurant Partner Hub (`/restaurant`, `RESTAURANT`):** Strictly scoped to the partner's assigned `managedRestaurantId` — open/closed toggle, edit hours/description/price band, menu CRUD, and incoming order lifecycle advancement.
- **Single-Owner Admin Control Center (`/admin`, `ADMIN`):** Enforced at the database level via partial unique index `uq_single_admin_role` (only `admin@twiggy.com` can hold `ADMIN`). Full management of KPIs, users, restaurants, partner login provisioning, 3,000+ dishes, order lifecycle, Taste DNA insights, and all 40 evaluation intents.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS v4, Framer Motion, Lucide React |
| **Backend** | Node.js 20+, Fastify 5, TypeScript (ESM / NodeNext), Zod, OpenAPI/Swagger |
| **AI & Protocol** | Vercel AI SDK (`ai`), `@ai-sdk/google` (Gemini), `@modelcontextprotocol/sdk` (Streamable HTTP) |
| **Database & ORM** | Supabase PostgreSQL 17 (production) / MySQL 8.4 (local legacy config), Prisma ORM v6 |
| **Security & Auth** | JWT (HS256 via `jose`), Argon2id password hashing, HttpOnly refresh cookies, `@fastify/helmet`, `@fastify/cors`, `@fastify/rate-limit`, Supabase default-deny RLS |
| **Hosting & Infra** | Vercel (2 projects in 1 monorepo: `twiggy-genie-web` + `twiggy-genie-api`) + Supabase (`ap-south-1` Mumbai) |
| **Testing & Tooling** | Vitest, React Testing Library, ESLint 9, Turborepo, `pnpm` workspaces |

---

## Monorepo Structure

```text
.
├── apps/
│   ├── api/                         # @twiggy-genie/api — Fastify 5 backend + Remote MCP server
│   │   ├── src/
│   │   │   ├── app.ts               # Fastify app factory & Vercel serverless default handler
│   │   │   ├── server.ts            # Local Node HTTP server entrypoint
│   │   │   ├── config/              # Zod-validated environment configuration
│   │   │   ├── middleware/          # JWT authenticate & requireRole RBAC guards
│   │   │   ├── plugins/             # Prisma, CORS, Helmet, Rate Limit, Swagger, Observability
│   │   │   └── modules/             # 19 domain modules:
│   │   │       ├── addresses/       # Delivery addresses (single-default transactional)
│   │   │       ├── admin/           # Single-owner Admin Control Center API
│   │   │       ├── agent/           # Gemini provider, MCP client, streaming orchestrator
│   │   │       ├── auth/            # Argon2id, JWT access/refresh rotation, sessions
│   │   │       ├── cart/            # Persistent cart + safety validation
│   │   │       ├── delivery/        # Haversine ETA calculation
│   │   │       ├── evaluation/      # POST /api/eval/token endpoint
│   │   │       ├── food-safety/     # Deterministic diet & allergen evaluator
│   │   │       ├── mcp/             # Remote Streamable HTTP MCP server (8 tools)
│   │   │       ├── menus/           # Menu browsing & global dish search
│   │   │       ├── notifications/   # Persistent order lifecycle notifications
│   │   │       ├── orders/          # Preview, confirmation IDs, lifecycle, simulator, SSE
│   │   │       ├── partner/         # Restaurant partner hub API (owner-scoped)
│   │   │       ├── pricing/         # Exact integer currency pricing engine
│   │   │       ├── profile/         # Dietary, allergen, city & budget preferences
│   │   │       ├── quests/          # Genie Food Quests, XP ledger, streaks, achievements
│   │   │       ├── restaurants/     # Paginated discovery & baseline availability
│   │   │       ├── security/        # Prompt-injection defense, output redaction, audit
│   │   │       └── taste-dna/       # Taste DNA profile, radar, Adventure Dial & learning
│   │   └── tests/                   # 14 unit test suites (66 tests) + integration tests
│   └── web/                         # @twiggy-genie/web — Next.js 15 App Router frontend
│       ├── public/images/           # Editorial food photography assets
│       └── src/
│           ├── app/
│           │   ├── (marketing)/page.tsx       # Cinematic landing page + THE GENIE EXPERIENCE
│           │   ├── (auth)/login|register/     # 3-tab role login + customer signup
│           │   └── (application)/             # discover, restaurants, taste-dna, quests,
│           │                                  # chat, cart, checkout, orders, profile,
│           │                                  # addresses, onboarding, admin, restaurant
│           ├── components/                    # home, navigation, chat, taste-dna, ui, etc.
│           ├── hooks/                         # useAuth, useCart, useGenieChat, etc.
│           ├── lib/                           # API client, formatters, validators, stream parser
│           └── __tests__/                     # 5 Vitest + RTL suites (20 tests)
├── packages/
│   ├── database/                    # @twiggy-genie/database — Prisma schema (33 models, 12 enums)
│   └── evaluation/                  # @twiggy-genie/evaluation — 40-intent benchmark runner
├── datasets/                        # Original (read-only + SHA-256), processed & eval intents
├── docs/                            # Deep docs (deployment, design, security, ops, MCP, agent)
├── scripts/                         # Utility scripts including load-test.mjs
├── ARCHITECTURE.md                  # Full system architecture & diagrams
└── README.md
```

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js** `>= 20`
- **pnpm** `12.30.1` (`corepack enable`)
- A **Supabase PostgreSQL** database (recommended for parity with production) or local database URL matching `packages/database/prisma/schema.prisma`

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Key backend variables (`apps/api` / root `.env`):
- `DATABASE_URL` — PostgreSQL connection string (in serverless production, use the Supabase Transaction Pooler port `6543` with `?pgbouncer=true&sslmode=require`)
- `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` — strong random secrets (`>= 32` chars)
- `CORS_ALLOWED_ORIGINS` — e.g. `http://localhost:3000`
- `GEMINI_API_KEY` — Google Gemini API key
- `GEMINI_MODEL` — e.g. `gemini-3.5-flash-lite`
- `MCP_SERVER_URL` — e.g. `http://localhost:3001/mcp`

Key frontend variable (`apps/web/.env.local`):
- `NEXT_PUBLIC_API_BASE_URL` — `http://localhost:3001`

> **Security:** Never commit `.env`, `.env.local`, database passwords, JWT secrets, admin credentials, or `GEMINI_API_KEY`.

### 3. Generate Prisma Client
```bash
pnpm db:generate
```

### 4. Run Backend & Frontend
In separate terminals:
```bash
pnpm dev:api   # Fastify + MCP on http://localhost:3001
pnpm dev:web   # Next.js App Router on http://localhost:3000
```

---

## Common Scripts

| Command | Purpose |
| --- | --- |
| `pnpm dev:api` | Start Fastify backend + `/mcp` in watch mode |
| `pnpm dev:web` | Start Next.js frontend dev server |
| `pnpm build` | Build workspace packages via Turborepo |
| `pnpm typecheck` | Run TypeScript typechecking across workspaces |
| `pnpm lint` | Run ESLint across the repository |
| `pnpm --filter @twiggy-genie/api test:unit` | Run API unit tests (`14` suites, `66` tests) |
| `pnpm --filter @twiggy-genie/web test` | Run Web component & logic tests (`5` suites, `20` tests) |
| `pnpm --filter @twiggy-genie/api exec tsc --noEmit -p tsconfig.build.json --strict false --strictNullChecks false` | Verify compatibility with Vercel `@vercel/node` Fastify compiler |
| `pnpm db:generate` | Regenerate Prisma Client |
| `pnpm db:health` | Check DB connection, table readiness, and dataset counts |
| `pnpm dataset:process` | Regenerate normalized dataset artifacts |
| `pnpm eval:validate` / `pnpm eval:run` | Validate and execute the 40-intent evaluation suite |

---

## API Endpoint Overview

- **Auth & Eval:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/eval/token`
- **Profile & Addresses:** `GET/PATCH /api/profile`, `GET/POST/PATCH/DELETE /api/addresses`
- **Discovery & Menus:** `GET /api/restaurants`, `GET /api/restaurants/:id`, `GET /api/restaurants/:id/availability`, `GET /api/restaurants/:id/menu`, `GET /api/dishes/search`, `GET /api/dishes/:id`
- **Cart & Orders:** `GET/DELETE /api/cart`, `POST/PATCH/DELETE /api/cart/items`, `POST /api/cart/replace-restaurant`, `POST /api/orders/preview`, `POST /api/orders/:confirmationId/approve-high-value`, `POST /api/orders/place`, `GET /api/orders`, `GET /api/orders/:id/track`, `GET /api/orders/:id/events` (SSE), `POST /api/orders/:id/cancel`
- **Notifications:** `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`
- **AI Chat & Remote MCP:** `POST /api/chat` (SSE streaming), `GET/DELETE /api/chat/conversations`, `POST/GET/DELETE /mcp`
- **Taste DNA:** `GET/PUT /api/taste-dna`, `PATCH /api/taste-dna/adventure-mode`, `GET /api/taste-dna/recommendations`, `POST/DELETE /api/taste-dna/feedback`, `POST /api/taste-dna/reset`
- **Food Quests:** `GET /api/quests`, `POST /api/quests/generate`, `POST /api/quests/budget-challenge`, `POST /api/quests/:id/claim`, `GET /api/quests/cuisines`
- **Restaurant Partner (`RESTAURANT` only):** `GET /api/partner/dashboard`, `PATCH /api/partner/restaurant`, `GET/POST/PATCH/DELETE /api/partner/dishes`, `GET/PATCH /api/partner/orders`
- **Admin Control Center (`ADMIN` only):** `GET /api/admin/overview`, `GET/PATCH /api/admin/users`, `GET/POST/PATCH/DELETE /api/admin/restaurants`, `POST /api/admin/restaurants/:id/owner`, `GET/POST/PATCH/DELETE /api/admin/dishes`, `GET/PATCH /api/admin/orders`, `GET /api/admin/insights`

---

## Deploying to Vercel + Supabase

The monorepo deploys as **two separate Vercel projects** pointing to the same Supabase PostgreSQL project:
1. **`twiggy-genie-api`** (root directory: `apps/api`) — deploys `src/app.ts` default serverless handler covering `/api/*` and `/mcp`.
2. **`twiggy-genie-web`** (root directory: `apps/web`) — deploys Next.js 15 App Router with `NEXT_PUBLIC_API_BASE_URL=https://twiggy-genie-api-ochre.vercel.app`.

```bash
# Deploy API
npx vercel@latest link --project twiggy-genie-api --scope <team-scope> --yes
npx vercel@latest deploy --prod --yes

# Deploy Web
npx vercel@latest link --project twiggy-genie-web --scope <team-scope> --yes
npx vercel@latest deploy --prod --yes
```

---

## Verification Status

Latest verified production state:
- **API checks:** `tsc` (strict & Vercel `--strict false --strictNullChecks false`) exit `0`, `build` exit `0`, **`14/14` unit suites (`66/66` tests) passed**.
- **Web checks:** `typecheck` exit `0`, `lint` exit `0`, **`5/5` test suites (`20/20` tests) passed**.
- **Live checks:** `/api/health` (`200`, PostgreSQL 17.12 healthy), RBAC isolation across `USER` / `RESTAURANT` / `ADMIN`, Food Quests generation + Gemini narrative + self-claim `409`, and live browser QA on `/login`, `/admin`, `/restaurant`, `/quests`, and `/#genie-experience` with zero console errors.

---

## Additional Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — System design, diagrams, database schema, security & deployment architecture
- [docs/DATABASE.md](docs/DATABASE.md) — Relational schema details and indexing strategy
- [docs/DATASET.md](docs/DATASET.md) — Official dataset analysis, checksums, and prompt-injection notes
- [docs/MCP.md](docs/MCP.md) — Remote MCP server protocol and 8 mandatory tools
- [docs/AGENT.md](docs/AGENT.md) — Gemini agent architecture and orchestration
- [docs/SECURITY.md](docs/SECURITY.md) — Security controls, prompt-injection defense, and guardrails
- [docs/ORDER_TRACKING.md](docs/ORDER_TRACKING.md) — Delivery simulator and SSE tracking lifecycle
- [docs/deployment/](docs/deployment/) — Vercel, Supabase, migration, and recovery runbooks
- [docs/design/](docs/design/) — Swiggy/Zomato reference analysis, design tokens, and animation system
- [docs/security/](docs/security/) — STRIDE threat model, security audit, and data protection docs
