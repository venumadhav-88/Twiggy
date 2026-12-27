"use client";

import React from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ShoppingBag } from "lucide-react";
import { useCart } from "@/hooks/use-cart";
import { formatInr } from "@/lib/formatters";
import { AnimatedValue, TG_SPRING } from "@/components/animation/motion-primitives";

/**
 * Swiggy/Zomato-inspired floating cart bar that slides smoothly into view
 * whenever the authenticated user has items in their active cart.
 */
export function FloatingCartBar({
  restaurantId,
}: {
  restaurantId?: string;
}) {
  const { cart } = useCart();
  const visible =
    cart.itemCount > 0 &&
    cart.restaurant !== null &&
    (!restaurantId || cart.restaurant.id === restaurantId);

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          initial={{ opacity: 0, y: 24, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.98 }}
          transition={TG_SPRING}
          className="fixed right-4 bottom-[72px] left-4 z-30 mx-auto max-w-xl md:bottom-6"
        >
          <Link
            href="/cart"
            className="flex items-center justify-between gap-4 rounded-xl border border-primary/20 bg-primary px-5 py-3.5 text-primary-foreground shadow-[var(--tg-shadow-float)] transition-colors hover:bg-primary-hover"
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="flex items-center gap-1.5 text-sm font-bold tabular-price">
                  <AnimatedValue value={cart.itemCount} />
                  <span>{cart.itemCount === 1 ? "item" : "items"}</span>
                  <span className="opacity-50">·</span>
                  <AnimatedValue value={formatInr(cart.subtotal)} />
                </p>
                {cart.restaurant ? (
                  <p className="truncate text-[11px] text-primary-foreground/75">
                    From {cart.restaurant.name}
                  </p>
                ) : null}
              </div>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-xs font-bold text-accent-foreground">
              View cart
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </Link>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
