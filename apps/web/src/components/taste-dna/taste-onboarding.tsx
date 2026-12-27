"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Check, SkipForward, Sparkles } from "lucide-react";
import { TG_EASE } from "@/components/animation/motion-primitives";
import { Button } from "@/components/ui/button";
import { FoodImage } from "@/components/ui/food-image";
import { getCuisineMedia } from "@/lib/cuisine-media";
import { SUPPORTED_CUISINES } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type {
  AdventureMode,
  TasteDnaUpdatePayload,
  TraditionPreference,
} from "@/types/taste-dna";

const CATEGORY_OPTIONS = [
  "Biryani",
  "Dosa",
  "Idli",
  "Paneer",
  "Noodles",
  "Chaat",
  "Curry",
  "Desserts",
];

const DISLIKE_OPTIONS = [
  "mushroom",
  "soy",
  "ginger",
  "garlic",
  "onion",
  "coconut",
  "sesame",
  "chili",
];

const STEPS = [
  { id: "cuisines", title: "Which cuisines do you love?" },
  { id: "flavours", title: "How do you like your flavours?" },
  { id: "style", title: "Traditional or experimental?" },
  { id: "adventure", title: "Set your Adventure Dial" },
] as const;

export function TasteOnboarding({
  initial,
  isSaving,
  onComplete,
  onSkipAll,
}: {
  initial?: TasteDnaUpdatePayload;
  isSaving: boolean;
  onComplete: (payload: TasteDnaUpdatePayload) => void;
  onSkipAll: () => void;
}) {
  const [step, setStep] = useState(0);
  const [selectedCuisines, setSelectedCuisines] = useState<string[]>(
    initial?.cuisines?.map((c) => c.cuisine) ?? [],
  );
  const [spice, setSpice] = useState<number>(initial?.spicePreference ?? 3);
  const [sweet, setSweet] = useState<number>(initial?.sweetnessPreference ?? 2);
  const [tangy, setTangy] = useState<number>(initial?.tanginessPreference ?? 3);
  const [savoury, setSavoury] = useState<number>(initial?.savouryPreference ?? 4);
  const [creamy, setCreamy] = useState<number>(initial?.creaminessPreference ?? 3);
  const [tradition, setTradition] = useState<TraditionPreference | null>(
    initial?.traditionPreference ?? "BALANCED",
  );
  const [categories, setCategories] = useState<string[]>(
    initial?.favouriteCategories ?? [],
  );
  const [dislikes, setDislikes] = useState<string[]>(
    initial?.dislikedIngredients ?? [],
  );
  const [adventureMode, setAdventureMode] = useState<AdventureMode>(
    initial?.adventureMode ?? "BALANCED",
  );

  function toggleItem(list: string[], value: string, setter: (next: string[]) => void) {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  }

  function finish() {
    onComplete({
      onboardingCompleted: true,
      cuisines: selectedCuisines.map((c) => ({ cuisine: c, score: 88 })),
      spicePreference: spice,
      sweetnessPreference: sweet,
      tanginessPreference: tangy,
      savouryPreference: savoury,
      creaminessPreference: creamy,
      traditionPreference: tradition,
      favouriteCategories: categories,
      dislikedIngredients: dislikes,
      adventureMode,
      explorationLevel:
        adventureMode === "COMFORT" ? 25 : adventureMode === "EXPLORER" ? 85 : 50,
    });
  }

  return (
    <div className="mx-auto max-w-3xl rounded-2xl border border-border-strong bg-surface p-6 shadow-[var(--tg-shadow-md)] sm:p-8">
      {/* Progress indicator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">
          <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          Taste DNA · Step {step + 1} of {STEPS.length}
        </span>
        <button
          type="button"
          onClick={onSkipAll}
          className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
        >
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          Skip for now
        </button>
      </div>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-secondary">
        <motion.div
          initial={false}
          animate={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
          transition={{ duration: 0.35, ease: TG_EASE }}
          className="h-full rounded-full bg-primary"
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={step}
          initial={{ opacity: 0, x: 18 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -18 }}
          transition={{ duration: 0.24, ease: TG_EASE }}
          className="mt-6"
        >
          <h2 className="font-display text-2xl font-medium text-foreground sm:text-3xl">
            {STEPS[step]?.title}
          </h2>

          {step === 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {SUPPORTED_CUISINES.map((cuisine) => {
                const selected = selectedCuisines.includes(cuisine);
                const media = getCuisineMedia(cuisine);
                return (
                  <button
                    key={cuisine}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleItem(selectedCuisines, cuisine, setSelectedCuisines)}
                    className={cn(
                      "group relative overflow-hidden rounded-xl border-2 text-left transition active:scale-[0.97]",
                      selected
                        ? "border-primary shadow-[var(--tg-shadow-sm)]"
                        : "border-border hover:border-border-strong",
                    )}
                  >
                    <FoodImage
                      src={media.src}
                      alt={media.alt}
                      width={240}
                      height={160}
                      zoomOnHover
                      containerClassName="aspect-[4/3] w-full"
                      className="h-full w-full object-cover"
                      sizes="180px"
                    />
                    <div className="flex items-center justify-between bg-surface p-2.5">
                      <span className="text-xs font-semibold text-foreground">{cuisine}</span>
                      {selected ? (
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-primary text-primary-foreground">
                          <Check className="h-2.5 w-2.5" aria-hidden="true" />
                        </span>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : null}

          {step === 1 ? (
            <div className="mt-6 space-y-5">
              {[
                { label: "Spice heat", value: spice, set: setSpice, low: "Mild", high: "Fiery" },
                { label: "Sweetness", value: sweet, set: setSweet, low: "Low", high: "Rich" },
                { label: "Tanginess", value: tangy, set: setTangy, low: "Subtle", high: "Zesty" },
                { label: "Savoury depth", value: savoury, set: setSavoury, low: "Light", high: "Bold" },
                { label: "Creaminess", value: creamy, set: setCreamy, low: "Crisp", high: "Silky" },
              ].map((slider) => (
                <div key={slider.label}>
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-semibold text-foreground">{slider.label}</span>
                    <span className="font-mono text-xs font-bold text-primary tabular-price">
                      {slider.value}/5
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={5}
                    step={1}
                    value={slider.value}
                    onChange={(e) => slider.set(Number(e.target.value))}
                    className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-lg bg-secondary accent-primary"
                  />
                  <div className="mt-1 flex justify-between text-[11px] text-subtle-foreground">
                    <span>{slider.low}</span>
                    <span>{slider.high}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : null}

          {step === 2 ? (
            <div className="mt-5 space-y-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Dining style
                </p>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "TRADITIONAL", label: "Traditional" },
                      { id: "BALANCED", label: "Balanced" },
                      { id: "EXPERIMENTAL", label: "Experimental" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      aria-pressed={tradition === opt.id}
                      onClick={() => setTradition(opt.id)}
                      className={cn(
                        "rounded-xl border px-3 py-3 text-sm font-semibold transition",
                        tradition === opt.id
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border-strong bg-background text-foreground hover:bg-surface-muted",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Favourite food categories
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {CATEGORY_OPTIONS.map((cat) => {
                    const active = categories.includes(cat);
                    return (
                      <button
                        key={cat}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleItem(categories, cat, setCategories)}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                          active
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-border-strong bg-background text-foreground hover:bg-surface-muted",
                        )}
                      >
                        {cat}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Ingredients you dislike (optional preference, separate from medical allergies)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {DISLIKE_OPTIONS.map((ing) => {
                    const active = dislikes.includes(ing);
                    return (
                      <button
                        key={ing}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleItem(dislikes, ing, setDislikes)}
                        className={cn(
                          "rounded-full border px-3.5 py-1.5 text-xs font-semibold capitalize transition",
                          active
                            ? "border-warning bg-warning-soft text-warning"
                            : "border-border-strong bg-background text-foreground hover:bg-surface-muted",
                        )}
                      >
                        {ing}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    id: "COMFORT",
                    title: "Comfort Mode",
                    desc: "Stick to familiar cuisines & proven favourites.",
                  },
                  {
                    id: "BALANCED",
                    title: "Balanced Mode",
                    desc: "Blend reliable staples with fresh discoveries.",
                  },
                  {
                    id: "EXPLORER",
                    title: "Explorer Mode",
                    desc: "Surface new cuisines & unfamiliar plates safely.",
                  },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={adventureMode === m.id}
                  onClick={() => setAdventureMode(m.id)}
                  className={cn(
                    "rounded-xl border-2 p-5 text-left transition active:scale-[0.98]",
                    adventureMode === m.id
                      ? "border-primary bg-primary-soft/65 shadow-[var(--tg-shadow-sm)]"
                      : "border-border bg-background hover:border-border-strong",
                  )}
                >
                  <p className="font-display text-lg font-medium text-foreground">
                    {m.title}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {m.desc}
                  </p>
                </button>
              ))}
            </div>
          ) : null}
        </motion.div>
      </AnimatePresence>

      {/* Footer nav */}
      <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
        <Button
          type="button"
          variant="outline"
          size="md"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back
        </Button>

        {step < STEPS.length - 1 ? (
          <Button type="button" variant="primary" size="md" onClick={() => setStep((s) => s + 1)}>
            Next
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : (
          <Button
            type="button"
            variant="accent"
            size="md"
            isLoading={isSaving}
            onClick={finish}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            Build my Taste DNA
          </Button>
        )}
      </div>
    </div>
  );
}
