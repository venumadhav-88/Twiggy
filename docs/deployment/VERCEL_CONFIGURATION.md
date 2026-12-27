# Twiggy Genie — Vercel Configuration

## 1. Team & Plan
- **Team:** `venu's projects` (`venus-projects-cb862cd4`, `team_UaYjItZ9yFV8W0SsH0bzaruv`)
- **Plan:** `hobby` (Fluid Compute Node.js `26.x`, 300s max duration, 2 GB / 1 vCPU fixed, single region, 4.5 MB body cap, 250 MB bundle cap).

## 2. Project 1 — Frontend (`twiggy-genie-web`)
- **Project ID:** `prj_01xGS4DorP95umpIKNmbyV2ydS0P`
- **Framework:** `nextjs`
- **Root Directory:** `apps/web`
- **Source Files Outside Root:** `true`
- **Region:** `bom1` (Mumbai)
- **Max Duration:** `300s`
- **SSO Protection:** `preview` (production public; previews protected)
- **Build Command:** `cd ../.. && pnpm --filter @twiggy-genie/web build`
- **Config File:** [apps/web/vercel.json](file:///c:/Users/venu/Projects/AccioJob/apps/web/vercel.json)

## 3. Project 2 — Backend + Remote MCP (`twiggy-genie-api`)
- **Project ID:** `prj_tasjmydL1S1oUCRshqDcgnRKZhta`
- **Framework:** `fastify`
- **Root Directory:** `apps/api`
- **Source Files Outside Root:** `true`
- **Region:** `bom1` (Mumbai — co-located with Supabase `ap-south-1`)
- **Max Duration:** `300s`
- **SSO Protection:** `preview` (production public for customer API, `/api/eval/token`, and remote `/mcp`)
- **Build Command:** `cd ../.. && pnpm --filter @twiggy-genie/database db:generate && pnpm --filter @twiggy-genie/database build && pnpm --filter @twiggy-genie/api build`
- **Serverless Entrypoint:** [apps/api/api/index.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/api/index.ts) (reuses warmed Fastify + Prisma instance across Fluid Compute invocations)
- **Config File:** [apps/api/vercel.json](file:///c:/Users/venu/Projects/AccioJob/apps/api/vercel.json)
