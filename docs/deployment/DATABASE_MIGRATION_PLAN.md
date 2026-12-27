# Twiggy Genie — MySQL 8.4 → Supabase PostgreSQL Migration Plan

## 1. Status
- **Completed & Verified** on Supabase project **`twiggy-genie`** (`nuewywxtckpktiaerlqz`, region **`ap-south-1`**, PostgreSQL **`17.12`**).
- Local MySQL 8.0.46 development database was **not modified or deleted**.
- Backup of the original MySQL Prisma schema is preserved at [schema.mysql.prisma](file:///c:/Users/venu/Projects/AccioJob/packages/database/prisma/schema.mysql.prisma).

## 2. Schema Mapping Summary
| MySQL 8.4 / Prisma | PostgreSQL 17 / Prisma | Reason |
| --- | --- | --- |
| `provider = "mysql"` | `provider = "postgresql"` + `directUrl = env("DIRECT_URL")` | Supports PgBouncer transaction pooler at runtime + direct migrations. |
| `@db.TinyInt` | `@db.SmallInt` | PostgreSQL has no `TINYINT`; `SMALLINT` is the smallest exact integer type. |
| `@db.DateTime(0)` | `@db.Timestamptz(3)` | Stores UTC-aware timestamps with millisecond precision. |
| `@db.Char(36)` / `@db.Char(64)` | `@db.VarChar(36)` / `@db.VarChar(64)` | Avoids Postgres blank-padding quirks and `uuid = text` parameter mismatch in raw `FOR UPDATE` SQL. |
| `Json` | `Json` (`JSONB` in Postgres) | Native binary JSON indexing and `@>` containment queries. |
| `Decimal(p, s)` | `Decimal(p, s)` | Exact monetary and coordinate precision preserved. |
| `BigInt @default(autoincrement())` | `BIGSERIAL` | Exact match for `dataset_imports.id`. |
| Native ENUMs (8) | Native PostgreSQL `ENUM` types (8) | `VegType`, `UserRole`, `Diet`, `AddressLabel`, `CartStatus`, `OrderStatus`, `ConversationRole`, `NotificationType`. |

## 3. Application Query Adaptations
- **Case-insensitive filtering:** PostgreSQL `contains`/`equals` are case-sensitive by default (unlike MySQL `utf8mb4_unicode_ci`). Updated:
  - [restaurant.repository.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/restaurants/restaurant.repository.ts) (`city`, `cuisine`, `search` → `mode: "insensitive"`).
  - [menu.repository.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/menus/menu.repository.ts) (`city`, `search` → `mode: "insensitive"`).
- **Row-level locking (`FOR UPDATE`):** Converted `tx.$executeRaw` to `tx.$queryRaw` for `SELECT ... FOR UPDATE` locks in:
  - [addresses.repository.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/addresses/addresses.repository.ts) (4 sites)
  - [cart.repository.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/cart/cart.repository.ts) (5 sites)
  - [order.repository.ts](file:///c:/Users/venu/Projects/AccioJob/apps/api/src/modules/orders/order.repository.ts) (4 sites)
- **Health inspection:** Updated [health.ts](file:///c:/Users/venu/Projects/AccioJob/packages/database/src/health.ts) to query PostgreSQL `version()`, `current_database()`, `current_setting('server_encoding')`, `current_setting('lc_collate')`, and `information_schema.tables WHERE table_schema = 'public'`.

## 4. Migration Artifacts & Verification
- Generated DDL saved to [migration.sql](file:///c:/Users/venu/Projects/AccioJob/packages/database/prisma/migrations-pg/20261225050000_init_postgresql/migration.sql) via `prisma migrate diff`.
- Applied to Supabase via `apply_migration`:
  1. `init_postgresql` (8 enums, 23 tables, all indexes & foreign keys)
  2. `enable_rls_default_deny` (RLS enabled + `REVOKE ALL FROM anon, authenticated` on all 23 `public` tables)
- Verified live row counts in Supabase:
  - `restaurants`: **120**
  - `dishes`: **3,000** (`0` orphan dishes)
  - `evaluation_intents`: **40**
  - `dataset_imports`: **3** (SHA-256 checksums recorded)
  - `rls_enabled_tables`: **23 / 23**
  - `distinct_cities`: **6**
  - `injection_descriptions_preserved`: **8**
