"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Store,
  X,
} from "lucide-react";
import { StaggerGrid, StaggerItem } from "@/components/animation/motion-primitives";
import { FloatingCartBar } from "@/components/cart/floating-cart-bar";
import {
  DishRowSkeleton,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@/components/feedback/states";
import { DishDiscoveryCard } from "@/components/menu/dish-discovery-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Drawer } from "@/components/ui/drawer";
import { FoodImage } from "@/components/ui/food-image";
import { FieldLabel, Input, Select } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { useDishes } from "@/hooks/use-dishes";
import { ApiError } from "@/lib/api-client";
import { KNOWN_ALLERGENS, SUPPORTED_CITIES } from "@/lib/constants";
import { formatInr } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useToast } from "@/providers/toast-provider";
import type { DishWithRestaurant, VegType } from "@/types/api";

const QUICK_CRAVINGS = [
  { label: "Biryani", query: "Biryani", src: "/images/editorial-biryani.jpg" },
  { label: "Dosa", query: "Dosa", src: "/images/hero-table.jpg" },
  { label: "Paneer", query: "Paneer", src: "/images/cuisine-north-indian.jpg" },
  { label: "Noodles", query: "Noodles", src: "/images/cuisine-chinese.jpg" },
  { label: "Chaat", query: "Chaat", src: "/images/cuisine-street-food.jpg" },
  { label: "Curry", query: "Curry", src: "/images/cuisine-seafood.jpg" },
  { label: "Rasmalai", query: "Rasmalai", src: "/images/cuisine-desserts.jpg" },
  { label: "Idli", query: "Idli", src: "/images/hero-table.jpg" },
] as const;

function DiscoverDishesContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { isAuthenticated, profile } = useAuth();
  const { cart, addItem, updateItem, removeItem, replaceRestaurant, isMutating } =
    useCart();
  const { notify } = useToast();

  const [searchInput, setSearchInput] = useState(
    searchParams.get("search") ?? searchParams.get("cuisine") ?? "",
  );
  const [search, setSearch] = useState(
    searchParams.get("search") ?? searchParams.get("cuisine") ?? "",
  );
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [vegType, setVegType] = useState<VegType | "">(
    (searchParams.get("vegType") as VegType | "") ?? "",
  );
  const [jainFriendly, setJainFriendly] = useState(
    searchParams.get("jainFriendly") === "true",
  );
  const [onlyOpen, setOnlyOpen] = useState(
    searchParams.get("onlyOpen") === "true" || searchParams.get("isOpen") === "true",
  );
  const [maxPrice, setMaxPrice] = useState(searchParams.get("maxPrice") ?? "");
  const [maxSpiceLevel, setMaxSpiceLevel] = useState(
    searchParams.get("maxSpiceLevel") ?? "",
  );
  const [excludeAllergens, setExcludeAllergens] = useState<string[]>(() => {
    const raw = searchParams.get("allergens");
    return raw ? raw.split(",").filter(Boolean) : [];
  });
  const [sort, setSort] = useState(searchParams.get("sort") ?? "rating:desc");
  const [page, setPage] = useState(Number(searchParams.get("page") ?? 1) || 1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [pendingReplace, setPendingReplace] = useState<{
    dish: DishWithRestaurant;
    message: string;
  } | null>(null);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (city) params.set("city", city);
    if (vegType) params.set("vegType", vegType);
    if (jainFriendly) params.set("jainFriendly", "true");
    if (onlyOpen) params.set("onlyOpen", "true");
    if (maxPrice) params.set("maxPrice", maxPrice);
    if (maxSpiceLevel !== "") params.set("maxSpiceLevel", maxSpiceLevel);
    if (excludeAllergens.length > 0) params.set("allergens", excludeAllergens.join(","));
    if (sort !== "rating:desc") params.set("sort", sort);
    if (page > 1) params.set("page", String(page));
    const q = params.toString();
    router.replace(q ? `/discover?${q}` : "/discover", { scroll: false });
  }, [
    search,
    city,
    vegType,
    jainFriendly,
    onlyOpen,
    maxPrice,
    maxSpiceLevel,
    excludeAllergens,
    sort,
    page,
    router,
  ]);

  const [sortBy, sortOrder] = sort.split(":") as [
    "name" | "price" | "rating" | "prepMinutes" | "spiceLevel",
    "asc" | "desc",
  ];

  const { dishes, meta, isLoading, error, refetch } = useDishes({
    city: city || undefined,
    onlyOpen: onlyOpen ? true : undefined,
    vegType: vegType || undefined,
    jainFriendly: jainFriendly ? true : undefined,
    search: search || undefined,
    maxPrice: maxPrice ? Number(maxPrice) : undefined,
    maxSpiceLevel: maxSpiceLevel !== "" ? Number(maxSpiceLevel) : undefined,
    allergens: excludeAllergens.length > 0 ? excludeAllergens : undefined,
    page,
    limit: 12,
    sortBy,
    sortOrder,
  });

  const activeFilterCount =
    [city, vegType, search, maxPrice, maxSpiceLevel].filter(Boolean).length +
    (jainFriendly ? 1 : 0) +
    (onlyOpen ? 1 : 0) +
    excludeAllergens.length;

  function toggleAllergen(allergen: string) {
    setExcludeAllergens((prev) =>
      prev.includes(allergen)
        ? prev.filter((a) => a !== allergen)
        : [...prev, allergen],
    );
    setPage(1);
  }

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setCity("");
    setVegType("");
    setJainFriendly(false);
    setOnlyOpen(false);
    setMaxPrice("");
    setMaxSpiceLevel("");
    setExcludeAllergens([]);
    setSort("rating:desc");
    setPage(1);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  function findCartItem(dishId: string) {
    return cart.items.find((item) => item.dishId === dishId) ?? null;
  }

  async function handleAdd(dish: DishWithRestaurant) {
    if (!isAuthenticated) {
      notify({
        tone: "info",
        title: "Sign in to order",
        description: "Sign in so we can apply your saved dietary and allergen guardrails.",
      });
      router.push(`/login?next=${encodeURIComponent("/discover")}`);
      return;
    }

    setAddingDishId(dish.id);
    try {
      await addItem(dish.id, 1);
      notify({
        tone: "success",
        title: `Added ${dish.name}`,
        description: `${formatInr(dish.price)} · from ${dish.restaurant.name}`,
      });
    } catch (err) {
      if (err instanceof ApiError && err.code === "CART_RESTAURANT_CONFLICT") {
        setPendingReplace({ dish, message: err.message });
      } else {
        notify({
          tone: "error",
          title: "Cannot add this dish",
          description: err instanceof ApiError ? err.message : "Please try again.",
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

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Discover Food
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
            {search
              ? `Dishes matching “${search}”`
              : city
                ? `Popular food items in ${city}`
                : "Discover dishes across six cities"}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {meta ? (
              <span>
                Showing{" "}
                <span className="font-semibold text-foreground tabular-price">
                  {dishes.length}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-foreground tabular-price">
                  {meta.total}
                </span>{" "}
                live dishes
              </span>
            ) : (
              <span>Live menu items served directly from our database.</span>
            )}
            <Link
              href="/restaurants"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-accent"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              Browse restaurants instead →
            </Link>
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex w-full gap-2 lg:max-w-md">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-subtle-foreground"
              aria-hidden="true"
            />
            <Input
              aria-label="Search food items"
              placeholder="Search biryani, dosa, paneer…"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-10"
            />
          </div>
          <Button type="submit" size="md">
            Search
          </Button>
        </form>
      </div>

      {/* Swiggy-style circular quick food cravings */}
      <div className="no-scrollbar -mx-4 mt-5 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
        {QUICK_CRAVINGS.map((item) => {
          const active = search.toLowerCase() === item.query.toLowerCase();
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                const next = active ? "" : item.query;
                setSearch(next);
                setSearchInput(next);
                setPage(1);
              }}
              className="group flex shrink-0 flex-col items-center gap-1.5 text-center"
            >
              <div
                className={cn(
                  "rounded-full p-0.5 transition-all duration-200",
                  active
                    ? "ring-2 ring-accent ring-offset-2 ring-offset-background"
                    : "hover:-translate-y-0.5",
                )}
              >
                <FoodImage
                  src={item.src}
                  alt={`${item.label} quick filter`}
                  width={96}
                  height={96}
                  zoomOnHover
                  containerClassName="h-16 w-16 rounded-full border border-border shadow-[var(--tg-shadow-xs)] sm:h-18 sm:w-18"
                  className="h-full w-full object-cover"
                  sizes="80px"
                />
              </div>
              <span
                className={cn(
                  "text-xs font-medium",
                  active ? "font-semibold text-accent" : "text-foreground group-hover:text-primary",
                )}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active dietary profile notice */}
      {isAuthenticated && profile ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/20 bg-primary-soft/60 px-4 py-2 text-xs text-primary">
          <span>
            Server cart guardrails: <strong>{profile.diet}</strong>
            {profile.allergens.length > 0
              ? ` · Excluding ${profile.allergens.join(", ")}`
              : " · No allergens saved"}
          </span>
          <Link href="/profile" className="font-semibold underline">
            Edit profile
          </Link>
        </div>
      ) : null}

      {/* Sticky city & dietary quick-chips */}
      <div className="sticky top-[var(--tg-nav-height)] z-20 -mx-4 mt-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-b-0 lg:bg-transparent lg:px-0 lg:py-0 lg:pt-4 lg:backdrop-blur-none">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => {
              setVegType(vegType === "veg" ? "" : "veg");
              setPage(1);
            }}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
              vegType === "veg"
                ? "border-veg bg-veg text-white"
                : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
            )}
          >
            Veg only
          </button>
          <button
            type="button"
            onClick={() => {
              setJainFriendly((p) => !p);
              setPage(1);
            }}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
              jainFriendly
                ? "border-jain bg-jain text-white"
                : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
            )}
          >
            Jain-friendly
          </button>
          <button
            type="button"
            onClick={() => {
              setOnlyOpen((p) => !p);
              setPage(1);
            }}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
              onlyOpen
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
            )}
          >
            Open now
          </button>
          <span className="h-4 w-[1px] shrink-0 bg-border-strong" aria-hidden="true" />
          {SUPPORTED_CITIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCity(c === city ? "" : c);
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                city === c
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
              )}
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </button>
        </div>
      </div>

      {/* Desktop Filter Bar */}
      <div className="mt-4 hidden gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--tg-shadow-xs)] lg:grid lg:grid-cols-5">
        <Select
          aria-label="Filter by dish type"
          value={vegType}
          onChange={(e) => {
            setVegType(e.target.value as VegType | "");
            setPage(1);
          }}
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
          onChange={(e) => {
            setMaxPrice(e.target.value);
            setPage(1);
          }}
        />

        <Select
          aria-label="Maximum spice level"
          value={maxSpiceLevel}
          onChange={(e) => {
            setMaxSpiceLevel(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any spice level</option>
          <option value="1">Mild (≤ 1/5)</option>
          <option value="2">Gentle (≤ 2/5)</option>
          <option value="3">Medium (≤ 3/5)</option>
          <option value="4">Spicy (≤ 4/5)</option>
        </Select>

        <Select
          aria-label="Sort dishes"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="rating:desc">Highest rated</option>
          <option value="price:asc">Price: Low to high</option>
          <option value="price:desc">Price: High to low</option>
          <option value="prepMinutes:asc">Fastest prep</option>
          <option value="name:asc">Name (A–Z)</option>
        </Select>

        <div className="flex items-center justify-end">
          {activeFilterCount > 0 ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Reset all ({activeFilterCount})
            </button>
          ) : (
            <span className="text-xs text-subtle-foreground">No extra filters</span>
          )}
        </div>
      </div>

      {/* Allergen exclusion chips */}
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
                "rounded-full border px-2.5 py-1 text-[11px] font-semibold transition",
                active
                  ? "border-warning bg-warning-soft text-warning"
                  : "border-border bg-surface text-muted-foreground hover:border-border-strong hover:text-foreground",
              )}
            >
              {allergen.label}
              {active ? " ×" : ""}
            </button>
          );
        })}
      </div>

      {/* Active removable search chip */}
      {search ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setSearchInput("");
              setPage(1);
            }}
            className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent"
          >
            Search: “{search}”
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {/* Mobile Bottom Sheet Filter Drawer */}
      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        side="bottom"
        title="Filter food items"
        description="Refine dishes across six Indian cities."
      >
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="mob-d-veg">Dish type</FieldLabel>
            <Select
              id="mob-d-veg"
              value={vegType}
              onChange={(e) => {
                setVegType(e.target.value as VegType | "");
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="">All dish types</option>
              <option value="veg">Veg only</option>
              <option value="egg">Egg only</option>
              <option value="nonveg">Non-veg only</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="mob-d-price">Max price (₹)</FieldLabel>
            <Input
              id="mob-d-price"
              type="number"
              min="0"
              placeholder="e.g. 300"
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            />
          </div>
          <div>
            <FieldLabel htmlFor="mob-d-spice">Maximum spice level</FieldLabel>
            <Select
              id="mob-d-spice"
              value={maxSpiceLevel}
              onChange={(e) => {
                setMaxSpiceLevel(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="">Any spice level</option>
              <option value="1">Mild (≤ 1/5)</option>
              <option value="2">Gentle (≤ 2/5)</option>
              <option value="3">Medium (≤ 3/5)</option>
              <option value="4">Spicy (≤ 4/5)</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="mob-d-sort">Sort by</FieldLabel>
            <Select
              id="mob-d-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="rating:desc">Highest rated</option>
              <option value="price:asc">Price: Low to high</option>
              <option value="price:desc">Price: High to low</option>
              <option value="prepMinutes:asc">Fastest prep</option>
              <option value="name:asc">Name (A–Z)</option>
            </Select>
          </div>
          <div className="flex gap-2.5 border-t border-border pt-4">
            <Button
              variant="outline"
              size="md"
              className="flex-1"
              onClick={() => {
                resetFilters();
                setFiltersOpen(false);
              }}
            >
              Reset
            </Button>
            <Button
              variant="primary"
              size="md"
              className="flex-1"
              onClick={() => setFiltersOpen(false)}
            >
              Show dishes
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Food Items Grid */}
      <div className="mt-7">
        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <DishRowSkeleton key={idx} />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load food items"
            message={error}
            onRetry={() => void refetch()}
          />
        ) : dishes.length === 0 ? (
          <EmptyState
            title="No food items match those filters"
            description="Try removing an allergen filter, widening your max price, or searching a different dish."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset filters
                </Button>
                <Link
                  href="/restaurants"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Browse restaurants
                </Link>
              </div>
            }
          />
        ) : (
          <>
            <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {dishes.map((dish) => (
                <StaggerItem key={dish.id}>
                  <DishDiscoveryCard
                    dish={dish}
                    cartItem={findCartItem(dish.id)}
                    busy={isMutating || addingDishId === dish.id}
                    isAdding={addingDishId === dish.id}
                    onAdd={(d) => void handleAdd(d)}
                    onQtyChange={(itemId, qty) => void handleQtyChange(itemId, qty)}
                  />
                </StaggerItem>
              ))}
            </StaggerGrid>

            {meta && meta.totalPages > 1 ? (
              <div className="mt-10 flex items-center justify-between border-t border-border pt-6">
                <p className="text-xs text-muted-foreground">
                  Page <span className="font-semibold text-foreground">{meta.page}</span> of{" "}
                  <span className="font-semibold text-foreground">{meta.totalPages}</span>
                </p>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!meta.hasPrevPage}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={!meta.hasNextPage}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>

      {/* Animated Floating Cart Bar */}
      <FloatingCartBar />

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

export default function DiscoverPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-64" />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <DishRowSkeleton />
            <DishRowSkeleton />
            <DishRowSkeleton />
          </div>
        </div>
      }
    >
      <DiscoverDishesContent />
    </Suspense>
  );
}
