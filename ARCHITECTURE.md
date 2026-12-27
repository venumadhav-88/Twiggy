# Twiggy Genie — System Architecture

This document describes the production architecture of **Twiggy Genie**, an AI-powered, safety-first food ordering platform built as a `pnpm` + Turborepo TypeScript monorepo.

---

## 1. High-Level Production Topology

Twiggy Genie runs as **two Vercel projects** backed by a single **Supabase PostgreSQL 17** database in `ap-south-1` (Mumbai) and **Google Gemini** for conversational AI and advisory quest narratives.

```mermaid
flowchart LR
    U["Browser / Mobile User"] --> WEB["Vercel: twiggy-genie-web\n(Next.js 15 App Router)"]
    WEB -->|"HTTPS REST + SSE\nBearer JWT + HttpOnly Cookie"| API["Vercel: twiggy-genie-api\n(Fastify 5 Serverless Handler)"]
    EXT["External MCP Client"] -->|"Streamable HTTP\nBearer JWT"| MCP["POST/GET/DELETE /mcp\n(Official MCP SDK)"]
    API --> MCP
    API -->|"AI SDK + Tool Calling"| GEM["Google Gemini API\n(gemini-3.5-flash-lite)"]
    API -->|"Prisma ORM v6\n(Transaction Pooler :6543)"| DB[("Supabase PostgreSQL 17\nap-south-1 · RLS Enabled")]
    GEM -.->|"Tool Calls via MCP Client"| MCP
```

### Deployment Design Decisions
- **Single serverless entrypoint (`apps/api/src/app.ts`):** Exports a lazy-initialized `default async function handler(req, res)` that handles **all** `/api/*` and `/mcp` traffic (no conflicting `api/index.ts` directory).
- **IPv4 Transaction Pooler:** Production `DATABASE_URL` uses `aws-1-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require` because Supabase direct port `5432` is IPv6-only.
- **Stateless Remote MCP:** Configured for serverless compatibility so every authenticated `POST /mcp` executes deterministically against real backend services without relying on sticky in-memory instances.
- **Strict frontend/backend separation:** No database credentials, JWT secrets, or Gemini API keys ever reach the Next.js client bundle.

---

## 2. Monorepo & Layer Architecture

```mermaid
flowchart TD
    subgraph Monorepo["Twiggy Genie Monorepo (pnpm + Turborepo)"]
        WEB["apps/web\nNext.js 15 · React 19 · Tailwind v4 · Framer Motion"]
        API["apps/api\nFastify 5 · 19 Domain Modules · MCP · AI Agent"]
        DBPKG["packages/database\nPrisma Schema (33 Models, 12 Enums) · Ingestion · Health"]
        EVAL["packages/evaluation\n40-Intent Benchmark Harness & Reports"]
    end

    WEB -->|"HTTP JSON / SSE"| API
    API --> DBPKG
    EVAL --> API
    EVAL --> DBPKG
```

### Backend API Modules (`apps/api/src/modules/`)

| Category | Modules | Responsibility |
| --- | --- | --- |
| **Identity & RBAC** | `auth`, `profile`, `addresses`, `evaluation` | Argon2id hashing, HS256 JWT access tokens, hashed refresh-token rotation, dietary/allergen profile, single-default addresses, `POST /api/eval/token` |
| **Core Commerce** | `restaurants`, `menus`, `food-safety`, `pricing`, `cart` | Paginated discovery, menu search, deterministic `FoodSafetyService`, exact integer-paise pricing, persistent single-restaurant carts |
| **Checkout & Tracking** | `orders`, `delivery`, `notifications` | Order preview, SHA-256 single-use confirmation IDs, `> ₹2,000` high-value approval, atomic lifecycle transitions, Haversine ETA, DB-polling simulator, SSE event bus, notifications |
| **AI & Protocol** | `mcp`, `agent`, `security` | Streamable HTTP remote MCP server (8 tools), Gemini agent orchestrator, prompt-injection defense, output redaction, security audit logging |
| **Personalization & Quests** | `taste-dna`, `quests` | Taste DNA profile/radar/Adventure Dial/feedback learning; Food Quests generation, Cuisine Explorer, Budget Challenges, idempotent XP ledger, streaks & achievements |
| **Multi-Role Portals** | `partner`, `admin` | Owner-scoped restaurant hub (`RESTAURANT` role) and single-owner platform control center (`ADMIN` role) |

Each module follows the **Routes → Controller/Handler → Service → Repository → Prisma** pattern with Zod validation at every boundary. `InMemory*Repository` implementations back fast deterministic unit tests alongside real Prisma repositories.

---

## 3. Database Architecture (Supabase PostgreSQL 17)

The Prisma schema (`packages/database/prisma/schema.prisma`) defines **33 models** and **12 enums** with explicit foreign keys, unique constraints, composite indexes, and **default-deny Row Level Security (RLS)** enabled across tables in Supabase.

### Domain Table Groups

| Group | Models | Key Guarantees |
| --- | --- | --- |
| **Catalog & Ingestion** | `Restaurant`, `Dish`, `EvaluationIntent`, `DatasetImport` | Original IDs preserved (`R001–R120`, `D0001–D3000`); restaurant descriptions stored verbatim as untrusted text |
| **Users & RBAC** | `User`, `UserProfile`, `Address`, `RefreshToken` | Normalized unique email; hashed refresh tokens only; partial unique index **`uq_single_admin_role`** guarantees at most one `ADMIN`; `managed_restaurant_id` FK links `RESTAURANT` owners |
| **Cart & Checkout** | `Cart`, `CartItem`, `OrderConfirmation`, `Order`, `OrderItem`, `OrderStatusHistory`, `OrderCancellation` | Order items snapshot dish name & unit price; confirmation IDs stored only as SHA-256 hash; atomic conditional status transitions |
| **Real-Time & Comms** | `Notification` | Persistent order-lifecycle notifications scoped per user |
| **AI Agent** | `Conversation`, `ConversationMessage`, `AgentUsageRecord` | Persisted multi-turn conversations and token/latency usage tracking |
| **Evaluation** | `EvaluationRun`, `EvaluationCaseResult`, `EvaluationToolTrace`, `EvaluationViolation` | Reproducible 40-intent benchmark runs with full tool-call tracing |
| **Genie Taste DNA** | `TasteProfile`, `TasteCuisinePreference`, `TasteFeedback`, `TasteProfileHistory` | Explicit vs inferred scoring separation; deduplicated feedback signals via `dedupe_key` |
| **Genie Food Quests** | `QuestTemplate`, `UserQuest`, `QuestCompletion`, `UserXPTransaction`, `UserAchievement`, `UserStreak` | Unique `dedupe_key` per quest period; unique `quest_id` + `idempotency_key` on completions and XP ledger; unique `(user_id, badge_code)` on achievements |

### Enums
`VegType`, `UserRole` (`USER`, `RESTAURANT`, `ADMIN`), `Diet` (`VEG`, `JAIN`, `EGGETARIAN`, `NONVEG`), `AddressLabel`, `CartStatus`, `OrderStatus`, `ConversationRole`, `NotificationType`, `AdventureMode` (`COMFORT`, `BALANCED`, `EXPLORER`), `TasteFeedbackType`, `QuestType`, `QuestStatus`.

---

## 4. Authentication & Multi-Role RBAC

```mermaid
flowchart TD
    REQ["Incoming Request"] --> AUTH["authenticate middleware\nVerify HS256 JWT (iss, aud, exp, type='access')"]
    AUTH --> ROLE["role in {USER, RESTAURANT, ADMIN}?"]
    ROLE -->|No| E401["401 Unauthorized"]
    ROLE -->|Yes| DBUSER["Load active User + managedRestaurantId"]
    DBUSER --> GUARD{"requireRole(...)"}
    GUARD -->|"/api/admin/*"| ONLY_ADMIN["ADMIN only\n(uq_single_admin_role in DB)"]
    GUARD -->|"/api/partner/*"| ONLY_REST["RESTAURANT only\n(scoped to managedRestaurantId)"]
    GUARD -->|"/api/cart, /orders, /quests, /taste-dna, /mcp"| OWNER["Authenticated owner\n(never trusts userId from body/args)"]
```

- **Password Security:** Argon2id hashing (`m=65536, t=3, p=1`). Plaintext passwords are never stored, returned, or logged.
- **Session Security:** Short-lived JWT access tokens (`15m`) + rotating refresh tokens (`7d`) stored as SHA-256 hashes in `refresh_tokens` with revocation support.
- **Single-Admin Guarantee:** Both a PostgreSQL partial unique index (`CREATE UNIQUE INDEX uq_single_admin_role ON users ((role)) WHERE role = 'ADMIN'`) and explicit API checks block creating a second `ADMIN`, demoting `admin@twiggy.com`, or deactivating it (`409 Conflict`).
- **Partner Isolation:** Every `/api/partner/*` query and mutation strictly filters by `request.authUser.managedRestaurantId`. Attempts to read or modify another restaurant's dishes/orders return `404`.

---

## 5. AI Agent, Remote MCP & Defense-in-Depth Safety

```mermaid
sequenceDiagram
    participant C as Customer (Next.js /chat)
    participant A as Fastify /api/chat (GenieAgent)
    participant G as Google Gemini (AI SDK)
    participant M as Remote MCP (/mcp)
    participant S as Core Services + FoodSafety
    participant DB as Supabase PostgreSQL

    C->>A: POST /api/chat (Bearer JWT + message)
    A->>DB: Load trusted UserProfile + Taste DNA context
    A->>G: Stream request (trusted system prompt + untrusted data boundary)
    G-->>A: Tool call (e.g. search_restaurants / add_to_cart)
    A->>M: Forward tool call with user's Bearer JWT
    M->>S: Execute validated service logic (never direct SQL)
    S->>DB: Query / mutate scoped to authenticated userId
    DB-->>S: Real records
    S-->>M: Sanitized, injection-scanned result
    M-->>A: Structured MCP tool output
    A-->>C: SSE text + tool_activity + tool_result events
    A->>DB: Persist conversation messages & token usage
```

### Eight Mandatory MCP Tools (`apps/api/src/modules/mcp/tools/`)
1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

### Defense-in-Depth Security Layers
1. **Input validation:** Strict Zod schemas on every REST endpoint, MCP tool argument, and AI output.
2. **Trusted context binding:** `userId` is always derived from the verified JWT, never from tool arguments or prompt text.
3. **Prompt-injection isolation:** Restaurant descriptions (which contain deliberate prompt injections in the challenge dataset) are serialized strictly as untrusted data and scanned for suspicious directives.
4. **Deterministic `FoodSafetyService`:** Evaluates every dish for `VEG`, `JAIN`, `EGGETARIAN`, `NONVEG`, and exact normalized allergen conflicts. Missing safety metadata fails closed (`safe: false`).
5. **Transaction-level checkout guard:** `place_order` requires a valid, unexpired, unconsumed SHA-256 confirmation token bound to the user + cart snapshot + delivery address, plus explicit high-value approval above **₹2,000**.
6. **Output filtering:** Redacts secrets and validates model responses before streaming.

---

## 6. Secure Order Lifecycle & Real-Time Tracking

```mermaid
flowchart LR
    P["PLACED"] --> A["ACCEPTED"]
    A --> PR["PREPARING"]
    PR --> O["OUT_FOR_DELIVERY"]
    O --> D["DELIVERED"]
    P -.-> C["CANCELLED"]
    A -.-> C
    PR -.-> C
    O -.-> C
```

- **State Enforcement:** `OrderLifecycleService.assertValidTransition()` blocks invalid jumps; `DELIVERED` and `CANCELLED` are terminal.
- **Delivery Simulator & Side Effects:** Advances orders atomically via conditional updates (`expectedCurrentStatus`) along simulated timestamps, then triggers:
  1. Persistent `Notification` creation.
  2. `OrderEventBus` SSE broadcast to `/api/orders/:id/events`.
  3. **Genie Food Quests** verification (`verifyAndRewardOrder`) when status reaches **`DELIVERED`** (also invoked when Admin or Restaurant Partner marks an order `DELIVERED`).

---

## 7. Connected Taste DNA ↔ Genie Food Quests Loop

```mermaid
flowchart LR
    DNA["Taste DNA\n(Explicit + Inferred Profile)"] -->|"Archetype, spice, cuisines"| GEN["Quest Generator\n(+ FoodSafetyService + Budget Cap)"]
    GEN -->|"Advisory copy only\n(Zod validated)"| GEM["Gemini AI"]
    GEN -->|"Active missions\n(Real catalog dishes)"| Q["UserQuest Board\n(/quests)"]
    Q -->|"User places order"| ORD["Verified DELIVERED Order"]
    ORD -->|"Idempotent DB Tx"| XP["QuestCompletion + XP Ledger\n+ Streak + Achievements"]
    ORD -->|"Strong signal"| DNA
```

- **Hard Override Rule:** Neither Taste DNA scores nor Gemini narratives can ever override `UserProfile` dietary restrictions, allergen exclusions, or budget ceilings.
- **Anti-Cheat & Concurrency Safety:**
  - `CANCELLED`, `PLACED`, and unverified orders earn **`0` XP**.
  - Self-claiming an `ACTIVE` quest returns **`409 Conflict`**.
  - Unique constraints on `quest_completions.quest_id`, `quest_completions.idempotency_key`, and `user_xp_transactions.idempotency_key` guarantee zero double-awards under concurrent requests.
- **Landing Showcase Isolation:** `THE GENIE EXPERIENCE` (`apps/web/src/components/home/genie-experience-showcase.tsx`) runs entirely on local demonstration state with explicit preview disclaimers — zero backend writes, zero real orders, zero XP awarded until signed in.

---

## 8. Frontend Architecture (`apps/web/src/`)

- **App Router Groups:**
  - `(marketing)/page.tsx` — Cinematic food hero, marquee, circular category carousel, live count-up stats, **THE GENIE EXPERIENCE** showcase, live restaurant showcase, and interactive Gemini showcase.
  - `(auth)/login` & `/register` — 3-tab role switcher (`Customer | Restaurant | Admin`) with signup hidden on privileged tabs.
  - `(application)/` — Protected/interactive app pages: `discover`, `restaurants`, `restaurants/[id]`, `taste-dna`, `quests`, `chat`, `cart`, `checkout`, `orders`, `orders/[id]`, `profile`, `addresses`, `onboarding`, `restaurant`, `admin`.
- **Design System:** Defined in `src/styles/tokens.css` & `src/app/globals.css` (deep forest green, warm cream canvas, rich charcoal ink, restrained citrus/amber accent, `Fraunces` display + `Plus Jakarta Sans` UI typography). Motion uses GPU-friendly transforms/opacity via Framer Motion with `useReducedMotion()` fallbacks.
- **API Client (`src/lib/api-client.ts`):** Centralized typed fetch wrapper with automatic token refresh on `401`, AbortSignal support, and SSE streaming helpers for `/api/chat` and `/api/orders/:id/events`.

---

## 9. Testing & Verification Strategy

- **Unit Tests (`vitest`):**
  - `apps/api/tests/unit/`: `14` test files, `66` tests covering auth, profiles, restaurants/menus/cart, food safety & pricing, orders & confirmation tokens, delivery simulator & lifecycle, notifications & tracking, MCP protocol, Gemini agent & policies, security hardening, serverless handler, Taste DNA, and Food Quests (diet/Jain/allergen filtering, budget caps, cancelled orders, concurrent duplicate reward idempotency, Gemini outage fallback).
  - `apps/web/src/__tests__/`: `5` test files, `20` tests covering formatters/lib, SSE chat stream parsing, tracking/notifications, UI components, and `GenieExperienceShowcase` interactivity.
- **Build & Compiler Parity:**
  - Always validate `apps/api` with both strict `tsc` **and** Vercel's `@vercel/node` settings (`--strict false --strictNullChecks false`). Zod schemas use `.transform(...)` to preserve required defaults under `strictNullChecks: false`.
- **Evaluation Harness (`packages/evaluation`):** Executes all 40 official intents via `POST /api/eval/token` with isolated synthetic users, tool-call traces, and safety violation detection.
- **End-to-End Verification:** Live API smoke + RBAC isolation checks and headless browser QA across all customer, partner, and admin flows.

---

## 10. Related Reference Documents

- [README.md](README.md) — Setup, scripts, endpoints, and deployment quick start
- [docs/DATABASE.md](docs/DATABASE.md) — Detailed schema notes and query plans
- [docs/MCP.md](docs/MCP.md) — MCP transport & tool contracts
- [docs/AGENT.md](docs/AGENT.md) — Agent prompt & execution loop details
- [docs/SECURITY.md](docs/SECURITY.md) & [docs/security/THREAT_MODEL.md](docs/security/THREAT_MODEL.md) — STRIDE analysis and hardening
- [docs/deployment/PRODUCTION_DEPLOYMENT.md](docs/deployment/PRODUCTION_DEPLOYMENT.md) — Vercel & Supabase operations
- [docs/design/DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md) — Visual tokens and animation standards
