# Twiggy Genie — Production Deployment Runbook

## 1. Prerequisites Already Completed
1. **Supabase PostgreSQL** (`twiggy-genie`, `nuewywxtckpktiaerlqz`, `ap-south-1`, PostgreSQL `17.12`):
   - `23/23` tables created, RLS enabled on `23/23`, `120` restaurants, `3,000` dishes, `40` evaluation intents, `0` orphan dishes, `8` prompt-injection descriptions preserved.
2. **Vercel Projects Created** (`venu's projects`, `team_UaYjItZ9yFV8W0SsH0bzaruv`, Hobby plan, Fluid Compute, `bom1` Mumbai):
   - Backend: `twiggy-genie-api` (`prj_tasjmydL1S1oUCRshqDcgnRKZhta`) — 13 non-sensitive env vars configured.
   - Frontend: `twiggy-genie-web` (`prj_01xGS4DorP95umpIKNmbyV2ydS0P`) — `NEXT_PUBLIC_API_URL` configured.
3. **Codebase Serverless Ready & Verified Locally:**
   - API unit tests: `12` files, `57/57` passed (including stateless `/mcp` + `CRON_SECRET` simulator tick).
   - Database unit tests: `6` files, `24/24` passed.
   - Web unit tests: `4` files, `18/18` passed.
   - ESLint: `0` errors, `0` warnings.

## 2. Final 3 Steps to Go Live (Requires User Credentials)
### Step 1 — Add Sensitive Env Vars in Vercel Dashboard
Open **Vercel → `twiggy-genie-api` → Settings → Environment Variables** and add as **Sensitive** (Production):
- `DATABASE_URL` (Supabase Transaction Pooler URL, port `6543`, `?pgbouncer=true&sslmode=require&connection_limit=5`)
- `DIRECT_URL` (Supabase Direct URL, port `5432`, `?sslmode=require`)
- `JWT_ACCESS_SECRET` (48 random bytes base64url)
- `JWT_REFRESH_SECRET` (different 48 random bytes base64url)
- `CRON_SECRET` (32 random bytes base64url)
- `GEMINI_API_KEY` (newly rotated key from Google AI Studio)

### Step 2 — Deploy Both Projects from Local Monorepo
This workspace is not yet connected to a GitHub repo, and deploying large source bundles + JPG assets via MCP tool args is impractical. Run from the repo root in PowerShell:
```powershell
npx vercel@latest login
npx vercel@latest link --project twiggy-genie-api --scope venus-projects-cb862cd4 --yes
npx vercel@latest deploy --prod --yes

# Switch link to frontend project and deploy:
npx vercel@latest link --project twiggy-genie-web --scope venus-projects-cb862cd4 --yes
npx vercel@latest deploy --prod --yes
```
*(Alternatively, initialize Git, push to a private GitHub repo, and connect both Vercel projects in the Dashboard to enable automatic CI/CD deploys.)*

### Step 3 — Verify & Align Exact URLs
If Vercel assigns domains other than `https://twiggy-genie-api.vercel.app` and `https://twiggy-genie-web.vercel.app`:
1. Update `CORS_ALLOWED_ORIGINS` and `MCP_SERVER_URL` on `twiggy-genie-api`.
2. Update `NEXT_PUBLIC_API_URL` on `twiggy-genie-web` and redeploy.
3. Run the smoke tests in [PRODUCTION_VERIFICATION.md](file:///c:/Users/venu/Projects/AccioJob/docs/deployment/PRODUCTION_VERIFICATION.md).
