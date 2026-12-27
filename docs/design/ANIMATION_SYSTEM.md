# Twiggy Genie Animation & Interaction System

All motion primitives live in [`apps/web/src/components/animation/motion-primitives.tsx`](../../apps/web/src/components/animation/motion-primitives.tsx), built on **Framer Motion v12** (no additional animation libraries added) and wrapped globally in `<MotionConfig reducedMotion="user">` inside [`app-providers.tsx`](../../apps/web/src/providers/app-providers.tsx).

## 1. Design Principles
- **GPU-composited only:** Animate `transform` and `opacity` — never `width`, `height`, `top`, or `left` for continuous transitions.
- **Short & tactile:** UI transitions complete in `120ms–260ms`; scroll reveals complete in `340ms–400ms` so content is never delayed.
- **Zero hidden traps:** `TG_VIEWPORT` uses `{ once: true, amount: "some" }` so tall sections on mobile never stay stuck at `opacity: 0`.
- **Full reduced-motion respect:** Global CSS `@media (prefers-reduced-motion: reduce)` plus Framer Motion `<MotionConfig reducedMotion="user">` and `useReducedMotion()` checks disable nonessential movement automatically.

## 2. Shared Curves & Springs

| Constant / Token | Value | Use Case |
| --- | --- | --- |
| `TG_EASE` / `--tg-ease-out` | `[0.22, 1, 0.36, 1]` | Decelerated, confident entrances & route transitions |
| `TG_SPRING` | `stiffness: 420, damping: 32, mass: 0.8` | Floating cart bar, active bottom-nav indicator, tactile feedback |
| `--tg-dur-instant` | `120ms` | Press feedback |
| `--tg-dur-fast` | `180ms` | Card hovers, dropdowns, number swaps |
| `--tg-dur-base` | `260ms` | Route fades, drawer slide-overs |
| `--tg-dur-slow` | `420ms` | Scroll reveals |
| `--tg-dur-image` | `600ms` | Image fade-in and subtle zoom |

## 3. Interaction Catalog

1. **Page Navigation (`PageTransition` via `app/(application)/template.tsx`):** `opacity: 0 -> 1` and `y: 6px -> 0` over `220ms` on route navigation with zero layout shift.
2. **Hero Entrance & Parallax (`FadeIn` + `HeroParallaxFrame`):** Subtle GPU `useScroll` + `useTransform` vertical offset (`20px`) on the hero culinary frame, automatically zeroed under reduced motion.
3. **Scroll Reveals (`RevealSection`, `StaggerGrid`, `StaggerItem`):** Viewport-triggered progressive reveal with restrained `40ms–70ms` stagger across cuisine cards, restaurant grids, and trust pillars.
4. **Card & Button Micro-interactions:** `.tg-card-interactive` elevates cards `-2px` with warm shadow transition; buttons apply `active:scale-[0.985]` press feedback.
5. **Navigation Indicators (`layoutId`):** Shared-element underline on desktop `SiteHeader` (`tg-nav-underline`) and shared-element pill highlight on `MobileBottomNav` (`tg-bottom-nav-pill`).
6. **Shimmer Loading (`.tg-skeleton`):** Pure CSS `translateX` linear-gradient shimmer using GPU transforms (disabled under reduced motion).
7. **Image Reveal (`FoodImage`):** Shimmer placeholder → smooth opacity fade + `scale(1.015) -> 1` settle on load; hover zoom (`1.045`).
8. **Cart & Numeric Updates (`FloatingCartBar`, `AnimatedValue`):** Spring slide-up/down persistent cart bar and pop-transition numeric counters in header badge, dish stepper, and cart summary.
9. **Modals & Bottom-Sheet Drawers (`Dialog`, `Drawer`):** Smooth backdrop fade + spring/eased slide with Escape handling, scroll lock, and focus restoration.
10. **Order Tracking (`DeliveryProgressVisual`):** Smooth progress bar fill and subtle pulsing ring on the active stage (never shown on terminal `DELIVERED` or `CANCELLED` states).
