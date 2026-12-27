"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
import { TG_EASE } from "@/components/animation/motion-primitives";
import { buttonVariants } from "@/components/ui/button-variants";
import { FoodImage } from "@/components/ui/food-image";
import { cn } from "@/lib/utils";

const SHOWCASE_MODES = [
  {
    id: "discover",
    label: "Smart Search",
    prompt: "Find spicy vegetarian South Indian food under ₹300 in Bengaluru.",
    steps: ["search_restaurants", "get_menu"],
    summary:
      "Genie searches open Bengaluru kitchens, checks vegetarian dishes under ₹300, and surfaces matching spice levels.",
    image: "/images/hero-table.jpg",
  },
  {
    id: "safety",
    label: "Allergen Guard",
    prompt: "Browse biryani kitchens in Hyderabad without peanut allergens.",
    steps: ["search_restaurants", "get_menu"],
    summary:
      "Every dish's recorded allergen array is checked deterministically on the backend before Genie recommends or adds it.",
    image: "/images/editorial-biryani.jpg",
  },
  {
    id: "checkout",
    label: "Safe Checkout",
    prompt: "Show Jain-friendly dinners open right now in Mumbai and preview my cart.",
    steps: ["view_cart", "preview_order"],
    summary:
      "Genie prepares an itemized server-priced preview with a single-use confirmation ID — nothing is placed until you approve.",
    image: "/images/cuisine-north-indian.jpg",
  },
] as const;

export function InteractiveGenieShowcase() {
  const [selectedId, setSelectedId] = useState<(typeof SHOWCASE_MODES)[number]["id"]>("discover");
  const current =
    SHOWCASE_MODES.find((m) => m.id === selectedId) ?? SHOWCASE_MODES[0];

  return (
    <section className="border-b border-border bg-primary text-primary-foreground">
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Animated visual preview card */}
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 shadow-[var(--tg-shadow-lg)]">
              <div className="relative h-64 w-full sm:h-72">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={current.image}
                    initial={{ opacity: 0, scale: 1.05 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.98 }}
                    transition={{ duration: 0.4, ease: TG_EASE }}
                    className="absolute inset-0"
                  >
                    <FoodImage
                      src={current.image}
                      alt={`${current.label} editorial preview`}
                      width={800}
                      height={600}
                      containerClassName="h-full w-full"
                      className="h-full w-full object-cover"
                      sizes="(max-width: 1024px) 100vw, 40vw"
                    />
                  </motion.div>
                </AnimatePresence>
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0d1813]/90 via-[#0d1813]/30 to-transparent" />
                <div className="absolute right-4 bottom-4 left-4">
                  <div className="flex flex-wrap gap-1.5">
                    {current.steps.map((step) => (
                      <span
                        key={step}
                        className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-[#0d1813]/75 px-2.5 py-0.5 font-mono text-[10px] text-[#a7f3d0] backdrop-blur-md"
                      >
                        <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        {step}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
              <div className="p-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={current.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25, ease: TG_EASE }}
                  >
                    <p className="text-sm font-medium text-white">
                      &ldquo;{current.prompt}&rdquo;
                    </p>
                    <p className="mt-2 text-xs leading-relaxed text-primary-foreground/75">
                      {current.summary}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* Interactive mode switcher & CTA */}
          <div className="lg:col-span-7">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#f0b48d]">
              <span className="h-2 w-2 rounded-full bg-[#4ade80]" aria-hidden="true" />
              Live Gemini + Remote MCP
            </p>
            <h2 className="mt-3 font-display text-3xl leading-tight font-medium sm:text-4xl">
              An ordering concierge that listens before it acts.
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-primary-foreground/80 sm:text-base">
              Pick a workflow below to preview how Genie orchestrates real authenticated
              MCP tools — then jump straight into a live chat with one click.
            </p>

            {/* Animated underline/pill mode tabs */}
            <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="Genie capabilities">
              {SHOWCASE_MODES.map((mode) => {
                const active = mode.id === selectedId;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedId(mode.id)}
                    className={cn(
                      "relative rounded-full px-4 py-2 text-xs font-semibold transition",
                      active
                        ? "text-surface-ink"
                        : "border border-white/20 text-white/85 hover:bg-white/10",
                    )}
                  >
                    {active ? (
                      <motion.span
                        layoutId="tg-genie-mode-pill"
                        transition={{ type: "spring", stiffness: 450, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-[#f7c59f]"
                        aria-hidden="true"
                      />
                    ) : null}
                    <span className="relative z-10">{mode.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                href={`/chat?q=${encodeURIComponent(current.prompt)}`}
                className={buttonVariants({ variant: "accent", size: "lg" })}
              >
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Try this prompt live
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link
                href="/register"
                className="inline-flex h-12 items-center justify-center rounded-md border border-white/30 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                Set dietary preferences
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
