# Twiggy Genie — Production Environment Variables

> **Never commit real secret values or paste them into chat.** Add secrets as **Sensitive** in Vercel Dashboard.

## 1. Backend Project (`twiggy-genie-api`)

### Already Configured on Vercel (Non-Sensitive)
| Variable | Value | Target |
| --- | --- | --- |
| `NODE_ENV` | `production` | Production |
| `JWT_ISSUER` | `twiggy-genie` | Production |
| `JWT_AUDIENCE` | `twiggy-genie-api` | Production |
| `JWT_ACCESS_EXPIRES_IN` | `15m` | Production |
| `JWT_REFRESH_EXPIRES_IN` | `7d` | Production |
| `CORS_ALLOWED_ORIGINS` | `https://twiggy-genie-web.vercel.app` *(update if custom/assigned domain differs)* | Production |
| `COOKIE_SECURE` | `true` | Production |
| `COOKIE_SAME_SITE` | `none` | Production |
| `ENABLE_SWAGGER` | `false` | Production |
| `MCP_STATELESS_MODE` | `true` | Production |
| `ORDER_SIMULATOR_ENABLED` | `false` | Production |
| `GEMINI_MODEL` | `gemini-3.5-flash-lite` | Production |
| `MCP_SERVER_URL` | `https://twiggy-genie-api.vercel.app/mcp` *(update if assigned domain differs)* | Production |

### Must Be Added Manually as **Sensitive** in Vercel Dashboard
| Variable | Source / How to Generate |
| --- | --- |
| `DATABASE_URL` | Supabase Dashboard → Project `nuewywxtckpktiaerlqz` → Transaction Pooler (port `6543`, `?pgbouncer=true&sslmode=require&connection_limit=5`) |
| `DIRECT_URL` | Supabase Dashboard → Project `nuewywxtckpktiaerlqz` → Direct connection (port `5432`, `?sslmode=require`) |
| `JWT_ACCESS_SECRET` | `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"` |
| `JWT_REFRESH_SECRET` | Separate run of the command above (must differ from `JWT_ACCESS_SECRET`) |
| `CRON_SECRET` | `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"` |
| `GEMINI_API_KEY` | Rotate previous key in Google AI Studio and paste the new key here |

## 2. Frontend Project (`twiggy-genie-web`)
| Variable | Value | Type |
| --- | --- | --- |
| `NEXT_PUBLIC_API_URL` | `https://twiggy-genie-api.vercel.app` | Plain (already configured) |

**No database URLs, JWT secrets, `CRON_SECRET`, or `GEMINI_API_KEY` may ever be placed in `apps/web` or prefixed with `NEXT_PUBLIC_`.**
