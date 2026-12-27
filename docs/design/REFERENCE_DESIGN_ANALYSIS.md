# Reference Design Analysis — Swiggy & Zomato

**Date:** 2026-12-27
**Method:** Live inspection of publicly accessible pages on `https://www.swiggy.com/` and `https://www.zomato.com/` (including `/vijayawada/delivery`) at desktop (`1440×900`) and mobile (`390×844`) viewports, plus pattern review. No proprietary assets, logos, or layouts were reproduced.

---

## 1. Swiggy (`https://www.swiggy.com/`)

### What works well
- **Immediate transactional utility on `/`**: Location selector, search input, and service entry points appear above the fold with zero login wall.
- **Split location + search bar**: Clear visual separation between delivery city/area and restaurant/dish query, with structured autocomplete results.
- **High-energy category discovery**: Two-row horizontal dish carousels (`Biryani`, `North Indian`, `Chinese`, `Noodles`, `Desserts`) shorten time-to-first-click.
- **High-contrast restaurant cards**: Full-bleed imagery with bottom dark scrim keeps restaurant name and solid green rating pill (`★ 4.4`) legible over varied food photos.

### Weaknesses observed
- **No sticky header on scroll**: Navigating back to search or account requires scrolling up.
- **High visual clutter on cards**: Stacking multiple offer pills, bank tags, and purple coupon lines competes with core decision metadata (cuisine, rating, price, open status).
- **Mobile reflow gaps at `390×844`**: Under a desktop UA at `390px` width, horizontal clipping occurred in the hero, inputs, and footer.

---

## 2. Zomato (`https://www.zomato.com/` & `/vijayawada/delivery`)

### What works well
- **Editorial brand storytelling on `/`**: Full-viewport food imagery, clean typography, and purposeful vertical pacing create a strong emotional impression.
- **Unified location + search pill in `/delivery`**: Combining location pin and search input inside one shadow-bordered pill with a vertical divider feels calmer and more cohesive than two detached boxes.
- **Sticky filter chip bar**: Keeping quick filters pinned while scrolling through listings preserves context without stealing vertical space.
- **Cleaner card hierarchy**: Placing restaurant title, rating badge, cuisine, price, and timing cleanly below the photo reduces overlay clutter.
- **Purposeful mobile adaptation**: `/` cleanly reflows at `390×844` with zero horizontal overflow and uses a sticky bottom action bar.

### Weaknesses observed
- **Extra hop to order**: `/` pushes app downloads and routes web browsing into `/<city>/delivery`.
- **Promotional distraction**: Heavy app-install banners interrupt browsing momentum on web.

---

## 3. Common High-Performing Patterns Adopted by Twiggy Genie

| Pattern | Source Principle | Twiggy Genie Implementation |
| --- | --- | --- |
| Unified location + search bar | Zomato `/delivery` pill + Swiggy immediate `/` utility | `HeroSearchBar` directly in the `/` hero with city dropdown + query input |
| Quick visual cuisine strip | Swiggy/Zomato category carousels | 6 cohesive editorial cuisine cards (`South Indian`, `North Indian`, `Biryani`, `Chinese`, `Desserts`, `Healthy`) |
| Clean photo-forward restaurant cards | Zomato metadata below image + Swiggy corner rating pill | `RestaurantCard` with reserved-ratio `FoodImage`, corner `Open`/`★` pills, and structured metadata below |
| Sticky contextual filter bars | Zomato sticky filter chips | Sticky city quick-chips on `/discover` and sticky menu filter bar on `/restaurants/[id]` |
| Morphing `Add` → `- 1 +` stepper | Swiggy/Zomato signature menu control | Spring-animated quantity stepper with `AnimatedValue` in `/restaurants/[id]` and `/cart` |
| Floating bottom cart bar | Swiggy/Zomato persistent cart summary | `FloatingCartBar` with spring slide-up/down and live subtotal |
| Purposeful mobile bottom nav + drawers | Mobile-first touch UX | Fixed 5-tab `MobileBottomNav` with `layoutId` pill + bottom-sheet `Drawer` for mobile filters |

---

## 4. How Twiggy Genie Differentiates

1. **Calm editorial palette instead of aggressive orange/red urgency**: Deep forest green (`#1a3a2f`), warm cream parchment (`#f8f4ec`), muted olive (`#4a5d3b`), and restrained terracotta/citrus accent (`#c95d24`).
2. **Trust-first dietary & allergen guardrails**: Server-enforced `VEG` / `JAIN` / `EGGETARIAN` / `NONVEG` compatibility and allergen exclusions surfaced calmly on every menu, cart, and chat screen.
3. **No fake promotions or urgency**: Zero fabricated discount ribbons, fake countdowns, or unverified courier claims; delivery simulation is explicitly labeled `Simulated progress`.
4. **Live AI concierge (`Gemini + Remote MCP`)**: Directly integrated into the hero and dedicated `/chat` workspace, completing search → menu → cart → preview → confirmation → tracking workflows with real tool activity pills.
5. **True responsive integrity**: Zero horizontal overflow across `390×844` mobile and `1440×900` desktop viewports.
