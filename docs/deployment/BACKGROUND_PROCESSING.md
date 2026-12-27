# Twiggy Genie — Background Processing & Delivery Simulator

## 1. Serverless Constraint
- Permanent in-process `setInterval` loops do **not** run reliably on Vercel Functions because instances scale to zero and are stateless.
- On Vercel production, `ORDER_SIMULATOR_ENABLED="false"` disables the in-process timer while preserving the database-backed `simulator_next_transition_at` scheduling column and atomic conditional transitions.

## 2. Scheduled Endpoint
- **Route:** `POST /api/internal/simulator/tick` (in [order.routes.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/orders/order.routes.ts))
- **Authentication:** Requires `Authorization: Bearer <CRON_SECRET>` verified via `crypto.timingSafeEqual`. Returns `401` if `CRON_SECRET` is missing, malformed, or mismatched.
- **Behavior:** Calls `fastify.deliverySimulatorService.tick()` atomically along `PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED` (never advances `CANCELLED` or `DELIVERED` orders; prevents double-advancement via conditional atomic updates).

## 3. Vercel Schedule Configuration & Hobby Plan Limitation
Configured in [apps/api/vercel.json](file:///c:/Users/venu/Projects/AccioJob/apps/api/vercel.json):
```json
"schedules": {
  "simulator-tick": {
    "schedule": "*/15 * * * *",
    "path": "/api/internal/simulator/tick",
    "requestMethod": "POST"
  }
}
```
> **Important Hobby Plan Limitation:** On Vercel **Hobby**, the minimum cron frequency for Vercel Schedules is **every 15 minutes** with a fixed **15-minute jitter window**. (Pro/Enterprise supports `*/1 * * * *` with 1-minute jitter.) In addition, `path` targets are **not retried** on failure and require `CRON_SECRET`. For sub-minute simulated progression in demos/evaluations, trigger `POST /api/internal/simulator/tick` with `CRON_SECRET` or run locally with `ORDER_SIMULATOR_ENABLED="true"`.

## 4. Real-Time Tracking Note
- `OrderEventBus` SSE (`GET /api/orders/:orderId/events`) is in-process on a single Fluid Compute instance. Cross-instance fan-out is **not** shared on serverless; the frontend `/orders/[id]` view already includes an authenticated polling fallback (`GET /api/orders/:orderId/track`) to stay accurate after any transition.
