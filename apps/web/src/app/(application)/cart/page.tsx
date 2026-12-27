"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  Minus,
  Plus,
  ShoppingBag,
  Store,
  Trash2,
} from "lucide-react";
import { AnimatedValue } from "@/components/animation/motion-primitives";
import { ProtectedRoute } from "@/components/feedback/protected-route";
import { CartSkeleton, EmptyState, ErrorState, Skeleton } from "@/components/feedback/states";
import { AllergenList, DietaryMark } from "@/components/menu/dietary-badges";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useCart } from "@/hooks/use-cart";
import { ApiError } from "@/lib/api-client";
import { formatInr } from "@/lib/formatters";
import { useToast } from "@/providers/toast-provider";

function CartContent() {
  const { cart, isLoading, isMutating, error, refreshCart, updateItem, removeItem, clearCart } =
    useCart();
  const { notify } = useToast();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);

  async function handleUpdate(itemId: string, qty: number) {
    try {
      if (qty <= 0) {
        await removeItem(itemId);
        notify({ tone: "info", title: "Item removed from cart" });
      } else {
        await updateItem(itemId, qty);
      }
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not update cart",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  async function handleClear() {
    try {
      await clearCart();
      setConfirmClearOpen(false);
      notify({ tone: "info", title: "Cart cleared" });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not clear cart",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  if (isLoading && cart.itemCount === 0) {
    return (
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-9 w-48" />
        <div className="mt-8">
          <CartSkeleton />
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Active Cart
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium text-foreground sm:text-4xl">
            Your order bag
          </h1>
        </div>
        {cart.itemCount > 0 ? (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setConfirmClearOpen(true)}
            className="text-error hover:bg-error-soft hover:text-error"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Clear cart
          </Button>
        ) : null}
      </div>

      {error ? (
        <ErrorState
          className="mt-8"
          title="Could not load cart"
          message={error}
          onRetry={() => void refreshCart()}
        />
      ) : cart.items.length === 0 || !cart.restaurant ? (
        <EmptyState
          className="mt-10"
          icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />}
          title="Your bag is empty"
          description="Explore open restaurants across six Indian cities and add dishes that match your dietary profile."
          action={
            <Link href="/discover" className={buttonVariants({ variant: "primary", size: "md" })}>
              Explore restaurants
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-strong bg-surface p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-md bg-primary-soft text-primary">
                  <Store className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
                    Ordering from
                  </p>
                  <Link
                    href={`/restaurants/${encodeURIComponent(cart.restaurant.id)}`}
                    className="font-display text-lg font-medium text-foreground hover:text-primary"
                  >
                    {cart.restaurant.name}
                  </Link>
                </div>
              </div>
              <Link
                href={`/restaurants/${encodeURIComponent(cart.restaurant.id)}`}
                className="text-xs font-semibold text-primary hover:underline"
              >
                Add more items
              </Link>
            </div>

            <div className="divide-y divide-border rounded-lg border border-border bg-surface">
              <AnimatePresence initial={false}>
                {cart.items.map((item) => (
                  <motion.div
                    key={item.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0, overflow: "hidden" }}
                    transition={{ duration: 0.2 }}
                    className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <DietaryMark
                          vegType={item.dish.vegType}
                          jainFriendly={item.dish.jainFriendly}
                          compact
                        />
                        <h3 className="truncate font-display text-lg font-medium text-foreground">
                          {item.dish.name}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground tabular-price">
                        {formatInr(item.unitPrice)} each
                      </p>
                      <div className="mt-2">
                        <AllergenList allergens={item.dish.allergens} />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-5 sm:justify-end">
                      <div className="inline-flex items-center gap-1 rounded-md border border-border-strong bg-background p-0.5">
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => void handleUpdate(item.id, item.quantity - 1)}
                          aria-label={`Decrease quantity of ${item.dish.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded text-foreground transition hover:bg-surface-muted disabled:opacity-50"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-7 text-center text-sm font-bold tabular-price">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => void handleUpdate(item.id, item.quantity + 1)}
                          aria-label={`Increase quantity of ${item.dish.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded text-foreground transition hover:bg-surface-muted disabled:opacity-50"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="min-w-[84px] text-right text-sm font-bold text-foreground tabular-price">
                          {formatInr(item.subtotal)}
                        </span>
                        <button
                          type="button"
                          disabled={isMutating}
                          onClick={() => void handleUpdate(item.id, 0)}
                          aria-label={`Remove ${item.dish.name}`}
                          className="rounded p-1.5 text-subtle-foreground transition hover:bg-error-soft hover:text-error disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>
          </div>

          {/* Server-Computed Summary */}
          <aside className="lg:col-span-4">
            <div className="sticky top-[calc(var(--tg-nav-height)+1.5rem)] rounded-xl border border-border-strong bg-surface p-6 shadow-[var(--tg-shadow-sm)]">
              <h2 className="font-display text-xl font-medium text-foreground">
                Order summary
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Computed directly by the Twiggy Genie pricing engine.
              </p>

              <dl className="mt-5 space-y-3 border-t border-border pt-4 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Items</dt>
                  <dd className="overflow-hidden font-semibold text-foreground tabular-price">
                    <AnimatedValue value={cart.itemCount} />
                  </dd>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-base">
                  <dt className="font-semibold text-foreground">Subtotal</dt>
                  <dd className="overflow-hidden font-bold text-primary tabular-price">
                    <AnimatedValue value={formatInr(cart.subtotal)} />
                  </dd>
                </div>
              </dl>

              <p className="mt-3 text-[11px] leading-relaxed text-subtle-foreground">
                Final pricing breakdown and any high-value approval requirement (orders
                above ₹2,000) are calculated during checkout preview.
              </p>

              <Link
                href="/checkout"
                className={buttonVariants({
                  variant: "primary",
                  size: "lg",
                  className: "mt-6 w-full",
                })}
              >
                Proceed to checkout
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </aside>
        </div>
      )}

      <Dialog
        open={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        title="Clear your cart?"
        description="This removes all items from your active cart."
      >
        <div className="flex justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={() => setConfirmClearOpen(false)}>
            Keep items
          </Button>
          <Button
            variant="danger"
            size="sm"
            isLoading={isMutating}
            onClick={() => void handleClear()}
          >
            Clear cart
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default function CartPage() {
  return (
    <ProtectedRoute>
      <CartContent />
    </ProtectedRoute>
  );
}
