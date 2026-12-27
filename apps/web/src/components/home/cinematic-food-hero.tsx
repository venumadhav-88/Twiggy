"use client";

import React, { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  ChevronDown,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { HeroSearchBar } from "@/components/home/hero-search-bar";
import { TG_EASE } from "@/components/animation/motion-primitives";
import { buttonVariants } from "@/components/ui/button-variants";
import { SUPPORTED_CITIES } from "@/lib/constants";
import { cn } from "@/lib/utils";

const HERO_SCENES = [
  {
    src: "/images/hero-table.jpg",
    alt: "Crisp South Indian masala dosa with chutneys and sambar",
    label: "South Indian Classics",
    caption: "Crispy masala dosa · Bengaluru & Chennai",
    origin: "55% 50%",
  },
  {
    src: "/images/editorial-biryani.jpg",
    alt: "Aromatic steaming vegetable biryani in a clay handi",
    label: "Slow-Cooked Biryani",
    caption: "Aromatic handi biryani · Hyderabad & Delhi",
    origin: "50% 45%",
  },
  {
    src: "/images/cuisine-north-indian.jpg",
    alt: "Rich North Indian paneer butter masala and garlic naan",
    label: "North Indian Feasts",
    caption: "Warm garlic naan & rich gravies · Delhi & Mumbai",
    origin: "48% 52%",
  },
  {
    src: "/images/cuisine-chinese.jpg",
    alt: "Glossy wok-tossed hakka noodles with peppers and scallions",
    label: "Wok-Tossed Chinese",
    caption: "Smoky chili-garlic noodles · Pune & Bengaluru",
    origin: "52% 48%",
  },
  {
    src: "/images/cuisine-seafood.jpg",
    alt: "Sizzling coastal Indian curry with crispy curry leaves and lime",
    label: "Coastal Seafood",
    caption: "Spiced coastal curries · Mumbai & Chennai",
    origin: "50% 50%",
  },
  {
    src: "/images/cuisine-street-food.jpg",
    alt: "Golden samosa chaat and dahi puri with mint and tamarind chutneys",
    label: "Bold Street Food",
    caption: "Crisp chaat & tangy chutneys · Across 6 cities",
    origin: "50% 50%",
  },
] as const;

const SCENE_DURATION_MS = 5200;

export function CinematicFoodHero() {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const reduced = useReducedMotion();
  const heroRef = useRef<HTMLElement>(null);

  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const bgParallaxY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 90]);
  const contentParallaxY = useTransform(scrollYProgress, [0, 1], [0, reduced ? 0 : 40]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.85], [1, reduced ? 1 : 0.2]);

  useEffect(() => {
    if (reduced || isPaused) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % HERO_SCENES.length);
    }, SCENE_DURATION_MS);
    return () => window.clearInterval(id);
  }, [reduced, isPaused]);

  const activeScene = HERO_SCENES[activeIdx] ?? HERO_SCENES[0];

  return (
    <section
      ref={heroRef}
      className="relative flex min-h-[calc(100svh-var(--tg-nav-height))] flex-col justify-between overflow-hidden bg-surface-ink text-white"
    >
      {/* Full-bleed Ken Burns zooming & crossfading food background */}
      <motion.div
        style={{ y: bgParallaxY }}
        className="pointer-events-none absolute inset-0"
        aria-hidden="true"
      >
        <AnimatePresence mode="sync" initial={false}>
          <motion.div
            key={activeScene.src}
            initial={reduced ? { opacity: 1 } : { opacity: 0, scale: 1.02 }}
            animate={
              reduced
                ? { opacity: 1, scale: 1 }
                : { opacity: 1, scale: 1.13 }
            }
            exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 1.16 }}
            transition={{
              opacity: { duration: 1.1, ease: TG_EASE },
              scale: { duration: SCENE_DURATION_MS / 1000 + 1.2, ease: "linear" },
            }}
            style={{ transformOrigin: activeScene.origin }}
            className="absolute inset-0"
          >
            <Image
              src={activeScene.src}
              alt={activeScene.alt}
              fill
              priority={activeIdx === 0}
              sizes="100vw"
              className="object-cover"
            />
          </motion.div>
        </AnimatePresence>

        {/* Cinematic dark forest-charcoal scrim for luxury legibility */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#0d1813]/82 via-[#0d1813]/62 to-[#0d1813]/92" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(20,32,26,0.22)_0%,rgba(10,18,14,0.72)_100%)]" />
      </motion.div>

      {/* Subtle floating culinary thumbnail vignettes on wide desktop */}
      <div
        className="pointer-events-none absolute inset-0 hidden xl:block"
        aria-hidden="true"
      >
        <motion.div
          initial={{ opacity: 0, x: -30, rotate: -6 }}
          animate={{ opacity: 0.92, x: 0, rotate: -6 }}
          transition={{ duration: 0.9, delay: 0.3, ease: TG_EASE }}
          className="tg-float-slow absolute top-[22%] left-[4%] h-28 w-28 overflow-hidden rounded-full border-2 border-white/30 shadow-2xl"
        >
          <Image
            src="/images/cuisine-desserts.jpg"
            alt=""
            width={140}
            height={140}
            className="h-full w-full object-cover"
          />
        </motion.div>
        <motion.div
          initial={{ opacity: 0, x: 30, rotate: 6 }}
          animate={{ opacity: 0.92, x: 0, rotate: 6 }}
          transition={{ duration: 0.9, delay: 0.45, ease: TG_EASE }}
          className="tg-float-slow-delayed absolute top-[26%] right-[4%] h-32 w-32 overflow-hidden rounded-full border-2 border-white/30 shadow-2xl"
        >
          <Image
            src="/images/cuisine-street-food.jpg"
            alt=""
            width={160}
            height={160}
            className="h-full w-full object-cover"
          />
        </motion.div>
      </div>

      {/* Center hero content */}
      <motion.div
        style={{ y: contentParallaxY, opacity: contentOpacity }}
        className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pt-12 pb-8 text-center sm:px-6 lg:pt-16"
      >
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: TG_EASE }}
          className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#ffd4b5] backdrop-blur-md"
        >
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Live Gemini Concierge · Remote MCP
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.1, ease: TG_EASE }}
          className="mt-6 font-display text-[clamp(2.9rem,6.5vw,5.4rem)] leading-[1.02] font-medium tracking-[-0.03em] text-white drop-shadow-sm"
        >
          Your cravings.
          <br />
          <span className="italic text-[#f7c59f]">Understood.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2, ease: TG_EASE }}
          className="mt-5 max-w-2xl text-base leading-relaxed text-white/85 sm:text-lg"
        >
          Explore 120 curated kitchens and 3,000 dishes across six Indian cities —
          filtered deterministically for your diet and allergens, powered by live AI.
        </motion.p>

        {/* Unified location + search bar right inside the cinematic hero */}
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.55, delay: 0.28, ease: TG_EASE }}
          className="w-full max-w-2xl text-left"
        >
          <HeroSearchBar />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.38, ease: TG_EASE }}
          className="mt-6 flex flex-wrap items-center justify-center gap-3"
        >
          <Link
            href="/chat"
            className={buttonVariants({ variant: "accent", size: "lg" })}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Order with Genie AI
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
          <Link
            href="/restaurants"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-white/35 bg-white/10 px-6 text-[15px] font-semibold text-white backdrop-blur-md transition hover:bg-white/20 active:scale-[0.985]"
          >
            Browse restaurants
          </Link>
        </motion.div>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.5 }}
          className="mt-7 flex flex-wrap items-center justify-center gap-2 text-xs text-white/80"
        >
          <span className="inline-flex items-center gap-1 font-semibold text-[#9ae6b4]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Serving:
          </span>
          {SUPPORTED_CITIES.map((city) => (
            <Link
              key={city}
              href={`/restaurants?city=${encodeURIComponent(city)}`}
              className="rounded-full border border-white/20 bg-white/5 px-3 py-1 backdrop-blur-xs transition hover:border-white/50 hover:bg-white/15 hover:text-white"
            >
              {city}
            </Link>
          ))}
        </motion.div>
      </motion.div>

      {/* Bottom scene switcher bar + scroll-down cue */}
      <div className="relative z-10 mx-auto flex w-full max-w-[var(--tg-container-max)] flex-wrap items-center justify-between gap-4 px-4 pb-6 sm:px-6 lg:px-8">
        {/* Live scene label + interactive dots */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Play food background animation" : "Pause food background animation"}
            className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white backdrop-blur-md transition hover:bg-white/20"
          >
            {isPaused ? (
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            )}
          </button>
          <div className="min-w-0">
            <AnimatePresence mode="wait">
              <motion.p
                key={activeScene.label}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.25 }}
                className="text-xs font-semibold text-white"
              >
                {activeScene.label}
                <span className="ml-2 hidden font-normal text-white/65 sm:inline">
                  {activeScene.caption}
                </span>
              </motion.p>
            </AnimatePresence>
            <div className="mt-1.5 flex items-center gap-1.5" role="tablist" aria-label="Background food scenes">
              {HERO_SCENES.map((scene, i) => {
                const active = i === activeIdx;
                return (
                  <button
                    key={scene.src}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`Show ${scene.label}`}
                    onClick={() => setActiveIdx(i)}
                    className={cn(
                      "h-1.5 rounded-full transition-all duration-300",
                      active ? "w-7 bg-[#f7c59f]" : "w-2 bg-white/35 hover:bg-white/60",
                    )}
                  />
                );
              })}
            </div>
          </div>
        </div>

        {/* Zomato-style Scroll down cue */}
        <a
          href="#categories"
          className="group inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/8 px-3.5 py-1.5 text-xs font-medium text-white/90 backdrop-blur-md transition hover:bg-white/15"
        >
          <span>Scroll to explore</span>
          <motion.span
            animate={reduced ? undefined : { y: [0, 4, 0] }}
            transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          </motion.span>
        </a>
      </div>
    </section>
  );
}
