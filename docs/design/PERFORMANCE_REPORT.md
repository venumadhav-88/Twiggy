# Twiggy Genie — Performance & Bundle Report

**Deployment Verified:** `dpl_6jeHq4hnFTWcpDuU7q935CrK8AfC` (`https://twiggy-genie-web-mu.vercel.app`)
**Framework:** Next.js `15.5.31` (App Router, React 19, Tailwind CSS v4, Framer Motion v12)
**Build Region / Hosting:** Vercel (`bom1` Mumbai)

---

## 1. Real Production Bundle Sizes (from Vercel Linux Build Log)

```text
Route (app)                                 Size  First Load JS
┌ ƒ /                                    3.03 kB         171 kB
├ ○ /_not-found                            996 B         103 kB
├ ○ /addresses                           2.11 kB         181 kB
├ ○ /cart                                3.65 kB         175 kB
├ ○ /chat                                15.9 kB         194 kB
├ ○ /checkout                            5.93 kB         189 kB
├ ○ /discover                            7.83 kB         182 kB
├ ○ /icon.svg                                0 B            0 B
├ ○ /login                                  5 kB         179 kB
├ ○ /onboarding                           2.5 kB         165 kB
├ ○ /orders                              3.62 kB         125 kB
├ ƒ /orders/[id]                         8.04 kB         172 kB
├ ○ /profile                             2.46 kB         168 kB
├ ○ /register                            5.42 kB         179 kB
├ ○ /restaurants                           123 B         102 kB
└ ƒ /restaurants/[id]                    7.77 kB         185 kB
+ First Load JS shared by all             102 kB
  ├ chunks/3e0290ac-5d98d8e7ad7e6397.js  54.2 kB
  ├ chunks/427-7d22de1c046c65d2.js         46 kB
  └ other shared chunks (total)          1.93 kB
```

- **Shared JS baseline vs. after redesign:** **`102 kB` → `102 kB`** (0 kB shared regression — no new animation or UI libraries introduced).

---

## 2. Optimizations Applied

- **GPU-composited animations only:** All transitions, shimmer skeletons (`.tg-skeleton`), hover zooms, drawers, and hero parallax animate `transform` and `opacity` — never layout properties (`width`, `height`, `top`, `left`).
- **Reserved image dimensions (CLS prevention):** Every `FoodImage` specifies explicit `aspect-*` containers (`aspect-[4/5]`, `aspect-[4/3]`, `aspect-[16/9]`, `aspect-[21/8]`) and `width`/`height`, reserving layout space before images load.
- **Responsive Next.js Image delivery:** `images.formats: ["image/avif", "image/webp"]` with accurate `sizes` attributes; hero image sets `priority` for LCP.
- **Lazy scroll triggers:** `RevealSection` and `StaggerGrid` use `viewport={{ once: true, amount: "some" }}` (IntersectionObserver-based, no continuous scroll listeners for reveals).
- **Passive scroll state:** Header scroll shadow listener uses `{ passive: true }`.
- **Reduced motion:** `<MotionConfig reducedMotion="user">`, `useReducedMotion()` in `PageTransition` and `HeroParallaxFrame`, and global CSS `@media (prefers-reduced-motion: reduce)` disable nonessential motion cleanly.
- **Font loading:** `next/font/google` (`Fraunces`, `Plus Jakarta Sans`) with `display: "swap"` prevents invisible text flashes.

---

## 3. Asset & Route Health (Live HTTPS)

| Asset / Route | HTTP Status | Content-Type |
| --- | --- | --- |
| `/` | `200` | `text/html; charset=utf-8` |
| `/discover` | `200` | `text/html; charset=utf-8` |
| `/restaurants/R001` | `200` | `text/html; charset=utf-8` |
| `/images/hero-table.jpg` | `200` | `image/jpeg` |
| `/images/editorial-biryani.jpg` | `200` | `image/jpeg` |
| `/images/pantry-ingredients.jpg` | `200` | `image/jpeg` |
| `/images/cuisine-north-indian.jpg` | `200` | `image/jpeg` |
| `/images/cuisine-chinese.jpg` | `200` | `image/jpeg` |
| `/images/cuisine-desserts.jpg` | `200` | `image/jpeg` |

---

## 4. Limitations / Follow-Up Benchmarks
- Automated Lighthouse CLI lab scores (`LCP`, `INP`, `CLS` numeric scores) were not executed inside this environment; live browser verification checks visual integrity, image loading (`naturalWidth > 0`), overflow, and console errors.
- Source JPEG files in `apps/web/public/images/` are ~700–830 KB each; Next.js Image Optimization automatically serves smaller AVIF/WebP variants in production. Re-encoding source JPEGs to ~150–250 KB could further reduce repo size if desired.
