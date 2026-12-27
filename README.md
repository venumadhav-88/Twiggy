<div align="center">

  <!-- Animated Custom Hero Banner (Rotating Orbits, Rising Steam, Shimmer Sweep, Floating Badges) -->
  <a href="https://twiggy-genie-web-mu.vercel.app">
    <img src="docs/assets/hero-banner.svg" alt="Twiggy Genie — AI-Powered Food Ordering Platform" width="100%" />
  </a>

  <br />

  <!-- Animated Typing AI Prompt Bar -->
  <img src="docs/assets/typing-divider.svg" alt="Ask Genie AI animated prompt bar" width="100%" />

  <br /><br />

  <!-- Live Action Pills -->
  <p>
    <a href="https://twiggy-genie-web-mu.vercel.app">
      <img src="https://img.shields.io/badge/LAUNCH_WEB_APP-twiggy--genie--web-1D4530?style=for-the-badge&logo=vercel&logoColor=white" alt="Live Web App" />
    </a>
    <a href="https://twiggy-genie-api-ochre.vercel.app/api/health">
      <img src="https://img.shields.io/badge/LIVE_API_+_MCP-HEALTHY_200-E07A3F?style=for-the-badge&logo=fastify&logoColor=white" alt="Live API and MCP" />
    </a>
    <a href="https://twiggy-genie-web-mu.vercel.app/#genie-experience">
      <img src="https://img.shields.io/badge/THE_GENIE_EXPERIENCE-TRY_DEMO-091711?style=for-the-badge&logo=sparkles&logoColor=F2A06E" alt="Interactive Showcase" />
    </a>
  </p>

  <!-- Tech Stack Badges -->
  <p>
    <img src="https://img.shields.io/badge/Next.js_15-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 15" />
    <img src="https://img.shields.io/badge/React_19-20232A?style=flat-square&logo=react&logoColor=61DAFB" alt="React 19" />
    <img src="https://img.shields.io/badge/Fastify_5-000000?style=flat-square&logo=fastify&logoColor=white" alt="Fastify 5" />
    <img src="https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Supabase_PG_17-3ECF8E?style=flat-square&logo=supabase&logoColor=white" alt="Supabase PostgreSQL 17" />
    <img src="https://img.shields.io/badge/Prisma_v6-2D3748?style=flat-square&logo=prisma&logoColor=white" alt="Prisma" />
    <img src="https://img.shields.io/badge/Google_Gemini-4285F4?style=flat-square&logo=googlegemini&logoColor=white" alt="Google Gemini" />
    <img src="https://img.shields.io/badge/MCP_SDK-Streamable_HTTP-E07A3F?style=flat-square" alt="Model Context Protocol" />
    <img src="https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Framer_Motion-0055FF?style=flat-square&logo=framer&logoColor=white" alt="Framer Motion" />
    <img src="https://img.shields.io/badge/Vitest-86%2F86_PASSING-6E9F18?style=flat-square&logo=vitest&logoColor=white" alt="Vitest" />
  </p>

  <p>
    <a href="#-live-portals"><b>Live Portals</b></a> ·
    <a href="#-architecture-pipeline"><b>Pipeline</b></a> ·
    <a href="#-signature-features"><b>Signature Features</b></a> ·
    <a href="#-culinary-showcase"><b>Gallery</b></a> ·
    <a href="#-quick-start"><b>Quick Start</b></a> ·
    <a href="ARCHITECTURE.md"><b>ARCHITECTURE.md</b></a>
  </p>

</div>

---

## ✨ Why Twiggy Genie?

**Twiggy Genie** is an AI-powered food ordering platform that fuses an editorial Swiggy/Zomato-inspired storefront with a **Gemini conversational concierge**, a **remote Streamable HTTP MCP server**, hard server-side **dietary & allergen safety**, **Taste DNA personalization**, gamified **Food Quests**, and **multi-role management portals** (Customer, Restaurant Partner, and Single-Owner Admin).

Every recommendation, cart mutation, price calculation, order confirmation, and XP reward executes against **real backend services and Supabase PostgreSQL 17** — zero fake offers, zero floating-point rounding drift, and zero bypassed safety rules.

---

## ⚡ Architecture Pipeline

<div align="center">
  <img src="docs/assets/tech-flow.svg" alt="Animated End-to-End Production Request Pipeline" width="100%" />
</div>

<br />

## 🌐 Live Portals

| Portal | Live URL | Access Level |
| :--- | :--- | :--- |
| **Customer Storefront & Discovery** | [`twiggy-genie-web-mu.vercel.app`](https://twiggy-genie-web-mu.vercel.app) | Public / `USER` |
| **The Genie Experience Showcase** | [`/#genie-experience`](https://twiggy-genie-web-mu.vercel.app/#genie-experience) | Public Interactive Demo |
| **Genie Taste DNA** | [`/taste-dna`](https://twiggy-genie-web-mu.vercel.app/taste-dna) | Authenticated |
| **Genie Food Quests Hub** | [`/quests`](https://twiggy-genie-web-mu.vercel.app/quests) | Authenticated |
| **AI Genie Chat (Streaming + MCP)** | [`/chat`](https://twiggy-genie-web-mu.vercel.app/chat) | Authenticated |
| **Multi-Role Sign In** | [`/login`](https://twiggy-genie-web-mu.vercel.app/login) | `USER` · `RESTAURANT` · `ADMIN` |
| **Restaurant Partner Hub** | [`/restaurant`](https://twiggy-genie-web-mu.vercel.app/restaurant) | `RESTAURANT` only |
| **Single-Owner Admin Console** | [`/admin`](https://twiggy-genie-web-mu.vercel.app/admin) | `ADMIN` only |
| **Backend API & DB Health** | [`/api/health`](https://twiggy-genie-api-ochre.vercel.app/api/health) | Public Probe |
| **Remote MCP Endpoint** | [`/mcp`](https://twiggy-genie-api-ochre.vercel.app/mcp) | Bearer JWT (`Streamable HTTP`) |

---

## 🚀 Signature Features

<div align="center">
  <img src="docs/assets/genie-loop.svg" alt="Animated Continuous Learning & Quest Loop" width="100%" />
</div>

<br />

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>🧬 Genie Taste DNA</h3>
      <p>Your evolving food personality built from explicit choices and verified order/feedback signals.</p>
      <ul>
        <li>4-step interactive onboarding (skippable anytime)</li>
        <li>Animated SVG flavour radar chart</li>
        <li><b>Adventure Dial:</b> <code>COMFORT</code> · <code>BALANCED</code> · <code>EXPLORER</code></li>
        <li>Explainable dish picks with edit, history &amp; reset</li>
        <li><i>Hard diet &amp; allergen rules always override scores</i></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🏆 Genie Food Quests</h3>
      <p>Smart Meal Missions that turn food discovery into a verified adventure.</p>
      <ul>
        <li>Daily Taste Pick, Cuisine Explorer &amp; Smart Discovery</li>
        <li>Customizable Budget Challenges (<code>₹100–₹5,000</code>)</li>
        <li>XP ledger, Levels (<code>250 XP/level</code>), Streaks &amp; 6 Badges</li>
        <li>Idempotent rewards <b>only</b> on verified <code>DELIVERED</code> orders</li>
        <li>Gemini writes Zod-validated advisory copy only</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>🤖 Gemini Agent + Remote MCP</h3>
      <p>Real multi-step tool orchestration over the official <code>@modelcontextprotocol/sdk</code>.</p>
      <ul>
        <li>Streamable HTTP transport at <code>/mcp</code></li>
        <li><b>8 mandatory tools:</b> search, menu, add, view, preview, place, track, cancel</li>
        <li>Live SSE streaming with tool-call activity cards</li>
        <li>Prompt-injection defense against malicious descriptions</li>
        <li>Bearer JWT propagation — never trusts prompt <code>userId</code></li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>🛡️ Multi-Role Commerce &amp; RBAC</h3>
      <p>Production checkout, live tracking, and isolated dashboards for every role.</p>
      <ul>
        <li>SHA-256 single-use confirmation IDs + <code>&gt; ₹2,000</code> approval</li>
        <li>Exact integer-paise pricing &amp; SSE delivery simulator</li>
        <li><b>Restaurant Hub:</b> owner-scoped menu, hours &amp; orders</li>
        <li><b>Admin Portal:</b> DB-enforced single <code>ADMIN</code> (<code>uq_single_admin_role</code>)</li>
        <li>Full control of 120 kitchens, 3,000 dishes, users &amp; evals</li>
      </ul>
    </td>
  </tr>
</table>

---

## 🍛 Culinary Showcase

Curated editorial photography from `apps/web/public/images/` powering the cinematic landing hero, circular category carousel, and **THE GENIE EXPERIENCE**:

<table>
  <tr>
    <td align="center" width="25%">
      <img src="apps/web/public/images/editorial-biryani.jpg" alt="Dum Biryani" width="220" height="145" /><br />
      <b>Hyderabadi Biryani</b><br /><sub>Bold &amp; Aromatic</sub>
    </td>
    <td align="center" width="25%">
      <img src="apps/web/public/images/cuisine-north-indian.jpg" alt="North Indian" width="220" height="145" /><br />
      <b>North Indian Classics</b><br /><sub>Rich &amp; Slow-Simmered</sub>
    </td>
    <td align="center" width="25%">
      <img src="apps/web/public/images/cuisine-seafood.jpg" alt="Coastal Seafood" width="220" height="145" /><br />
      <b>Coastal Malabar</b><br /><sub>Regional Exploration</sub>
    </td>
    <td align="center" width="25%">
      <img src="apps/web/public/images/cuisine-street-food.jpg" alt="Street Food" width="220" height="145" /><br />
      <b>Street Chaat &amp; Bites</b><br /><sub>Smart Meals Under ₹250</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="25%">
      <img src="apps/web/public/images/hero-table.jpg" alt="Curated Table" width="220" height="145" /><br />
      <b>Curated Feasts</b><br /><sub>6 Indian Cities</sub>
    </td>
    <td align="center" width="25%">
      <img src="apps/web/public/images/cuisine-chinese.jpg" alt="Pan-Asian Wok" width="220" height="145" /><br />
      <b>Pan-Asian Wok</b><br /><sub>Heat-Balanced Bowls</sub>
    </td>
    <td align="center" width="25%">
      <img src="apps/web/public/images/cuisine-desserts.jpg" alt="Artisan Desserts" width="220" height="145" /><br />
      <b>Artisan Desserts</b><br /><sub>Sweet &amp; Delicate</sub>
    </td>
    <td align="center" width="25%">
      <img src="apps/web/public/images/pantry-ingredients.jpg" alt="Fresh Ingredients" width="220" height="145" /><br />
      <b>Safety First</b><br /><sub>Allergen-Aware Filtering</sub>
    </td>
  </tr>
</table>

---

## 🛠️ Tech Stack & Verified Quality

| Layer | Stack | Status |
| :--- | :--- | :---: |
| **Frontend** | Next.js 15 (App Router) · React 19 · TypeScript · Tailwind CSS v4 · Framer Motion | `typecheck 0` · `lint 0` · `20/20 tests` |
| **Backend + MCP** | Node.js 20+ · Fastify 5 · Zod · Official MCP SDK · Swagger/OpenAPI | `tsc 0` · `build 0` · `66/66 unit tests` |
| **AI & Personalization** | Google Gemini (`gemini-3.5-flash-lite`) · Vercel AI SDK · Taste DNA · Food Quests | Live & Verified |
| **Database** | Supabase PostgreSQL 17 (`ap-south-1`, Pooler `:6543`, RLS enabled) · Prisma ORM v6 | `33 models` · `12 enums` |
| **Security** | Argon2id · HS256 JWT + Refresh Rotation · Helmet · Rate Limiting · RBAC | `401`/`403`/`404`/`409` verified |

---

## ⚡ Quick Start

<details>
<summary><b>1. Local development & environment setup</b></summary>

<br />

```bash
git clone <your-repo-url>
cd AccioJob
pnpm install
cp .env.example .env
```

Set required backend values:
- `DATABASE_URL` — PostgreSQL URL (for Vercel serverless, use Supabase Transaction Pooler `:6543` with `?pgbouncer=true&sslmode=require`)
- `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET` — strong random secrets (`≥ 32` chars)
- `CORS_ALLOWED_ORIGINS` — e.g. `http://localhost:3000`
- `GEMINI_API_KEY` & `GEMINI_MODEL` — e.g. `gemini-3.5-flash-lite`
- `MCP_SERVER_URL` — e.g. `http://localhost:3001/mcp`

Set required frontend value (`apps/web/.env.local`):
- `NEXT_PUBLIC_API_BASE_URL=http://localhost:3001`

> Never commit `.env`, `.env.local`, database passwords, JWT secrets, admin credentials, or API keys.

```bash
pnpm db:generate
pnpm dev:api   # Fastify + /mcp → http://localhost:3001
pnpm dev:web   # Next.js App    → http://localhost:3000
```

</details>

<details>
<summary><b>2. Monorepo structure (19 API modules · 18 App Router pages)</b></summary>

<br />

```text
.
├── apps/
│   ├── api/                    # Fastify 5 serverless handler + Remote MCP (/mcp)
│   │   ├── src/modules/        # addresses, admin, agent, auth, cart, delivery,
│   │   │                       # evaluation, food-safety, mcp, menus, notifications,
│   │   │                       # orders, partner, pricing, profile, quests,
│   │   │                       # restaurants, security, taste-dna
│   │   └── tests/              # 14 unit suites (66 tests) + integration tests
│   └── web/                    # Next.js 15 App Router frontend
│       ├── public/images/      # Editorial food photography
│       └── src/
│           ├── app/            # (marketing), (auth)/login|register, (application)/*
│           ├── components/     # home (THE GENIE EXPERIENCE), taste-dna, chat, ui, etc.
│           └── __tests__/      # 5 Vitest + RTL suites (20 tests)
├── packages/
│   ├── database/               # Prisma schema (33 models, 12 enums) & ingestion
│   └── evaluation/             # 40-intent benchmark runner & reporting
├── datasets/                   # Original (read-only + SHA-256), processed & eval intents
├── docs/                       # Animated SVG assets, architecture, security, design & deploy guides
├── ARCHITECTURE.md             # Full architecture & Mermaid diagrams
└── README.md
```

</details>

<details>
<summary><b>3. Full API & MCP endpoint index</b></summary>

<br />

| Domain | Endpoints |
| :--- | :--- |
| **Auth & Eval** | `POST /api/auth/register` · `login` · `refresh` · `logout` · `GET /api/auth/me` · `POST /api/eval/token` |
| **Profile & Addresses** | `GET/PATCH /api/profile` · `GET/POST/PATCH/DELETE /api/addresses` |
| **Discovery & Menus** | `GET /api/restaurants` · `/:id` · `/:id/availability` · `/:id/menu` · `GET /api/dishes/search` · `/:id` |
| **Cart & Checkout** | `GET/DELETE /api/cart` · `POST/PATCH/DELETE /api/cart/items` · `POST /api/orders/preview` · `/:confirmationId/approve-high-value` · `place` |
| **Orders & Tracking** | `GET /api/orders` · `/:id/track` · `/:id/events` (SSE) · `POST /:id/cancel` · `GET/PATCH /api/notifications/*` |
| **AI Agent & MCP** | `POST /api/chat` (SSE) · `GET/DELETE /api/chat/conversations` · `POST/GET/DELETE /mcp` |
| **Taste DNA** | `GET/PUT /api/taste-dna` · `PATCH /adventure-mode` · `GET /recommendations` · `POST/DELETE /feedback` · `POST /reset` |
| **Food Quests** | `GET /api/quests` · `POST /generate` · `POST /budget-challenge` · `POST /:id/claim` · `GET /cuisines` |
| **Partner (`RESTAURANT`)** | `GET /api/partner/dashboard` · `PATCH /restaurant` · `GET/POST/PATCH/DELETE /dishes` · `GET/PATCH /orders` |
| **Admin (`ADMIN`)** | `GET /api/admin/overview` · `users` · `restaurants` · `/:id/owner` · `dishes` · `orders` · `insights` |

</details>

<details>
<summary><b>4. Scripts & Vercel production deploy</b></summary>

<br />

```bash
# Quality checks
pnpm --filter @twiggy-genie/api test:unit
pnpm --filter @twiggy-genie/api exec tsc --noEmit -p tsconfig.build.json --strict false --strictNullChecks false
pnpm --filter @twiggy-genie/web typecheck
pnpm --filter @twiggy-genie/web test
pnpm --filter @twiggy-genie/web lint

# Build & dataset tooling
pnpm build
pnpm db:generate
pnpm db:health
pnpm dataset:process
pnpm eval:validate

# Production deployment (2 Vercel projects)
npx vercel@latest link --project twiggy-genie-api --scope <team-scope> --yes
npx vercel@latest deploy --prod --yes

npx vercel@latest link --project twiggy-genie-web --scope <team-scope> --yes
npx vercel@latest deploy --prod --yes
```

</details>

---

## 📚 Documentation

| Guide | What's Inside |
| :--- | :--- |
| **[ARCHITECTURE.md](ARCHITECTURE.md)** | System topology, Mermaid diagrams, 33 Prisma models, RBAC & quest loop |
| **[docs/DATABASE.md](docs/DATABASE.md)** | Schema design, indexes, migrations, and query plans |
| **[docs/DATASET.md](docs/DATASET.md)** | Dataset origin, anomalies, SHA-256 checksums & injection notes |
| **[docs/MCP.md](docs/MCP.md)** | Streamable HTTP MCP transport and all 8 tool contracts |
| **[docs/AGENT.md](docs/AGENT.md)** | Gemini agent architecture, streaming & tool orchestration |
| **[docs/SECURITY.md](docs/SECURITY.md)** | Prompt-injection defense, output redaction & guardrails |
| **[docs/security/THREAT_MODEL.md](docs/security/THREAT_MODEL.md)** | Full STRIDE threat model & security audit |
| **[docs/design/DESIGN_SYSTEM.md](docs/design/DESIGN_SYSTEM.md)** | Editorial tokens, motion system & Swiggy/Zomato UX research |
| **[docs/deployment/PRODUCTION_DEPLOYMENT.md](docs/deployment/PRODUCTION_DEPLOYMENT.md)** | Vercel + Supabase runbooks, rollback & monitoring |

---

<div align="center">
  <a href="https://twiggy-genie-web-mu.vercel.app">
    <img src="https://img.shields.io/badge/Launch_Twiggy_Genie-1D4530?style=for-the-badge&logo=vercel&logoColor=white" alt="Launch Twiggy Genie" />
  </a>
  <br /><br />
  <!-- Animated Ocean Wave Footer -->
  <img src="docs/assets/footer-wave.svg" alt="Animated Twiggy Genie footer wave" width="100%" />
</div>
