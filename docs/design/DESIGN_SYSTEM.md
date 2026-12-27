# Twiggy Genie Design System

Centralized design tokens live in [`apps/web/src/styles/tokens.css`](../../apps/web/src/styles/tokens.css) and map to Tailwind CSS v4 theme utilities in [`apps/web/src/app/globals.css`](../../apps/web/src/app/globals.css).

## 1. Color Palette

| Role | Token | Hex | Usage |
| --- | --- | --- | --- |
| Primary | `--tg-primary` | `#1a3a2f` | Primary actions, active indicators, brand anchor |
| Primary Hover | `--tg-primary-hover` | `#132c23` | Hover state for primary buttons and floating cart |
| Primary Soft | `--tg-primary-soft` | `#e6eee9` | Active nav pill, rating badges, guardrail banners |
| Olive Secondary | `--tg-olive` | `#4a5d3b` | Editorial accents and dietary harmony |
| Accent (Terracotta/Citrus) | `--tg-accent` | `#c95d24` | CTAs, active cart count badge, eyebrow labels |
| Citrus Soft | `--tg-citrus-soft` | `#fdf2e3` | Warm highlight surfaces |
| Canvas Background | `--tg-bg` | `#f8f4ec` | Warm cream parchment global canvas |
| Surface | `--tg-surface` | `#fffdf9` | Cards, panels, modals, drawers |
| Surface Elevated | `--tg-surface-elevated` | `#ffffff` | Featured cards, search bar, overlays |
| Ink Surface | `--tg-surface-ink` | `#14201a` | Footer and dialog backdrops |
| Text Primary | `--tg-text` | `#1c201d` | Headings and primary copy |
| Text Secondary | `--tg-text-secondary` | `#50564f` | Descriptions and helper copy |
| Text Muted | `--tg-text-muted` | `#6b7269` | Captions, metadata, placeholders |
| Border / Strong | `--tg-border` / `--tg-border-strong` | `#ded7c9` / `#c5bcab` | Editorial hairlines and interactive boundaries |

### Semantic & Dietary Colors
- **Success / Veg:** `#1f6a44` (`--tg-success`, `--tg-veg`)
- **Jain:** `#4f6f1f` (`--tg-jain`)
- **Warning / Egg:** `#9a5b08` / `#a16207` (`--tg-warning`, `--tg-egg`)
- **Error / Non-Veg:** `#a62b2b` / `#9b2c2c` (`--tg-error`, `--tg-nonveg`)
- **Info:** `#23536b` (`--tg-info`)

## 2. Typography
- **Display Font:** `Fraunces` (`--font-fraunces`, `Georgia` serif fallback) — editorial warmth for hero headlines, section titles, restaurant names, and dish titles.
- **UI & Body Font:** `Plus Jakarta Sans` (`--font-plus-jakarta`) — high legibility for filters, metadata, forms, chat, and checkout breakdowns.
- **Numeric Prices:** `.tabular-price` (`font-variant-numeric: tabular-nums lining-nums`) prevents horizontal jitter as quantities and totals update.

## 3. Shape, Elevation & Spacing
- **Radii:** `--tg-radius-sm` (`6px`), `--tg-radius-md` (`10px`), `--tg-radius-lg` (`14px`), `--tg-radius-xl` (`20px`), `--tg-radius-2xl` (`24px`), `--tg-radius-full` (`9999px`).
- **Warm Shadows:** tinted with `#14201a` (deep forest charcoal) rather than harsh gray (`--tg-shadow-xs` through `--tg-shadow-lg` + `--tg-shadow-float` for the floating cart bar).
- **Layout:** `--tg-container-max: 1280px`, `--tg-nav-height: 72px`.

## 4. Core Components
- `FoodImage` ([`food-image.tsx`](../../apps/web/src/components/ui/food-image.tsx)): reserved aspect ratio, shimmer placeholder, smooth opacity fade-in, hover zoom, and graceful fallback icon.
- `RestaurantCard` ([`restaurant-card.tsx`](../../apps/web/src/components/restaurant/restaurant-card.tsx)): editorial cuisine banner with floating rating/open pills, untrusted description rendered strictly as plain text, tabular price band.
- `HeroSearchBar` ([`hero-search-bar.tsx`](../../apps/web/src/components/home/hero-search-bar.tsx)): unified city selector + search bar jumping directly to `/discover`.
- `FloatingCartBar` ([`floating-cart-bar.tsx`](../../apps/web/src/components/cart/floating-cart-bar.tsx)): spring-animated sticky bottom cart bar synced to `useCart()`.
- `Drawer` ([`drawer.tsx`](../../apps/web/src/components/ui/drawer.tsx)): accessible right-side or bottom-sheet drawer with focus restoration, Escape close, and scroll lock.
- Shimmer skeletons ([`states.tsx`](../../apps/web/src/components/feedback/states.tsx)): `Skeleton`, `RestaurantCardSkeleton`, `DishRowSkeleton`, `CartSkeleton`, `OrderTrackingSkeleton`.

## 5. Photography Note
All 6 bundled images in `apps/web/public/images/` (`hero-table.jpg`, `editorial-biryani.jpg`, `pantry-ingredients.jpg`, `cuisine-north-indian.jpg`, `cuisine-chinese.jpg`, `cuisine-desserts.jpg`) are cohesive warm-daylight **editorial cuisine illustrations** mapped via [`cuisine-media.ts`](../../apps/web/src/lib/cuisine-media.ts). UI copy explicitly notes they illustrate cuisine style rather than depicting a specific restaurant interior.
