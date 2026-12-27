"use client";

import React, { useEffect, useRef, useState } from "react";
import { animate, motion, useInView, useReducedMotion } from "framer-motion";
import { MapPin, ShieldCheck, Store, UtensilsCrossed } from "lucide-react";
import { TG_EASE, TG_VIEWPORT } from "@/components/animation/motion-primitives";

function CountUp({ to, suffix = "" }: { to: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: "some" });
  const reduced = useReducedMotion();
  const [val, setVal] = useState(reduced ? to : 0);

  useEffect(() => {
    if (!inView) return;
    if (reduced) {
      setVal(to);
      return;
    }
    const controls = animate(0, to, {
      duration: 1.15,
      ease: TG_EASE,
      onUpdate: (latest) => setVal(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, reduced, to]);

  return (
    <span ref={ref} className="tabular-price">
      {val.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

const STATS = [
  { icon: Store, value: 120, suffix: "", label: "Verified kitchens", sub: "Live catalog" },
  { icon: UtensilsCrossed, value: 3000, suffix: "", label: "Curated dishes", sub: "Dietary-tagged" },
  { icon: MapPin, value: 6, suffix: "", label: "Indian cities", sub: "Open daily" },
  { icon: ShieldCheck, value: 4, suffix: "", label: "Safety modes", sub: "Veg · Jain · Egg · Non-Veg" },
] as const;

export function FloatingStatsBand() {
  return (
    <section className="relative mx-auto max-w-[var(--tg-container-max)] px-4 pt-12 pb-4 sm:px-6 sm:pt-14 lg:px-8">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={TG_VIEWPORT}
        transition={{ duration: 0.45, ease: TG_EASE }}
        className="grid gap-4 rounded-2xl border border-border-strong bg-surface-elevated p-5 shadow-[var(--tg-shadow-md)] sm:grid-cols-2 sm:p-6 lg:grid-cols-4"
      >
        {STATS.map((stat, i) => {
          const Icon = stat.icon;
          return (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={TG_VIEWPORT}
              transition={{ duration: 0.35, delay: i * 0.06, ease: TG_EASE }}
              className="flex items-center gap-4 rounded-xl bg-surface-muted/55 p-4 transition-colors hover:bg-primary-soft/50"
            >
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-[var(--tg-shadow-xs)]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-2xl font-semibold leading-none text-foreground sm:text-3xl">
                  <CountUp to={stat.value} suffix={stat.suffix} />
                </p>
                <p className="mt-1 text-xs font-semibold text-foreground">{stat.label}</p>
                <p className="text-[11px] text-subtle-foreground">{stat.sub}</p>
              </div>
            </motion.div>
          );
        })}
      </motion.div>
    </section>
  );
}
