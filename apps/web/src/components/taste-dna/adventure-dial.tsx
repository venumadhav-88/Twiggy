"use client";

import React from "react";
import { motion } from "framer-motion";
import { Compass, Heart, Sparkles } from "lucide-react";
import { TG_SPRING } from "@/components/animation/motion-primitives";
import { cn } from "@/lib/utils";
import type { AdventureMode } from "@/types/taste-dna";

const MODES: Array<{
  id: AdventureMode;
  label: string;
  angle: number;
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  description: string;
}> = [
  {
    id: "COMFORT",
    label: "Comfort",
    angle: -52,
    icon: Heart,
    description: "Familiar cuisines & dishes you already love.",
  },
  {
    id: "BALANCED",
    label: "Balanced",
    angle: 0,
    icon: Sparkles,
    description: "A thoughtful mix of trusted picks & fresh finds.",
  },
  {
    id: "EXPLORER",
    label: "Explorer",
    angle: 52,
    icon: Compass,
    description: "Unfamiliar cuisines & new dishes inside your safety rules.",
  },
];

export function AdventureDial({
  value,
  onChange,
  isUpdating = false,
}: {
  value: AdventureMode;
  onChange: (mode: AdventureMode) => void;
  isUpdating?: boolean;
}) {
  const active = MODES.find((m) => m.id === value) ?? MODES[1]!;

  return (
    <div className="rounded-2xl border border-border-strong bg-surface p-5 shadow-[var(--tg-shadow-xs)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
            Genie Adventure Dial
          </p>
          <h2 className="mt-1 font-display text-xl font-medium text-foreground">
            How adventurous today?
          </h2>
        </div>
        <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-[11px] font-semibold text-primary">
          {isUpdating ? "Updating…" : active.label}
        </span>
      </div>

      {/* Animated semicircle dial gauge */}
      <div className="mt-4 flex flex-col items-center">
        <div className="relative h-24 w-48 overflow-hidden">
          <svg viewBox="0 0 200 105" className="h-full w-full" aria-hidden="true">
            <path
              d="M 20 95 A 80 80 0 0 1 180 95"
              fill="none"
              stroke="var(--tg-secondary)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <path
              d="M 20 95 A 80 80 0 0 1 180 95"
              fill="none"
              stroke="url(#tg-dial-grad)"
              strokeWidth="12"
              strokeLinecap="round"
            />
            <defs>
              <linearGradient id="tg-dial-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--tg-primary)" />
                <stop offset="50%" stopColor="var(--tg-olive)" />
                <stop offset="100%" stopColor="var(--tg-accent)" />
              </linearGradient>
            </defs>
          </svg>
          <motion.div
            initial={false}
            animate={{ rotate: active.angle }}
            transition={TG_SPRING}
            style={{ transformOrigin: "50% 100%" }}
            className="absolute bottom-2 left-1/2 -ml-[2px] h-16 w-1 rounded-full bg-foreground"
            aria-hidden="true"
          />
          <div
            className="absolute bottom-0 left-1/2 h-4 w-4 -translate-x-1/2 rounded-full border-2 border-surface bg-foreground"
            aria-hidden="true"
          />
        </div>
      </div>

      {/* Interactive mode selector pills */}
      <div
        className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-border bg-background p-1"
        role="radiogroup"
        aria-label="Adventure Dial mode"
      >
        {MODES.map((mode) => {
          const Icon = mode.icon;
          const selected = mode.id === value;
          return (
            <button
              key={mode.id}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={isUpdating}
              onClick={() => onChange(mode.id)}
              className={cn(
                "relative flex flex-col items-center gap-1 rounded-lg px-2 py-2.5 text-xs font-semibold transition disabled:opacity-60",
                selected
                  ? "text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {selected ? (
                <motion.span
                  layoutId="tg-adventure-dial-pill"
                  transition={TG_SPRING}
                  className="absolute inset-0 rounded-lg bg-primary shadow-[var(--tg-shadow-xs)]"
                  aria-hidden="true"
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" aria-hidden={true} />
              <span className="relative z-10">{mode.label}</span>
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-center text-xs leading-relaxed text-muted-foreground">
        {active.description}
      </p>
    </div>
  );
}
