# Twiggy Genie — Remote MCP Deployment

## 1. Serverless Stateless Architecture
- Original Phase 5 used an in-memory `McpSessionManager` (`Map` + `setInterval`), which is unsafe across stateless Vercel Function invocations.
- **Phase 13 refactor:** Added `MCP_STATELESS_MODE` in [env.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/config/env.ts) (defaults to `true` when `VERCEL=1`, configured explicitly to `"true"` on `twiggy-genie-api`).
- In stateless mode ([mcp-http-handler.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/mcp/server/mcp-http-handler.ts)):
  - Every `POST /mcp` authenticates the Bearer JWT **first** (`401` JSON-RPC `-32001` if missing/invalid/expired/inactive).
  - Creates a fresh per-request `McpServer` + `StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true })` bound to the verified `authUser` principal.
  - Cleans up `transport.close()` and `server.close()` on `reply.raw.on("close")`.
  - Authenticated `GET /mcp` and `DELETE /mcp` return `405 Method Not Allowed` (`Allow: POST`).
- **Local development / tests:** Stateful session mode remains preserved when `MCP_STATELESS_MODE` is unset/`false` (both stateful `mcp-protocol.test.ts` and stateless `serverless-phase13.test.ts` pass).

## 2. All Eight Mandatory MCP Tools
1. `search_restaurants`
2. `get_menu`
3. `add_to_cart`
4. `view_cart`
5. `preview_order`
6. `place_order`
7. `track_order`
8. `cancel_order`

## 3. Evaluation Token Compatibility
- `POST /api/eval/token` accepts `{ diet, allergens, city, budget? }` and returns `{ token }`.
- Pass `Authorization: Bearer <token>` directly to `POST https://<backend>/mcp` (no separate login or `Mcp-Session-Id` header needed in stateless mode).
