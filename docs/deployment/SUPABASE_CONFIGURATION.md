# Twiggy Genie — Supabase Configuration

## 1. Live Project Details
- **Organization:** `venumadhav-88` (`vfcbcxyfgqhvpuhguwgj`)
- **Project Name:** `twiggy-genie`
- **Project Ref / ID:** `nuewywxtckpktiaerlqz`
- **Region:** `ap-south-1` (Mumbai — co-located with Vercel `bom1`)
- **Engine:** PostgreSQL `17.12` (GA)
- **API URL:** `https://nuewywxtckpktiaerlqz.supabase.co`
- **Database Host:** `db.nuewywxtckpktiaerlqz.supabase.co`
- **Status:** `ACTIVE_HEALTHY`

## 2. Security & RLS Posture
- All **23** tables in `public` have **Row-Level Security (RLS) enabled**.
- Direct `anon` and `authenticated` grants on all 23 tables were revoked (`REVOKE ALL FROM anon, authenticated`).
- **Why no client RLS policies?** All data access flows exclusively through the authenticated Fastify backend via Prisma (server-side owner connection). Supabase Data API clients (`anon`/`authenticated`) have default-deny access.
- `get_advisors(type: "security")` reported **0 ERROR / 0 WARN** lints (only the expected `INFO: rls_enabled_no_policy` notice for default-deny server-only tables).
- Never expose `service_role` keys or database passwords in `NEXT_PUBLIC_*` frontend variables.

## 3. Required Connection Strings (Set in Vercel Backend Project)
Retrieve from **Supabase Dashboard → Project Settings → Database → Connection string**:
- **`DATABASE_URL`** (Runtime — Transaction Pooler, port `6543`):
  ```text
  postgresql://postgres.nuewywxtckpktiaerlqz:<DB_PASSWORD>@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true&sslmode=require&connection_limit=5
  ```
- **`DIRECT_URL`** (Migrations — Direct connection, port `5432`):
  ```text
  postgresql://postgres:<DB_PASSWORD>@db.nuewywxtckpktiaerlqz.supabase.co:5432/postgres?sslmode=require
  ```

> **Action Required:** Replace `<DB_PASSWORD>` with your Supabase database password and add both variables as **Sensitive** environment variables in Vercel Project `twiggy-genie-api` (`prj_tasjmydL1S1oUCRshqDcgnRKZhta`).
