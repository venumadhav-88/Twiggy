"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { FoodImage } from "@/components/ui/food-image";
import { TG_EASE, TG_VIEWPORT } from "@/components/animation/motion-primitives";

const FOOD_CATEGORIES = [
  { label: "Biryani", href: "/discover?search=Biryani", src: "/images/editorial-biryani.jpg", tag: "Aromatic" },
  { label: "South Indian", href: "/restaurants?cuisine=South%20Indian", src: "/images/hero-table.jpg", tag: "Crispy" },
  { label: "North Indian", href: "/restaurants?cuisine=North%20Indian", src: "/images/cuisine-north-indian.jpg", tag: "Rich" },
  { label: "Chinese", href: "/restaurants?cuisine=Chinese", src: "/images/cuisine-chinese.jpg", tag: "Wok" },
  { label: "Street Food", href: "/restaurants?cuisine=Street%20Food", src: "/images/cuisine-street-food.jpg", tag: "Tangy" },
  { label: "Seafood", href: "/restaurants?cuisine=Seafood", src: "/images/cuisine-seafood.jpg", tag: "Coastal" },
  { label: "Desserts", href: "/restaurants?cuisine=Desserts", src: "/images/cuisine-desserts.jpg", tag: "Sweet" },
  { label: "Healthy", href: "/restaurants?cuisine=Healthy", src: "/images/pantry-ingredients.jpg", tag: "Fresh" },
  { label: "Dosa & Idli", href: "/discover?search=Dosa", src: "/images/hero-table.jpg", tag: "Classic" },
  { label: "Curries & Naan", href: "/discover?search=Paneer", src: "/images/cuisine-north-indian.jpg", tag: "Comfort" },
  { label: "Noodles", href: "/discover?search=Noodles", src: "/images/cuisine-chinese.jpg", tag: "Spicy" },
  { label: "Chaat", href: "/discover?search=Chaat", src: "/images/cuisine-street-food.jpg", tag: "Crunch" },
] as const;

/**
 * Swiggy-inspired circular food category carousel with ALL cuisines & cravings,
 * smooth arrow scroll controls, hover zoom + spring lift, and momentum touch swipe.
 */
export function SwiggyCategoryCarousel() {
  const scrollerRef = useRef<HTMLDivElement>(null);

  function scrollByDir(direction: -1 | 1) {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * Math.max(280, el.clientWidth * 0.65), behavior: "smooth" });
  }

  return (
    <section
      id="categories"
      className="border-b border-border bg-surface py-14 sm:py-16"
    >
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={TG_VIEWPORT}
            transition={{ duration: 0.4, ease: TG_EASE }}
          >
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              What&apos;s on your mind?
            </p>
            <h2 className="mt-1.5 font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              Explore every craving
            </h2>
          </motion.div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByDir(-1)}
              aria-label="Scroll categories left"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-foreground shadow-[var(--tg-shadow-xs)] transition hover:border-primary hover:bg-primary-soft hover:text-primary active:scale-95"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => scrollByDir(1)}
              aria-label="Scroll categories right"
              className="flex h-10 w-10 items-center justify-center rounded-full border border-border-strong bg-surface-elevated text-foreground shadow-[var(--tg-shadow-xs)] transition hover:border-primary hover:bg-primary-soft hover:text-primary active:scale-95"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
            <Link
              href="/discover"
              className="ml-2 hidden items-center gap-1 text-xs font-semibold text-primary hover:text-accent sm:inline-flex"
            >
              All
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Smooth horizontal circular dish strip */}
        <div
          ref={scrollerRef}
          className="no-scrollbar -mx-4 mt-8 flex snap-x snap-mandatory gap-5 overflow-x-auto px-4 pt-2 pb-4 sm:mx-0 sm:gap-7 sm:px-0"
        >
          {FOOD_CATEGORIES.map((cat, idx) => (
            <motion.div
              key={cat.label}
              initial={{ opacity: 0, y: 16, scale: 0.94 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={TG_VIEWPORT}
              transition={{
                duration: 0.35,
                delay: Math.min(idx * 0.04, 0.32),
                ease: TG_EASE,
              }}
              className="shrink-0 snap-start"
            >
              <Link
                href={cat.href}
                className="group flex w-24 flex-col items-center text-center sm:w-28"
              >
                <div className="relative rounded-full p-1 transition-transform duration-300 ease-out group-hover:-translate-y-1.5 group-active:scale-95">
                  <div className="absolute inset-0 rounded-full border-2 border-transparent bg-gradient-to-tr from-primary/0 via-accent/0 to-accent/0 transition-all duration-300 group-hover:border-accent/60 group-hover:shadow-[0_14px_28px_-8px_rgba(201,93,36,0.35)]" />
                  <FoodImage
                    src={cat.src}
                    alt={`${cat.label} editorial dish photography`}
                    width={160}
                    height={160}
                    zoomOnHover
                    containerClassName="h-22 w-22 rounded-full border-2 border-border shadow-[var(--tg-shadow-sm)] sm:h-26 sm:w-26"
                    className="h-full w-full object-cover"
                    sizes="120px"
                  />
                </div>
                <span className="mt-2.5 font-display text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                  {cat.label}
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wider text-subtle-foreground">
                  {cat.tag}
                </span>
              </Link>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
