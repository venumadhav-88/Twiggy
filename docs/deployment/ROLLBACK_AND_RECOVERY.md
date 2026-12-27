# Twiggy Genie — Rollback and Recovery Plan

## 1. Vercel Application Rollback
- In **Vercel Dashboard → Project → Deployments**, select the previous known-good production deployment and click **Instant Rollback** (zero rebuild wait).
- Both `twiggy-genie-api` and `twiggy-genie-web` roll back independently.

## 2. Database Recovery (Supabase PostgreSQL)
- **Schema backup:** Original MySQL schema preserved at [schema.mysql.prisma](file:///c:/Users/venu/Projects/AccioJob/packages/database/prisma/schema.mysql.prisma); PostgreSQL DDL at [migration.sql](file:///c:/Users/venu/Projects/AccioJob/packages/database/prisma/migrations-pg/20261225050000_init_postgresql/migration.sql).
- **Dataset recovery:** All catalog and evaluation data (`120` restaurants, `3,000` dishes, `40` intents) is deterministically re-seedable from [datasets/original/](file:///c:/Users/venu/Projects/AccioJob/datasets/original/) and [datasets/processed/](file:///c:/Users/venu/Projects/AccioJob/datasets/processed/) using `ON CONFLICT (id) DO UPDATE`.
- **Supabase backups:** Enable/verify scheduled backups in Supabase Dashboard → Database → Backups.

## 3. Security Incident Actions
- **Compromised JWT secret:** Rotate `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` in Vercel Dashboard and redeploy `twiggy-genie-api` (immediately invalidates all issued tokens).
- **Compromised `GEMINI_API_KEY`:** Revoke in Google AI Studio, issue a replacement key, update `GEMINI_API_KEY` on `twiggy-genie-api`, and redeploy.
- **Compromised `CRON_SECRET`:** Rotate in Vercel Dashboard and redeploy `twiggy-genie-api`.
