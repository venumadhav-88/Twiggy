# Twiggy Genie — Production Verification Checklist

> Run these checks after completing the manual Vercel deploy steps in [PRODUCTION_DEPLOYMENT.md](file:///c:/Users/venu/Projects/AccioJob/docs/deployment/PRODUCTION_DEPLOYMENT.md).

## 1. Already Verified (Live Supabase & Local Suite)
- [x] Supabase PostgreSQL `17.12` healthy (`nuewywxtckpktiaerlqz`, `ap-south-1`).
- [x] Exact row counts: `120` restaurants, `3,000` dishes, `40` evaluation intents, `3` `dataset_imports`, `0` orphan dishes, `6` cities, `8` prompt-injection descriptions preserved.
- [x] RLS enabled on `23/23` `public` tables; `0` ERROR/WARN security advisor lints.
- [x] API unit tests (`57/57`), DB unit tests (`24/24`), Web unit tests (`18/18`), ESLint (`0` errors / `0` warnings).
- [x] Stateless `/mcp` (all 8 tools + `401` unauth + `405` GET/DELETE) & `CRON_SECRET` simulator tick verified locally via Vitest.

## 2. Pending Post-Deploy Smoke Tests (Against Live Vercel URLs)
```powershell
$API = "https://twiggy-genie-api.vercel.app"
$WEB = "https://twiggy-genie-web.vercel.app"

# 1. Backend liveness & Supabase DB readiness
Invoke-RestMethod "$API/health"
Invoke-RestMethod "$API/api/health"

# 2. Frontend reachable
(Invoke-WebRequest $WEB -UseBasicParsing).StatusCode

# 3. Unauthorized /mcp rejected with 401
try { Invoke-WebRequest "$API/mcp" -Method POST -ContentType "application/json" -Body '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' } catch { $_.Exception.Response.StatusCode.value__ }

# 4. Eval token -> Stateless /mcp tools/list (all 8 mandatory tools)
$tok = (Invoke-RestMethod "$API/api/eval/token" -Method POST -ContentType "application/json" -Body '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru"}').token
Invoke-RestMethod "$API/mcp" -Method POST -Headers @{ Authorization = "Bearer $tok"; Accept = "application/json, text/event-stream" } -ContentType "application/json" -Body '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'

# 5. Simulator tick rejects unauth (401)
try { Invoke-WebRequest "$API/api/internal/simulator/tick" -Method POST } catch { $_.Exception.Response.StatusCode.value__ }
```
- [ ] Register a test user on `$WEB/register`, browse `/restaurants`, add safe dish to cart, preview order, place order, verify `/orders/[id]` and notification bell.
- [ ] Send a prompt in `$WEB/chat` (after adding rotated `GEMINI_API_KEY`) and verify real streaming Gemini + MCP tool cards.
