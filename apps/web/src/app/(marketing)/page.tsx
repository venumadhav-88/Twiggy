import React from "react";
import {
  CheckCircle2,
  ReceiptIndianRupee,
  ShieldCheck,
  UtensilsCrossed,
} from "lucide-react";
import {
  RevealSection,
  StaggerGrid,
  StaggerItem,
} from "@/components/animation/motion-primitives";
import { CinematicFoodHero } from "@/components/home/cinematic-food-hero";
import { CulinaryMarquee } from "@/components/home/culinary-marquee";
import { FloatingStatsBand } from "@/components/home/floating-stats-band";
import { InteractiveGenieShowcase } from "@/components/home/interactive-genie-showcase";
import { SwiggyCategoryCarousel } from "@/components/home/swiggy-category-carousel";
import { LiveRestaurantShowcase } from "@/components/restaurant/live-showcase";
import { GenieExperienceShowcase } from "@/components/home/genie-experience-showcase";
import { FoodImage } from "@/components/ui/food-image";

export const dynamic = "force-dynamic";

const HOW_IT_WORKS = [
  {
    num: "01",
    title: "Tell Genie what you feel like eating",
    body: "Describe a cuisine, city, spice level, or budget in plain language — or browse curated menus directly with dietary filters.",
  },
  {
    num: "02",
    title: "Discover suitable restaurants and dishes",
    body: "Every listing comes directly from our live catalog. Server-side rules filter by your saved diet and recorded allergen exclusions.",
  },
  {
    num: "03",
    title: "Preview and confirm your order",
    body: "Review itemized decimal pricing, delivery address, and a time-limited confirmation before anything is placed.",
  },
];

const SAFETY_PILLARS = [
  {
    icon: UtensilsCrossed,
    title: "Dietary-aware discovery",
    body: "Dedicated support for Vegetarian, Jain, Eggetarian, and Non-Vegetarian profiles enforced in backend cart and checkout checks.",
  },
  {
    icon: ShieldCheck,
    title: "Allergen-aware filtering",
    body: "Recorded menu allergens are compared against your profile on every cart addition and preview. Missing metadata is never marked safe.",
  },
  {
    icon: ReceiptIndianRupee,
    title: "Transparent pricing",
    body: "Prices and subtotals are computed on the server using exact integer currency arithmetic with no fabricated fees.",
  },
  {
    icon: CheckCircle2,
    title: "Confirmation-based ordering",
    body: "Orders require an explicit, single-use confirmation ID — and a separate approval step for totals above ₹2,000.",
  },
];

export default function LandingPage() {
  return (
    <div className="canvas-editorial">
      {/* Zomato-inspired full-viewport Ken Burns zooming & crossfading food hero */}
      <CinematicFoodHero />

      {/* Silky infinite culinary & cities marquee */}
      <CulinaryMarquee />

      {/* Swiggy-inspired circular food category carousel with ALL cuisines & cravings */}
      <SwiggyCategoryCarousel />

      {/* Animated live dataset count-up stats band */}
      <FloatingStatsBand />

      {/* Signature Interactive Showcase: Taste DNA + Genie Food Quests */}
      <GenieExperienceShowcase />

      {/* Live Restaurant Showcase (Server-Fetched from Real API) */}
      <LiveRestaurantShowcase />

      {/* Interactive Tabbed Gemini + Remote MCP Showcase */}
      <InteractiveGenieShowcase />

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-b border-border bg-surface/85 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-[var(--tg-container-max)] px-4 sm:px-6 lg:px-8">
          <RevealSection>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              How It Works
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              From a quiet craving to a confirmed order
            </h2>
          </RevealSection>

          <StaggerGrid className="mt-10 grid gap-6 md:grid-cols-3" stagger={0.07}>
            {HOW_IT_WORKS.map((step) => (
              <StaggerItem
                key={step.num}
                className="rounded-2xl border border-border bg-surface-elevated p-6 tg-card-interactive"
              >
                <span className="font-display text-4xl font-normal text-primary/35 tabular-price">
                  {step.num}
                </span>
                <h3 className="mt-4 font-display text-xl font-medium text-foreground">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                  {step.body}
                </p>
              </StaggerItem>
            ))}
          </StaggerGrid>
        </div>
      </section>

      {/* Trust & Safety */}
      <section
        id="safety"
        className="mx-auto max-w-[var(--tg-container-max)] px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
      >
        <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
          <RevealSection className="lg:col-span-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              Trust & Safety
            </p>
            <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              Guardrails live in code, not just promises
            </h2>
          </RevealSection>
          <RevealSection delay={0.06} className="lg:col-span-6">
            <p className="text-sm leading-relaxed text-muted-foreground">
              Dietary and allergen decisions are computed deterministically against your
              saved profile and recorded menu metadata. Please verify severe allergies
              directly with the restaurant — Twiggy Genie does not provide medical safety
              guarantees.
            </p>
          </RevealSection>
        </div>

        <RevealSection className="mt-9 overflow-hidden rounded-2xl border border-border shadow-[var(--tg-shadow-sm)]">
          <FoodImage
            src="/images/pantry-ingredients.jpg"
            alt="Overhead arrangement of whole green cardamom, saffron, star anise, curry leaves, lime, Kashmiri chilies, and basmati rice"
            width={1400}
            height={788}
            containerClassName="h-56 w-full sm:h-72"
            className="h-full w-full object-cover"
            sizes="(max-width: 1280px) 100vw, 1280px"
          />
        </RevealSection>

        <StaggerGrid className="mt-9 grid gap-5 sm:grid-cols-2 lg:grid-cols-4" stagger={0.06}>
          {SAFETY_PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <StaggerItem key={pillar.title}>
                <div className="h-full rounded-2xl border border-border bg-surface p-5 tg-card-interactive">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 font-display text-lg font-medium text-foreground">
                    {pillar.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {pillar.body}
                  </p>
                </div>
              </StaggerItem>
            );
          })}
        </StaggerGrid>
      </section>
    </div>
  );
}
