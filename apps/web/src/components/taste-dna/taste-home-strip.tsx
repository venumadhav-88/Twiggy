"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Dna, Sparkles } from "lucide-react";
import { RevealSection } from "@/components/animation/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button-variants";
import { FoodImage } from "@/components/ui/food-image";
import { useAuth } from "@/hooks/use-auth";
import { api } from "@/lib/api-client";
import { getCuisineMedia } from "@/lib/cuisine-media";
import { formatInr } from "@/lib/formatters";
import type { TasteRecommendation } from "@/types/taste-dna";

export function TasteHomeStrip() {
  const { isAuthenticated, isLoading: authLoading } = useAuth();
  const [recs, setRecs] = useState<TasteRecommendation[]>([]);

  useEffect(() => {
    if (!isAuthenticated) {
      setRecs([]);
      return;
    }
    let cancelled = false;
    api.tasteDna
      .recommendations({ limit: 3, onlyOpen: true })
      .then((res) => {
        if (!cancelled) setRecs(res.recommendations);
      })
      .catch(() => {
        if (!cancelled) setRecs([]);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  return (
    <section className="mx-auto max-w-[var(--tg-container-max)] px-4 pt-12 pb-6 sm:px-6 lg:px-8">
      <RevealSection className="overflow-hidden rounded-2xl border border-border-strong bg-gradient-to-br from-surface-elevated via-surface to-primary-soft/55 p-6 shadow-[var(--tg-shadow-md)] sm:p-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
              <Dna className="h-3.5 w-3.5" aria-hidden="true" />
              Signature Feature · Genie Taste DNA
            </p>
            <h2 className="mt-2 font-display text-2xl font-medium tracking-tight text-foreground sm:text-3xl">
              {isAuthenticated && recs.length > 0
                ? "Picked for your Taste DNA"
                : "Discover food that genuinely fits your palate"}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
              Build your interactive Taste DNA profile, tune the Adventure Dial
              (Comfort · Balanced · Explorer), and receive explainable safe recommendations.
            </p>
          </div>
          <Link
            href="/taste-dna"
            className={buttonVariants({ variant: "primary", size: "md" })}
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            {isAuthenticated ? "Open Taste DNA" : "Create my Taste DNA"}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>

        {!authLoading && isAuthenticated && recs.length > 0 ? (
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {recs.map((rec) => {
              const media = getCuisineMedia(rec.dish.restaurant.cuisine);
              return (
                <Link
                  key={rec.dish.id}
                  href={`/restaurants/${encodeURIComponent(rec.dish.restaurantId)}`}
                  className="group overflow-hidden rounded-xl border border-border bg-surface tg-card-interactive"
                >
                  <div className="relative">
                    <FoodImage
                      src={media.src}
                      alt={media.alt}
                      width={420}
                      height={220}
                      zoomOnHover
                      containerClassName="aspect-[16/8] w-full"
                      className="h-full w-full object-cover"
                      sizes="(max-width: 768px) 100vw, 33vw"
                    />
                    <div className="absolute top-2.5 right-2.5 flex gap-1.5">
                      <Badge tone={rec.familiarity === "EXPLORATORY" ? "warning" : "success"}>
                        {rec.familiarity === "EXPLORATORY" ? "Exploratory" : "Match"}
                      </Badge>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display text-base font-medium text-foreground group-hover:text-primary">
                        {rec.dish.name}
                      </h3>
                      <span className="shrink-0 text-sm font-bold text-primary tabular-price">
                        {formatInr(rec.dish.price)}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">
                      {rec.reason}
                    </p>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : null}
      </RevealSection>
    </section>
  );
}
