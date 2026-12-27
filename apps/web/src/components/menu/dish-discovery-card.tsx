"use client";

import React from "react";
import Link from "next/link";
import { Clock, MapPin, Minus, Plus, Star, Store } from "lucide-react";
import { AnimatedValue } from "@/components/animation/motion-primitives";
import {
  AllergenList,
  DietaryMark,
  SpiceIndicator,
} from "@/components/menu/dietary-badges";
import { Button } from "@/components/ui/button";
import { FoodImage } from "@/components/ui/food-image";
import { getCuisineMedia } from "@/lib/cuisine-media";
import { formatInr, formatRating } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import type { CartItem, DishWithRestaurant } from "@/types/api";

export function DishDiscoveryCard({
  dish,
  cartItem,
  busy,
  isAdding,
  onAdd,
  onQtyChange,
}: {
  dish: DishWithRestaurant;
  cartItem: CartItem | null;
  busy: boolean;
  isAdding: boolean;
  onAdd: (dish: DishWithRestaurant) => void;
  onQtyChange: (itemId: string, nextQty: number) => void;
}) {
  const media = getCuisineMedia(dish.restaurant.cuisine);
  const open = dish.restaurant.isOpen;

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-xl border border-border bg-surface tg-card-interactive">
      {/* Editorial dish banner with floating rating & prep time */}
      <div className="relative">
        <FoodImage
          src={media.src}
          alt={media.alt}
          width={560}
          height={320}
          zoomOnHover
          containerClassName="aspect-[16/9] w-full"
          className={cn(
            "h-full w-full object-cover",
            !open && "grayscale-[35%] opacity-80",
          )}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-surface-ink/70 via-surface-ink/20 to-transparent"
        />

        <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-ink/70 px-2.5 py-0.5 text-[10px] font-semibold text-white backdrop-blur-xs">
            <Clock className="h-3 w-3" aria-hidden="true" />
            {dish.prepMinutes} min
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-surface-elevated/95 px-2.5 py-0.5 text-xs font-bold text-primary shadow-[var(--tg-shadow-xs)] tabular-price">
            <Star className="h-3 w-3 fill-primary text-primary" aria-hidden="true" />
            {formatRating(dish.rating)}
          </span>
        </div>

        <div className="absolute right-2.5 bottom-2 left-2.5 flex items-center justify-between gap-2">
          <span className="rounded-full bg-surface-ink/65 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white backdrop-blur-xs">
            {dish.restaurant.cuisine}
          </span>
          {!open ? (
            <span className="rounded-full bg-error px-2 py-0.5 text-[10px] font-bold text-white">
              Closed
            </span>
          ) : null}
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between gap-2">
            <DietaryMark vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
            <span className="font-mono text-[10px] text-subtle-foreground">
              {dish.id}
            </span>
          </div>

          <div className="mt-2 flex items-start justify-between gap-2">
            <h3 className="font-display text-lg font-medium leading-snug text-foreground group-hover:text-primary">
              {dish.name}
            </h3>
            <span className="shrink-0 text-base font-bold text-foreground tabular-price">
              {formatInr(dish.price)}
            </span>
          </div>

          {/* Restaurant reference */}
          <Link
            href={`/restaurants/${encodeURIComponent(dish.restaurant.id)}`}
            className="mt-1.5 inline-flex max-w-full items-center gap-1.5 text-xs font-medium text-muted-foreground transition hover:text-primary"
          >
            <Store className="h-3.5 w-3.5 shrink-0 text-accent" aria-hidden="true" />
            <span className="truncate">{dish.restaurant.name}</span>
            <span className="text-subtle-foreground">·</span>
            <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
            <span className="shrink-0">{dish.restaurant.city}</span>
          </Link>

          <div className="mt-2.5">
            <SpiceIndicator level={dish.spiceLevel} />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
          <AllergenList allergens={dish.allergens} />

          {cartItem ? (
            <div className="inline-flex items-center gap-1 rounded-md border border-primary bg-primary-soft p-0.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => onQtyChange(cartItem.id, cartItem.quantity - 1)}
                aria-label={`Decrease quantity of ${dish.name}`}
                className="flex h-8 w-8 items-center justify-center rounded text-primary transition hover:bg-white disabled:opacity-50"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <span className="min-w-7 overflow-hidden text-center text-sm font-bold text-primary tabular-price">
                <AnimatedValue value={cartItem.quantity} />
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={() => onQtyChange(cartItem.id, cartItem.quantity + 1)}
                aria-label={`Increase quantity of ${dish.name}`}
                className="flex h-8 w-8 items-center justify-center rounded text-primary transition hover:bg-white disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ) : (
            <Button
              type="button"
              size="sm"
              variant={open ? "primary" : "secondary"}
              disabled={!open || busy}
              isLoading={isAdding}
              onClick={() => onAdd(dish)}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              {open ? "Add" : "Closed"}
            </Button>
          )}
        </div>
      </div>
    </article>
  );
}
