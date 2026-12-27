"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Compass,
  Dna,
  Flame,
  MapPin,
  Sparkles,
  Target,
  Trophy,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";
import { RevealSection, TG_SPRING } from "@/components/animation/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { FoodImage } from "@/components/ui/food-image";
import { cn } from "@/lib/utils";

interface TasteDemoState {
  spice: number; // 0 mild -> 100 fiery
  savoury: number; // 0 sweet -> 100 savoury
  adventure: number; // 0 familiar -> 100 adventurous
  richness: number; // 0 light -> 100 rich
}

interface DemoQuestNode {
  id: string;
  title: string;
  shortLabel: string;
  category: string;
  xpPreview: string;
  badgePreview: string;
  objective: string;
  howItWorks: string[];
  sampleMeal: string;
  image: string;
  x: number; // SVG 0..500
  y: number; // SVG 0..320
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
}

const DEMO_QUESTS: DemoQuestNode[] = [
  {
    id: "regional-cuisine",
    title: "Explore a New Regional Cuisine",
    shortLabel: "New Cuisine",
    category: "Cuisine Explorer",
    xpPreview: "+120 XP (Demo)",
    badgePreview: "Cuisine Hopper",
    objective: "Try one dietary-safe dish from a cuisine you haven't ordered yet.",
    howItWorks: [
      "Genie scans your real order history to spot unexplored cuisines.",
      "Only dishes passing your diet and allergen rules appear.",
      "XP unlocks only after the order is verified as Delivered.",
    ],
    sampleMeal: "Sample: Coastal Malabar Curry Bowl",
    image: "/images/cuisine-seafood.jpg",
    x: 112,
    y: 88,
    icon: Compass,
  },
  {
    id: "budget-250",
    title: "Smart Meal Under ₹250",
    shortLabel: "Under ₹250",
    category: "Budget Challenge",
    xpPreview: "+100 XP (Demo)",
    badgePreview: "Smart Value Tactician",
    objective: "Enjoy a high-rated meal while keeping your verified total at or under ₹250.",
    howItWorks: [
      "Set any comfortable budget ceiling (₹150 – ₹5,000).",
      "Genie curates top-rated safe dishes at or below that cap.",
      "Value first — quests never encourage overspending.",
    ],
    sampleMeal: "Sample: Masala Chaat Platter",
    image: "/images/cuisine-street-food.jpg",
    x: 392,
    y: 84,
    icon: Wallet,
  },
  {
    id: "first-time-dish",
    title: "Try a Dish You've Never Ordered",
    shortLabel: "New Dish",
    category: "Daily Mission",
    xpPreview: "+80 XP (Demo)",
    badgePreview: "First Mission Complete",
    objective: "Step gently beyond your usual go-to plate using your Taste DNA match cues.",
    howItWorks: [
      "Taste DNA balances familiar flavour cues with novelty.",
      "Fresh missions rotate daily with transparent expiry times.",
      "Zero duplicate completion or fake reward claims.",
    ],
    sampleMeal: "Sample: Wok-Tossed Chilli Hakka Noodles",
    image: "/images/cuisine-chinese.jpg",
    x: 108,
    y: 238,
    icon: Sparkles,
  },
  {
    id: "new-kitchen",
    title: "Explore a New Restaurant Nearby",
    shortLabel: "New Kitchen",
    category: "Smart Discovery",
    xpPreview: "+110 XP (Demo)",
    badgePreview: "Taste Trailblazer",
    objective: "Discover an open, well-rated restaurant in your city you haven't tried before.",
    howItWorks: [
      "Genie filters open kitchens rated 4.0★+ in your area.",
      "Unexplored kitchens are prioritized over repeat spots.",
      "After delivery, your rating feeds back into Taste DNA.",
    ],
    sampleMeal: "Sample: Slow-Cooked Dum Biryani",
    image: "/images/editorial-biryani.jpg",
    x: 394,
    y: 238,
    icon: MapPin,
  },
];

const CYCLE_STEPS = [
  {
    step: "01",
    title: "Know Your Taste",
    desc: "Taste DNA captures your flavour balance, spice comfort, and cuisines.",
    icon: Dna,
  },
  {
    step: "02",
    title: "Discover New Possibilities",
    desc: "Genie spots safe cuisines, value meals, and kitchens you haven't tried.",
    icon: Compass,
  },
  {
    step: "03",
    title: "Complete Your Quest",
    desc: "Verified delivered orders earn real XP, streaks, and badges.",
    icon: Trophy,
  },
  {
    step: "04",
    title: "Evolve Your Taste",
    desc: "Feedback refines future picks so every mission feels sharper.",
    icon: Sparkles,
  },
];

function computeDemoIdentity(state: TasteDemoState) {
  const isSpicy = state.spice >= 62;
  const isSweet = state.savoury <= 38;
  const isAdventurous = state.adventure >= 60;
  const isRich = state.richness >= 60;

  if (isAdventurous && isSpicy) {
    return {
      title: "The Bold Explorer",
      reason: "High adventure and spice preferences point toward vibrant regional bowls and aromatic heat.",
      cuisines: ["Chettinad", "Hyderabadi", "Sichuan Wok"],
      examples: ["Spicy Gongura Bowl", "Chilli Garlic Noodles", "Pepper Roast Thali"],
      image: "/images/editorial-biryani.jpg",
      accentLabel: "Heat + Discovery",
    };
  }
  if (isSweet && !isSpicy) {
    return {
      title: "The Silken Indulger",
      reason: "Gentle warmth paired with sweet and balanced notes favours delicate desserts and comforting classics.",
      cuisines: ["Artisan Desserts", "Mughlai Mild", "Cafe Plates"],
      examples: ["Saffron Phirni Jar", "Malai Kofta Bowl", "Cardamom Kulfi"],
      image: "/images/cuisine-desserts.jpg",
      accentLabel: "Sweet + Comfort",
    };
  }
  if (isRich && !isAdventurous) {
    return {
      title: "The Heritage Connoisseur",
      reason: "You appreciate deep, slow-simmered flavours and beloved familiar classics over wild experiments.",
      cuisines: ["North Indian", "Awadhi", "Royal Tandoor"],
      examples: ["Dal Makhani Combo", "Butter Paneer Masala", "Garlic Naan Feast"],
      image: "/images/cuisine-north-indian.jpg",
      accentLabel: "Rich + Classic",
    };
  }
  if (isAdventurous && !isRich) {
    return {
      title: "The Curious Minimalist",
      reason: "Light, bright dishes and a high curiosity score open up tangy street classics and coastal plates.",
      cuisines: ["Coastal South", "Street Chaat", "Asian Fresh"],
      examples: ["Tangy Sev Puri", "Lime Herb Rice Bowl", "Crispy Dosa Roast"],
      image: "/images/cuisine-street-food.jpg",
      accentLabel: "Light + Curious",
    };
  }
  return {
    title: "The Balanced Voyager",
    reason: "Your equilibrium across heat, richness, and novelty lets Genie mix reliable favourites with fresh surprises.",
    cuisines: ["South Indian", "Pan-Asian", "Modern Indian"],
    examples: ["Pepper Paneer Bowl", "Hakka Veg Noodles", "Mini Thali Tasting"],
    image: "/images/cuisine-chinese.jpg",
    accentLabel: "Harmonic Blend",
  };
}

export function GenieExperienceShowcase() {
  const prefersReduced = useReducedMotion();
  const [activeExp, setActiveExp] = useState<"dna" | "quests">("dna");
  const [taste, setTaste] = useState<TasteDemoState>({
    spice: 72,
    savoury: 68,
    adventure: 74,
    richness: 55,
  });
  const [selectedQuestId, setSelectedQuestId] = useState<string>(DEMO_QUESTS[0]!.id);

  const identity = useMemo(() => computeDemoIdentity(taste), [taste]);
  const selectedQuest = useMemo(
    () => DEMO_QUESTS.find((q) => q.id === selectedQuestId) ?? DEMO_QUESTS[0]!,
    [selectedQuestId],
  );

  const dimensions = [
    { label: "Spice", value: taste.spice, x: 112, y: 74 },
    { label: "Savoury", value: taste.savoury, x: 388, y: 78 },
    { label: "Exploration", value: taste.adventure, x: 108, y: 246 },
    { label: "Richness", value: taste.richness, x: 392, y: 242 },
  ];

  return (
    <section
      id="genie-experience"
      aria-labelledby="genie-experience-heading"
      className="relative overflow-hidden border-y border-border bg-gradient-to-b from-surface via-background to-surface-muted/60 py-20 sm:py-28"
    >
      {/* Subtle editorial radial accent */}
      <div
        aria-hidden={true}
        className="pointer-events-none absolute top-0 left-1/2 h-[420px] w-[900px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(29,69,48,0.08),transparent_68%)]"
      />

      <div className="relative mx-auto max-w-[var(--tg-container-max)] px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <RevealSection className="mx-auto max-w-3xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary-soft px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
            The Genie Experience
          </div>
          <h2
            id="genie-experience-heading"
            className="mt-4 font-display text-3xl font-medium tracking-tight text-foreground sm:text-5xl"
          >
            Your Taste Has a Personality.{" "}
            <span className="italic text-primary">Your Next Meal Has a Mission.</span>
          </h2>
          <p className="mt-4 text-base text-muted-foreground sm:text-lg">
            Meet the intelligence behind every Twiggy experience.
          </p>

          {/* Experience Toggle */}
          <div
            role="tablist"
            aria-label="Choose interactive showcase experience"
            className="mx-auto mt-8 inline-flex rounded-full border border-border-strong bg-surface p-1.5 shadow-[var(--tg-shadow-sm)]"
          >
            {(
              [
                { id: "dna" as const, label: "Experience A · Taste DNA", icon: Dna },
                { id: "quests" as const, label: "Experience B · Food Quests", icon: Trophy },
              ]
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeExp === tab.id;
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setActiveExp(tab.id)}
                  className={cn(
                    "relative flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary",
                    active ? "text-primary-foreground" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  {active ? (
                    <motion.span
                      layoutId="genie-showcase-tab-pill"
                      transition={TG_SPRING}
                      className="absolute inset-0 rounded-full bg-primary shadow-[var(--tg-shadow-sm)]"
                      aria-hidden={true}
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" aria-hidden={true} />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Interactive demonstration preview — no account needed, no data saved, no real orders or XP awarded.
          </p>
        </RevealSection>

        {/* Interactive Stage */}
        <div className="mt-10 overflow-hidden rounded-3xl border border-border-strong bg-surface shadow-[var(--tg-shadow-lg)]">
          <AnimatePresence mode="wait">
            {activeExp === "dna" ? (
              <motion.div
                key="exp-dna"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="grid gap-0 lg:grid-cols-12"
              >
                {/* Animated Taste DNA Constellation */}
                <div className="relative flex flex-col justify-between bg-surface-ink p-6 text-[#FAF6F0] sm:p-8 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="accent">Live Preview · Anonymous</Badge>
                    <span className="text-xs text-[#FAF6F0]/70">{identity.accentLabel}</span>
                  </div>

                  {/* Layered Constellation SVG + Central Food Photo */}
                  <div className="relative mx-auto my-6 w-full max-w-[500px]">
                    <svg
                      viewBox="0 0 500 320"
                      className="h-auto w-full"
                      role="img"
                      aria-label={`Animated Taste DNA visualization for ${identity.title}`}
                    >
                      {/* Concentric flavour rings */}
                      <circle cx="250" cy="160" r="128" fill="none" stroke="rgba(255,248,238,0.08)" strokeDasharray="4 6" />
                      <circle cx="250" cy="160" r="92" fill="none" stroke="rgba(255,248,238,0.12)" />

                      {/* Animated flavour connection curves */}
                      {dimensions.map((dim) => (
                        <motion.path
                          key={dim.label}
                          d={`M 250 160 Q ${(250 + dim.x) / 2} ${(160 + dim.y) / 2 - 18} ${dim.x} ${dim.y}`}
                          fill="none"
                          stroke={dim.value >= 60 ? "#E07A3F" : "#7CB38F"}
                          strokeWidth={1.5 + (dim.value / 100) * 3}
                          strokeLinecap="round"
                          initial={false}
                          animate={{
                            strokeOpacity: 0.35 + (dim.value / 100) * 0.65,
                          }}
                          transition={{ duration: 0.35 }}
                        />
                      ))}

                      {/* Floating Dimension Nodes */}
                      {dimensions.map((dim) => {
                        const r = 20 + (dim.value / 100) * 14;
                        return (
                          <g key={`node-${dim.label}`}>
                            <motion.circle
                              cx={dim.x}
                              cy={dim.y}
                              initial={false}
                              animate={{ r }}
                              transition={{ type: "spring", stiffness: 260, damping: 24 }}
                              fill="rgba(255,248,238,0.10)"
                              stroke={dim.value >= 60 ? "#E07A3F" : "#8CC4A0"}
                              strokeWidth="2"
                            />
                            <text
                              x={dim.x}
                              y={dim.y - 3}
                              textAnchor="middle"
                              fill="#FFF8EE"
                              fontSize="11"
                              fontWeight="600"
                            >
                              {dim.label}
                            </text>
                            <text
                              x={dim.x}
                              y={dim.y + 12}
                              textAnchor="middle"
                              fill="rgba(255,248,238,0.75)"
                              fontSize="10"
                            >
                              {dim.value}%
                            </text>
                          </g>
                        );
                      })}
                    </svg>

                    {/* Central identity food preview */}
                    <div className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
                      <motion.div
                        key={identity.image}
                        initial={prefersReduced ? false : { scale: 0.9, opacity: 0.7 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={TG_SPRING}
                        className="relative h-28 w-28 overflow-hidden rounded-full border-4 border-[#FAF6F0]/85 shadow-2xl sm:h-32 sm:w-32"
                      >
                        <FoodImage
                          src={identity.image}
                          alt={identity.title}
                          fill
                          sizes="128px"
                          containerClassName="h-full w-full"
                          className="object-cover"
                        />
                      </motion.div>
                    </div>
                  </div>

                  {/* Generated Personality Card */}
                  <div className="rounded-2xl border border-[#FAF6F0]/15 bg-[#FAF6F0]/5 p-5">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#F2A06E]">
                      Your Taste Personality
                    </p>
                    <h3 className="mt-1 font-display text-2xl font-medium text-[#FAF6F0] sm:text-3xl">
                      {identity.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#FAF6F0]/80">
                      {identity.reason}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      {identity.cuisines.map((c) => (
                        <span
                          key={c}
                          className="rounded-full bg-[#FAF6F0]/10 px-3 py-1 text-xs font-medium text-[#FAF6F0]"
                        >
                          {c}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Controls & Examples */}
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
                  <div>
                    <h3 className="font-display text-2xl font-medium text-foreground">
                      Tune your flavour preview
                    </h3>
                    <p className="mt-1.5 text-sm text-muted-foreground">
                      Slide any dimension to see your taste constellation and sample dishes react instantly.
                    </p>

                    <div className="mt-6 space-y-5">
                      {(
                        [
                          { key: "spice", left: "Mild", right: "Spicy" },
                          { key: "savoury", left: "Sweet", right: "Savoury" },
                          { key: "adventure", left: "Familiar", right: "Adventurous" },
                          { key: "richness", left: "Light", right: "Rich" },
                        ] as const
                      ).map((ctrl) => (
                        <div key={ctrl.key}>
                          <div className="flex items-center justify-between text-xs font-semibold text-foreground">
                            <span>{ctrl.left}</span>
                            <span className="text-primary">{taste[ctrl.key]}</span>
                            <span>{ctrl.right}</span>
                          </div>
                          <input
                            type="range"
                            min={10}
                            max={100}
                            value={taste[ctrl.key]}
                            aria-label={`${ctrl.left} to ${ctrl.right}`}
                            onChange={(e) =>
                              setTaste((prev) => ({
                                ...prev,
                                [ctrl.key]: Number(e.target.value),
                              }))
                            }
                            className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-surface-muted accent-primary"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Sample Dish Previews */}
                    <div className="mt-7 border-t border-border pt-5">
                      <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Sample Example Directions
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {identity.examples.map((ex) => (
                          <span
                            key={ex}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface-muted px-3 py-1.5 text-xs font-medium text-foreground"
                          >
                            <UtensilsCrossed className="h-3 w-3 text-primary" aria-hidden={true} />
                            {ex}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="mt-8 flex flex-col gap-3">
                    <Link
                      href="/taste-dna"
                      className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full justify-center")}
                    >
                      Discover Your Taste DNA
                      <ArrowRight className="h-4 w-4" aria-hidden={true} />
                    </Link>
                    <p className="text-center text-[11px] text-muted-foreground">
                      Dietary & allergen rules always override Taste DNA in the live app.
                    </p>
                  </div>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="exp-quests"
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="grid gap-0 lg:grid-cols-12"
              >
                {/* Animated Mission Map */}
                <div className="relative bg-surface-ink p-6 text-[#FAF6F0] sm:p-8 lg:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge tone="accent">Demo Mission Map · Preview Only</Badge>
                    <span className="inline-flex items-center gap-1.5 text-xs text-[#FAF6F0]/80">
                      <Flame className="h-3.5 w-3.5 text-accent" aria-hidden={true} />
                      Select a mission node to inspect
                    </span>
                  </div>

                  <div className="relative mx-auto my-5 w-full max-w-[520px]">
                    <svg
                      viewBox="0 0 500 320"
                      className="h-auto w-full"
                      role="img"
                      aria-label="Interactive Genie Food Quests mission map preview"
                    >
                      {/* Animated dashed mission paths */}
                      {DEMO_QUESTS.map((q) => {
                        const active = q.id === selectedQuest.id;
                        return (
                          <g key={`path-${q.id}`}>
                            <path
                              d={`M 250 160 Q ${(250 + q.x) / 2} ${q.y} ${q.x} ${q.y}`}
                              fill="none"
                              stroke={active ? "#E07A3F" : "rgba(255,248,238,0.22)"}
                              strokeWidth={active ? 3.5 : 1.5}
                              strokeDasharray={active ? "8 6" : "4 6"}
                              strokeLinecap="round"
                            />
                            {active && !prefersReduced ? (
                              <motion.circle
                                r="5"
                                fill="#FFD5AE"
                                initial={{ cx: 250, cy: 160 }}
                                animate={{ cx: [250, q.x], cy: [160, q.y] }}
                                transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
                              />
                            ) : null}
                          </g>
                        );
                      })}

                      {/* Central Genie Quest Hub */}
                      <circle cx="250" cy="160" r="46" fill="rgba(29,69,48,0.85)" stroke="#E07A3F" strokeWidth="2.5" />
                      <circle cx="250" cy="160" r="56" fill="none" stroke="rgba(224,122,63,0.35)" strokeDasharray="3 5" />
                      <text x="250" y="156" textAnchor="middle" fill="#FFF8EE" fontSize="11" fontWeight="700">
                        GENIE
                      </text>
                      <text x="250" y="172" textAnchor="middle" fill="rgba(255,248,238,0.8)" fontSize="9.5">
                        QUEST HUB
                      </text>
                    </svg>

                    {/* Clickable Destination Buttons */}
                    {DEMO_QUESTS.map((q) => {
                      const Icon = q.icon;
                      const active = q.id === selectedQuest.id;
                      const leftPct = `${(q.x / 500) * 100}%`;
                      const topPct = `${(q.y / 320) * 100}%`;
                      return (
                        <button
                          key={q.id}
                          type="button"
                          onClick={() => setSelectedQuestId(q.id)}
                          aria-pressed={active}
                          style={{ left: leftPct, top: topPct }}
                          className={cn(
                            "absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center gap-1 rounded-2xl border px-3 py-2 text-center transition focus-visible:outline-2 focus-visible:outline-accent",
                            active
                              ? "scale-105 border-accent bg-[#FAF6F0] text-surface-ink shadow-xl"
                              : "border-[#FAF6F0]/25 bg-surface-ink/90 text-[#FAF6F0] hover:border-[#FAF6F0]/60",
                          )}
                        >
                          <Icon className={cn("h-4 w-4", active ? "text-accent" : "text-[#FAF6F0]/85")} aria-hidden={true} />
                          <span className="whitespace-nowrap text-[11px] font-semibold">
                            {q.shortLabel}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Demo XP Progression Bar */}
                  <div className="rounded-2xl border border-[#FAF6F0]/15 bg-[#FAF6F0]/5 p-4">
                    <div className="flex items-center justify-between text-xs font-medium text-[#FAF6F0]/85">
                      <span className="inline-flex items-center gap-1.5">
                        <Award className="h-4 w-4 text-accent" aria-hidden={true} />
                        Sample Progress Preview
                      </span>
                      <span>Level 2 · 320 / 500 XP (Demo)</span>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#FAF6F0]/15">
                      <motion.div
                        key={selectedQuest.id}
                        initial={{ width: "36%" }}
                        animate={{ width: "68%" }}
                        transition={{ duration: 0.55, ease: "easeOut" }}
                        className="h-full rounded-full bg-accent"
                      />
                    </div>
                  </div>
                </div>

                {/* Selected Mission Detail Drawer */}
                <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-5">
                  <div>
                    <div className="relative h-36 overflow-hidden rounded-2xl">
                      <FoodImage
                        src={selectedQuest.image}
                        alt={selectedQuest.title}
                        fill
                        sizes="(max-width: 1024px) 100vw, 40vw"
                        containerClassName="h-full w-full"
                        className="object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-surface-ink/75 via-transparent to-transparent" />
                      <div className="absolute bottom-3 left-3 flex flex-wrap items-center gap-2">
                        <Badge tone="accent">{selectedQuest.category}</Badge>
                        <span className="rounded-full bg-surface-ink/80 px-2.5 py-0.5 text-[11px] font-medium text-[#FAF6F0]">
                          {selectedQuest.xpPreview}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-5 font-display text-2xl font-medium text-foreground">
                      {selectedQuest.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                      {selectedQuest.objective}
                    </p>

                    <div className="mt-4 rounded-xl border border-border bg-surface-muted/60 p-3.5 text-xs">
                      <p className="font-semibold text-foreground">{selectedQuest.sampleMeal}</p>
                      <p className="mt-1 text-muted-foreground">
                        Unlockable badge preview: <strong>{selectedQuest.badgePreview}</strong>
                      </p>
                    </div>

                    <ul className="mt-4 space-y-2">
                      {selectedQuest.howItWorks.map((line) => (
                        <li key={line} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden={true} />
                          <span>{line}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 flex flex-col gap-3">
                    <Link
                      href="/quests"
                      className={cn(buttonVariants({ variant: "primary", size: "lg" }), "w-full justify-center")}
                    >
                      Start Your First Food Quest
                      <Target className="h-4 w-4" aria-hidden={true} />
                    </Link>
                    <p className="text-center text-[11px] text-muted-foreground">
                      Demonstration preview — live missions pull from real catalog menus after sign-in.
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Connected Storytelling Cycle */}
        <RevealSection className="mt-16">
          <div className="text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              A Learning Food Loop
            </p>
            <h3 className="mt-2 font-display text-2xl font-medium text-foreground sm:text-3xl">
              Know Your Taste → Discover → Complete Your Quest → Evolve
            </h3>
          </div>

          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {CYCLE_STEPS.map((item, idx) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="relative rounded-2xl border border-border bg-surface p-5 tg-card-interactive"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                      <Icon className="h-5 w-5" aria-hidden={true} />
                    </div>
                    <span className="font-mono text-xs font-semibold text-muted-foreground">
                      {item.step}
                    </span>
                  </div>
                  <h4 className="mt-4 font-display text-lg font-semibold text-foreground">
                    {item.title}
                  </h4>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {item.desc}
                  </p>
                  {idx < CYCLE_STEPS.length - 1 ? (
                    <ArrowRight
                      aria-hidden={true}
                      className="pointer-events-none absolute top-1/2 -right-3 z-10 hidden h-5 w-5 -translate-y-1/2 rounded-full border border-border bg-surface p-0.5 text-primary md:block"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </RevealSection>
      </div>
    </section>
  );
}
