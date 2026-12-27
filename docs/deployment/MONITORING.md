# Twiggy Genie — Production Monitoring & Observability

## 1. Built-In Endpoints
- **Liveness:** `GET /health` → returns `{ status: "ok", service, mcpMode, mcpActiveSessions }`.
- **Database Readiness:** `GET /api/health` and `GET /health/ready` → checks live PostgreSQL connectivity, all `23` required tables, and row counts.
- **Runtime Metrics:** `GET /metrics` → bounded 500-sample latency percentiles (`avg`, `p50`, `p95`, `p99`), error counts, RSS/heap usage, and correlation IDs (`X-Request-Id`, `X-Correlation-Id`).

## 2. Vercel Platform Observability
- **Logs:** Vercel Dashboard → Project → **Logs** (filter by request ID, status `5xx`, or `security_event`). Sensitive headers (`authorization`, `cookie`, `set-cookie`) and body fields (`password`, `refreshToken`, `confirmationId`) are redacted by Fastify Pino logger.
- **Schedules:** Vercel Dashboard → `twiggy-genie-api` → **Schedules** → inspect `simulator-tick` execution history.
- **Serverless Caveat:** `GET /metrics` and `@fastify/rate-limit` counters are **per-instance** on Vercel Fluid Compute. For multi-instance shared rate limiting or long-term metrics aggregation, add Vercel Firewall WAF rules and/or Upstash Redis.

## 3. Supabase Monitoring
- **Database Health & Advisories:** Supabase Dashboard → **Database → Advisors** (or MCP `get_advisors` for `security`, `performance`, `health`).
- **Connection Pooling:** Monitor active PgBouncer connections on Transaction Pooler (port `6543`) under **Reports → Database**.
