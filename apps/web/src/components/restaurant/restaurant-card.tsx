import React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, MapPin, Star } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { FoodImage } from "@/components/ui/food-image";
import { getCuisineMedia } from "@/lib/cuisine-media";
import { formatOpenHours, formatPriceBand, formatRating } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { Restaurant } from "@/types/api";

export function RestaurantCard({
  restaurant,
  featured = false,
}: {
  restaurant: Restaurant;
  featured?: boolean;
}) {
  const media = getCuisineMedia(restaurant.cuisine);

  return (
    <Link
      href={`/restaurants/${encodeURIComponent(restaurant.id)}`}
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface tg-card-interactive focus-visible:outline-2 focus-visible:outline-primary",
        featured && "sm:col-span-2 lg:col-span-2 bg-surface-elevated",
      )}
    >
      {/* Editorial cuisine banner with floating rating & status pills */}
      <div className="relative">
        <FoodImage
          src={media.src}
          alt={media.alt}
          width={featured ? 900 : 600}
          height={featured ? 420 : 340}
          zoomOnHover
          containerClassName={cn(
            "w-full",
            featured ? "aspect-[16/7] sm:aspect-[21/8]" : "aspect-[16/9]",
          )}
          className={cn(
            "h-full w-full object-cover",
            !restaurant.isOpen && "grayscale-[35%] opacity-85",
          )}
          sizes={
            featured
              ? "(max-width: 1024px) 100vw, 66vw"
              : "(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          }
        />

        {/* Subtle bottom scrim for floating metadata readability */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-surface-ink/65 via-surface-ink/20 to-transparent"
        />

        <div className="absolute top-3 right-3 left-3 flex items-center justify-between gap-2">
          <Badge
            tone={restaurant.isOpen ? "success" : "neutral"}
            className="shadow-[var(--tg-shadow-xs)] backdrop-blur-sm"
          >
            {restaurant.isOpen ? "Open now" : "Closed"}
          </Badge>
          <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-surface-elevated/95 px-2.5 py-1 text-xs font-bold text-primary shadow-[var(--tg-shadow-xs)] tabular-price">
            <Star className="h-3 w-3 fill-primary text-primary" aria-hidden="true" />
            {formatRating(restaurant.rating)}
          </span>
        </div>

        <div className="absolute right-3 bottom-2.5 left-3 flex items-end justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-ink/65 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white backdrop-blur-xs">
            {restaurant.cuisine}
          </span>
          <span className="font-mono text-[10px] font-medium text-white/85">
            {restaurant.id}
          </span>
        </div>
      </div>

      {/* Card body */}
      <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
        <div>
          <div className="flex items-start justify-between gap-3">
            <h3
              className={cn(
                "font-display font-medium leading-snug text-foreground transition-colors group-hover:text-primary",
                featured ? "text-2xl sm:text-[26px]" : "text-xl",
              )}
            >
              {restaurant.name}
            </h3>
            <ArrowUpRight
              className="mt-1 h-4 w-4 shrink-0 text-subtle-foreground transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-primary"
              aria-hidden="true"
            />
          </div>

          {/* Untrusted dataset text is always rendered as plain text node. */}
          <p
            className={cn(
              "mt-1.5 text-sm leading-relaxed text-muted-foreground",
              featured ? "line-clamp-2 max-w-2xl" : "line-clamp-2",
            )}
          >
            {restaurant.description}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-muted-foreground">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5 text-subtle-foreground" aria-hidden="true" />
              {restaurant.city}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-subtle-foreground" aria-hidden="true" />
              {formatOpenHours(restaurant.openHours)}
            </span>
          </div>
          <span
            className="font-semibold text-foreground tabular-price"
            aria-label={`Price band ${restaurant.priceBand} of 4`}
          >
            {formatPriceBand(restaurant.priceBand)}
            <span className="text-border-strong">
              {"₹".repeat(Math.max(0, 4 - restaurant.priceBand))}
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
