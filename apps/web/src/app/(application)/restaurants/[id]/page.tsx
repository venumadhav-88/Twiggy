"use client";

import React, { use, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  MapPin,
  Minus,
  Plus,
  Search,
  Star,
} from "lucide-react";
import { AnimatedValue } from "@/components/animation/motion-primitives";
import { FloatingCartBar } from "@/components/cart/floating-cart-bar";
import {
  DishRowSkeleton,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/feedback/states";
import {
  AllergenList,
  DietaryMark,
  SpiceIndicator,
} from "@/components/menu/dietary-badges";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FoodImage } from "@/components/ui/food-image";
import { Input, Select } from "@/components/ui/input";
import { getCuisineMedia } from "@/lib/cuisine-media";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useMenu } from "@/hooks/use-menu";
import { ApiError } from "@/lib/api-client";
import { KNOWN_ALLERGENS } from "@/lib/constants";
import {
  formatInr,
  formatOpenHours,
  formatPriceBand,
  formatRating,
} from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useToast } from "@/providers/toast-provider";
import type { DishWithRestaurant, VegType } from "@/types/api";

export default function RestaurantDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { isAuthenticated, profile } = useAuth();
  const { cart, addItem, updateItem, removeItem, replaceRestaurant, isMutating } =
    useCart();
  const { notify } = useToast();

  const [vegType, setVegType] = useState<VegType | "">("");
  const [jainFriendly, setJainFriendly] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [maxSpiceLevel, setMaxSpiceLevel] = useState("");
  const [excludeAllergens, setExcludeAllergens] = useState<string[]>([]);
  const [sort, setSort] = useState("name:asc");

  const [pendingReplace, setPendingReplace] = useState<{
    dish: DishWithRestaurant;
    message: string;
  } | null>(null);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);

  const [sortBy, sortOrder] = sort.split(":") as [
    "name" | "price" | "rating" | "prepMinutes" | "spiceLevel",
    "asc" | "desc",
  ];

  const { restaurant, dishes, meta, isLoadingRestaurant, isLoadingDishes, error, refetch } =
    useMenu(id, {
      vegType: vegType || undefined,
      jainFriendly: jainFriendly ? true : undefined,
      search: search || undefined,
      maxPrice: maxPrice ? Number(maxPrice) : undefined,
      maxSpiceLevel: maxSpiceLevel !== "" ? Number(maxSpiceLevel) : undefined,
      allergens: excludeAllergens.length > 0 ? excludeAllergens : undefined,
      sortBy,
      sortOrder,
      limit: 50,
    });

  function toggleAllergen(allergen: string) {
    setExcludeAllergens((prev) =>
      prev.includes(allergen)
        ? prev.filter((a) => a !== allergen)
        : [...prev, allergen],
    );
  }

  function findCartItem(dishId: string) {
    return cart.items.find((item) => item.dishId === dishId) ?? null;
  }

  async function handleAdd(dish: DishWithRestaurant) {
    if (!isAuthenticated) {
      notify({
        tone: "info",
        title: "Sign in to order",
        description: "We need your account and dietary profile before adding items.",
      });
      router.push(`/login?next=${encodeURIComponent(`/restaurants/${id}`)}`);
      return;
    }

    setAddingDishId(dish.id);
    try {
      await addItem(dish.id, 1);
      notify({
        tone: "success",
        title: `Added ${dish.name}`,
        description: `${formatInr(dish.price)} · saved to your cart`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "CART_RESTAURANT_CONFLICT") {
        setPendingReplace({ dish, message: err.message });
      } else if (err instanceof ApiError) {
        notify({
          tone: "error",
          title: "Cannot add this dish",
          description: err.message,
        });
      } else {
        notify({
          tone: "error",
          title: "Could not add dish",
          description: "Please try again.",
        });
      }
    } finally {
      setAddingDishId(null);
    }
  }

  async function handleConfirmReplace() {
    if (!pendingReplace) return;
    const target = pendingReplace.dish;
    try {
      await replaceRestaurant(target.id, 1);
      setPendingReplace(null);
      notify({
        tone: "success",
        title: "Cart updated",
        description: `Started a new cart with ${target.name}.`,
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not replace cart",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  async function handleQtyChange(itemId: string, nextQty: number) {
    try {
      if (nextQty <= 0) {
        await removeItem(itemId);
      } else {
        await updateItem(itemId, nextQty);
      }
    } catch (err) {
      notify({
        tone: "error",
        title: "Quantity update failed",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  if (isLoadingRestaurant) {
    return (
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-5 w-28" />
        <Skeleton className="mt-6 h-40 w-full rounded-xl" />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
          <Skeleton className="h-32 rounded-lg" />
        </div>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-12 sm:px-6 lg:px-8">
        <ErrorState
          title="Restaurant unavailable"
          message={error ?? "This restaurant could not be found."}
          onRetry={() => refetch()}
        />
        <div className="mt-6 text-center">
          <Link href="/discover" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to discovery
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:px-8">
      <Link
        href="/discover"
        className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground transition hover:text-primary"
      >
        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
        All restaurants
      </Link>

      {/* Editorial Restaurant Hero Banner */}
      <section className="mt-5 overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-[var(--tg-shadow-sm)]">
        <div className="relative">
          <FoodImage
            src={getCuisineMedia(restaurant.cuisine).src}
            alt={getCuisineMedia(restaurant.cuisine).alt}
            width={1280}
            height={360}
            priority
            containerClassName="h-44 w-full sm:h-56"
            className="h-full w-full object-cover"
            sizes="(max-width: 1280px) 100vw, 1280px"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-surface-ink/70 via-surface-ink/20 to-transparent"
          />
          <div className="absolute right-5 bottom-4 left-5 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge
                tone={restaurant.isOpen ? "success" : "error"}
                className="shadow-[var(--tg-shadow-xs)]"
              >
                {restaurant.isOpen ? "Open for orders" : "Currently closed"}
              </Badge>
              <span className="rounded-full bg-surface-ink/65 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-white backdrop-blur-xs">
                {restaurant.cuisine}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-surface-elevated/95 px-3 py-1 text-sm font-bold text-primary shadow-[var(--tg-shadow-sm)] tabular-price">
              <Star className="h-3.5 w-3.5 fill-primary text-primary" aria-hidden="true" />
              {formatRating(restaurant.rating)}
            </span>
          </div>
        </div>
        <div className="p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-start">
          <div className="max-w-3xl">
            <span className="font-mono text-xs text-subtle-foreground">
              {restaurant.id} · Editorial cuisine imagery
            </span>
            <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
              {restaurant.name}
            </h1>
            {/* Untrusted dataset description rendered strictly as plain text */}
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
              {restaurant.description}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {restaurant.city}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                {formatOpenHours(restaurant.openHours)}
              </span>
              <span className="font-semibold text-foreground">
                {formatPriceBand(restaurant.priceBand)}
                <span className="text-border-strong">
                  {"₹".repeat(Math.max(0, 4 - restaurant.priceBand))}
                </span>
              </span>
            </div>
          </div>

          <dl className="grid shrink-0 grid-cols-2 gap-3 rounded-lg border border-border bg-surface-muted/70 p-4 text-center sm:grid-cols-4 lg:grid-cols-2">
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-subtle-foreground">
                Dishes
              </dt>
              <dd className="mt-0.5 font-display text-xl font-medium text-foreground tabular-price">
                {restaurant.menuSummary.totalDishes}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-subtle-foreground">
                Veg
              </dt>
              <dd className="mt-0.5 font-display text-xl font-medium text-veg tabular-price">
                {restaurant.menuSummary.vegCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-subtle-foreground">
                Jain
              </dt>
              <dd className="mt-0.5 font-display text-xl font-medium text-jain tabular-price">
                {restaurant.menuSummary.jainFriendlyCount}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] uppercase tracking-wider text-subtle-foreground">
                From
              </dt>
              <dd className="mt-0.5 font-display text-xl font-medium text-foreground tabular-price">
                {restaurant.menuSummary.minPrice
                  ? `₹${restaurant.menuSummary.minPrice.split(".")[0]}`
                  : "—"}
              </dd>
            </div>
          </dl>
        </div>

        {!restaurant.isOpen ? (
          <div className="mt-6 flex items-start gap-2.5 rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-sm text-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              This restaurant is currently closed and cannot accept new orders. You can still
              browse its menu.
            </span>
          </div>
        ) : null}
        </div>
      </section>

      {/* Profile enforcement notice */}
      {isAuthenticated && profile ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary-soft/60 px-4 py-2.5 text-xs text-primary">
          <span>
            Active server guardrails: <strong>{profile.diet}</strong>
            {profile.allergens.length > 0
              ? ` · Excluding ${profile.allergens.join(", ")}`
              : " · No allergens saved"}
          </span>
          <Link href="/profile" className="font-semibold underline">
            Edit dietary profile
          </Link>
        </div>
      ) : null}

      {/* Menu Filters */}
      <section className="mt-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-medium text-foreground">Menu</h2>
            <p className="text-xs text-muted-foreground">
              {meta ? `${meta.total} dishes match your current view` : "Browse menu items"}
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(searchInput.trim());
            }}
            className="flex w-full gap-2 sm:w-auto"
          >
            <div className="relative flex-1 sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-subtle-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Search menu"
                placeholder="Search dishes…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="h-10 pl-9"
              />
            </div>
            <Button type="submit" variant="secondary" size="sm" className="h-10">
              Filter
            </Button>
          </form>
        </div>

        <div className="sticky top-[var(--tg-nav-height)] z-20 mt-4 grid gap-3 rounded-xl border border-border-strong bg-surface/95 p-4 shadow-[var(--tg-shadow-xs)] backdrop-blur-md sm:grid-cols-2 lg:grid-cols-5">
          <Select
            aria-label="Filter by veg type"
            value={vegType}
            onChange={(e) => setVegType(e.target.value as VegType | "")}
            className="h-10"
          >
            <option value="">All dish types</option>
            <option value="veg">Veg only</option>
            <option value="egg">Egg only</option>
            <option value="nonveg">Non-veg only</option>
          </Select>

          <Input
            aria-label="Maximum price in INR"
            type="number"
            min="0"
            placeholder="Max price ₹"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            className="h-10"
          />

          <Select
            aria-label="Maximum spice level"
            value={maxSpiceLevel}
            onChange={(e) => setMaxSpiceLevel(e.target.value)}
            className="h-10"
          >
            <option value="">Any spice level</option>
            <option value="1">Mild (≤ 1/5)</option>
            <option value="2">Gentle (≤ 2/5)</option>
            <option value="3">Medium (≤ 3/5)</option>
            <option value="4">Spicy (≤ 4/5)</option>
          </Select>

          <Select
            aria-label="Sort menu"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="h-10"
          >
            <option value="name:asc">Name (A–Z)</option>
            <option value="price:asc">Price: Low to high</option>
            <option value="price:desc">Price: High to low</option>
            <option value="rating:desc">Highest rated</option>
            <option value="prepMinutes:asc">Fastest prep</option>
          </Select>

          <label className="inline-flex h-10 cursor-pointer items-center gap-2 px-1 text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={jainFriendly}
              onChange={(e) => setJainFriendly(e.target.checked)}
              className="h-4 w-4 accent-jain"
            />
            Jain-friendly only
          </label>
        </div>

        {/* Allergen exclusion filter row */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-subtle-foreground">
            Exclude allergens:
          </span>
          {KNOWN_ALLERGENS.map((allergen) => {
            const active = excludeAllergens.includes(allergen.id);
            return (
              <button
                key={allergen.id}
                type="button"
                onClick={() => toggleAllergen(allergen.id)}
                aria-pressed={active}
                className={cn(
                  "rounded-sm border px-2.5 py-1 text-[11px] font-semibold transition",
                  active
                    ? "border-warning bg-warning-soft text-warning"
                    : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
                )}
              >
                {allergen.label}
              </button>
            );
          })}
        </div>

        {/* Dish Grid */}
        <div className="mt-6">
          {isLoadingDishes ? (
            <div className="grid gap-4 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, idx) => (
                <DishRowSkeleton key={idx} />
              ))}
            </div>
          ) : dishes.length === 0 ? (
            <EmptyState
              title="No dishes match these filters"
              description="Adjust your dietary, price, spice, or allergen filters to explore more items from this kitchen."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {dishes.map((dish) => {
                const existing = findCartItem(dish.id);
                const busy = isMutating || addingDishId === dish.id;
                return (
                  <article
                    key={dish.id}
                    className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5 transition hover:border-border-strong hover:shadow-[var(--tg-shadow-xs)]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <DietaryMark
                          vegType={dish.vegType}
                          jainFriendly={dish.jainFriendly}
                        />
                        <span className="font-mono text-[10px] text-subtle-foreground">
                          {dish.id}
                        </span>
                      </div>

                      <div className="mt-2.5 flex items-start justify-between gap-3">
                        <h3 className="font-display text-lg font-medium leading-snug text-foreground">
                          {dish.name}
                        </h3>
                        <span className="shrink-0 text-base font-bold text-foreground tabular-price">
                          {formatInr(dish.price)}
                        </span>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
                        <SpiceIndicator level={dish.spiceLevel} />
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {dish.prepMinutes} min
                        </span>
                        <span className="inline-flex items-center gap-1 tabular-price">
                          <Star className="h-3 w-3 fill-primary text-primary" aria-hidden="true" />
                          {formatRating(dish.rating)}
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3.5">
                      <AllergenList allergens={dish.allergens} />

                      {existing ? (
                        <div className="inline-flex items-center gap-1 rounded-md border border-primary bg-primary-soft p-0.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQtyChange(existing.id, existing.quantity - 1)}
                            aria-label={`Decrease quantity of ${dish.name}`}
                            className="flex h-8 w-8 items-center justify-center rounded text-primary transition hover:bg-white disabled:opacity-50"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-7 overflow-hidden text-center text-sm font-bold text-primary tabular-price">
                            <AnimatedValue value={existing.quantity} />
                          </span>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleQtyChange(existing.id, existing.quantity + 1)}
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
                          variant={restaurant.isOpen ? "primary" : "secondary"}
                          disabled={!restaurant.isOpen || busy}
                          isLoading={addingDishId === dish.id}
                          onClick={() => void handleAdd(dish)}
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          {restaurant.isOpen ? "Add" : "Closed"}
                        </Button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Animated Floating Cart Bar */}
      <FloatingCartBar restaurantId={restaurant.id} />

      {/* Explicit Replace-Restaurant Confirmation Dialog */}
      <Dialog
        open={Boolean(pendingReplace)}
        onClose={() => setPendingReplace(null)}
        title="Replace your current cart?"
        description="Your cart already contains items from another restaurant. Twiggy Genie never discards your items automatically."
      >
        <p className="text-sm leading-relaxed text-muted-foreground">
          {pendingReplace?.message}
        </p>
        {cart.restaurant ? (
          <div className="mt-4 rounded-md border border-border bg-surface-muted p-3 text-xs text-foreground">
            Current cart: <strong>{cart.restaurant.name}</strong> ({cart.itemCount}{" "}
            {cart.itemCount === 1 ? "item" : "items"}, {formatInr(cart.subtotal)})
          </div>
        ) : null}
        <div className="mt-6 flex flex-wrap justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={() => setPendingReplace(null)}>
            Keep current cart
          </Button>
          <Button
            variant="accent"
            size="sm"
            isLoading={isMutating}
            onClick={() => void handleConfirmReplace()}
          >
            Clear & add {pendingReplace?.dish.name}
          </Button>
        </div>
      </Dialog>
    </div>
  );
}
