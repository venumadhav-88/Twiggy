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
  UtensilsCrossed,
  X,
} from "lucide-react";
import { StaggerGrid, StaggerItem } from "@/components/animation/motion-primitives";
import {
  EmptyState,
  ErrorState,
  RestaurantCardSkeleton,
  Skeleton,
} from "@/components/feedback/states";
import { RestaurantCard } from "@/components/restaurant/restaurant-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Drawer } from "@/components/ui/drawer";
import { FieldLabel, Input, Select } from "@/components/ui/input";
import { useRestaurants } from "@/hooks/use-restaurants";
import { SUPPORTED_CITIES, SUPPORTED_CUISINES } from "@/lib/constants";
import { cn } from "@/lib/utils";

function RestaurantsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const [searchInput, setSearchInput] = useState(searchParams.get("search") ?? "");
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [city, setCity] = useState(searchParams.get("city") ?? "");
  const [cuisine, setCuisine] = useState(searchParams.get("cuisine") ?? "");
  const [minRating, setMinRating] = useState(searchParams.get("minRating") ?? "");
  const [maxPriceBand, setMaxPriceBand] = useState(searchParams.get("maxPriceBand") ?? "");
  const [isOpenOnly, setIsOpenOnly] = useState(searchParams.get("isOpen") === "true");
  const [sort, setSort] = useState(searchParams.get("sort") ?? "rating:desc");
  const [page, setPage] = useState(Number(searchParams.get("page") ?? 1) || 1);
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Sync URL query params for shareable restaurant directory views.
  useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (city) params.set("city", city);
    if (cuisine) params.set("cuisine", cuisine);
    if (minRating) params.set("minRating", minRating);
    if (maxPriceBand) params.set("maxPriceBand", maxPriceBand);
    if (isOpenOnly) params.set("isOpen", "true");
    if (sort !== "rating:desc") params.set("sort", sort);
    if (page > 1) params.set("page", String(page));
    const q = params.toString();
    router.replace(q ? `/restaurants?${q}` : "/restaurants", { scroll: false });
  }, [search, city, cuisine, minRating, maxPriceBand, isOpenOnly, sort, page, router]);

  const [sortBy, sortOrder] = sort.split(":") as [
    "name" | "rating" | "priceBand" | "city",
    "asc" | "desc",
  ];

  const { restaurants, meta, isLoading, error, refetch } = useRestaurants({
    city: city || undefined,
    cuisine: cuisine || undefined,
    search: search || undefined,
    minRating: minRating ? Number(minRating) : undefined,
    maxPriceBand: maxPriceBand ? Number(maxPriceBand) : undefined,
    isOpen: isOpenOnly ? true : undefined,
    page,
    limit: 11,
    sortBy,
    sortOrder,
  });

  const activeFilterCount =
    [city, cuisine, minRating, maxPriceBand, search].filter(Boolean).length +
    (isOpenOnly ? 1 : 0);

  function resetFilters() {
    setSearchInput("");
    setSearch("");
    setCity("");
    setCuisine("");
    setMinRating("");
    setMaxPriceBand("");
    setIsOpenOnly(false);
    setSort("rating:desc");
    setPage(1);
  }

  function handleSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 lg:flex-row lg:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            Restaurants
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
            {city ? `Restaurants in ${city}` : "Restaurants across six cities"}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            {meta ? (
              <span>
                Showing{" "}
                <span className="font-semibold text-foreground tabular-price">
                  {restaurants.length}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-foreground tabular-price">
                  {meta.total}
                </span>{" "}
                live kitchens
              </span>
            ) : (
              <span>Live catalog served directly from our database.</span>
            )}
            <Link
              href="/discover"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-accent"
            >
              <UtensilsCrossed className="h-3.5 w-3.5" aria-hidden="true" />
              Browse food items instead →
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
              aria-label="Search restaurants"
              placeholder="Search restaurants…"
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

      {/* Sticky city quick-chips & mobile filter trigger */}
      <div className="sticky top-[var(--tg-nav-height)] z-20 -mx-4 mt-4 border-b border-border bg-background/95 px-4 py-3 backdrop-blur-md sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-b-0 lg:bg-transparent lg:px-0 lg:py-0 lg:pt-5 lg:backdrop-blur-none">
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => {
              setCity("");
              setPage(1);
            }}
            className={cn(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.97]",
              !city
                ? "border-primary bg-primary text-primary-foreground shadow-[var(--tg-shadow-xs)]"
                : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
            )}
          >
            All cities
          </button>
          {SUPPORTED_CITIES.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setCity(c === city ? "" : c);
                setPage(1);
              }}
              className={cn(
                "shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition active:scale-[0.97]",
                city === c
                  ? "border-primary bg-primary text-primary-foreground shadow-[var(--tg-shadow-xs)]"
                  : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
              )}
            >
              {c}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setFiltersOpen(true)}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3.5 py-1.5 text-xs font-semibold text-foreground shadow-[var(--tg-shadow-xs)] transition hover:bg-surface-muted lg:hidden"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
          </button>
        </div>
      </div>

      {/* Desktop Filter Bar */}
      <div className="mt-4 hidden gap-3 rounded-xl border border-border bg-surface p-4 shadow-[var(--tg-shadow-xs)] lg:grid lg:grid-cols-5">
        <Select
          aria-label="Filter by cuisine"
          value={cuisine}
          onChange={(e) => {
            setCuisine(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All cuisines</option>
          {SUPPORTED_CUISINES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Minimum rating"
          value={minRating}
          onChange={(e) => {
            setMinRating(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any rating</option>
          <option value="3.5">3.5+ stars</option>
          <option value="4">4.0+ stars</option>
          <option value="4.5">4.5+ stars</option>
        </Select>

        <Select
          aria-label="Maximum price band"
          value={maxPriceBand}
          onChange={(e) => {
            setMaxPriceBand(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Any price band</option>
          <option value="1">₹ — Budget</option>
          <option value="2">₹₹ — Moderate</option>
          <option value="3">₹₹₹ — Upscale</option>
          <option value="4">₹₹₹₹ — Fine dining</option>
        </Select>

        <Select
          aria-label="Sort restaurants"
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setPage(1);
          }}
        >
          <option value="rating:desc">Highest rated</option>
          <option value="name:asc">Name (A–Z)</option>
          <option value="priceBand:asc">Price: Low to high</option>
          <option value="priceBand:desc">Price: High to low</option>
        </Select>

        <div className="flex items-center justify-between gap-2">
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
            <input
              type="checkbox"
              checked={isOpenOnly}
              onChange={(e) => {
                setIsOpenOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 rounded border-border-strong accent-primary"
            />
            Open now
          </label>
          {activeFilterCount > 0 ? (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-accent hover:underline"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {/* Active Filter Chips */}
      {activeFilterCount > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {search ? (
            <button
              type="button"
              onClick={() => {
                setSearch("");
                setSearchInput("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary-soft px-3 py-1 text-xs font-semibold text-primary hover:bg-primary/15"
            >
              “{search}”
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
          {cuisine ? (
            <button
              type="button"
              onClick={() => {
                setCuisine("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-accent/25 bg-accent-soft px-3 py-1 text-xs font-semibold text-accent hover:opacity-85"
            >
              {cuisine}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
          {minRating ? (
            <button
              type="button"
              onClick={() => {
                setMinRating("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface px-3 py-1 text-xs font-semibold text-foreground"
            >
              {minRating}+ ★
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
          {maxPriceBand ? (
            <button
              type="button"
              onClick={() => {
                setMaxPriceBand("");
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-border-strong bg-surface px-3 py-1 text-xs font-semibold text-foreground"
            >
              Up to {"₹".repeat(Number(maxPriceBand))}
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
          {isOpenOnly ? (
            <button
              type="button"
              onClick={() => {
                setIsOpenOnly(false);
                setPage(1);
              }}
              className="inline-flex items-center gap-1 rounded-full border border-success/25 bg-success-soft px-3 py-1 text-xs font-semibold text-success"
            >
              Open now
              <X className="h-3 w-3" aria-hidden="true" />
            </button>
          ) : null}
        </div>
      ) : null}

      {/* Mobile Bottom Sheet Filter Drawer */}
      <Drawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        side="bottom"
        title="Filter restaurants"
        description="Refine live kitchens across six cities."
      >
        <div className="space-y-4">
          <div>
            <FieldLabel htmlFor="mob-r-cuisine">Cuisine</FieldLabel>
            <Select
              id="mob-r-cuisine"
              value={cuisine}
              onChange={(e) => {
                setCuisine(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="">All cuisines</option>
              {SUPPORTED_CUISINES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="mob-r-rating">Minimum rating</FieldLabel>
            <Select
              id="mob-r-rating"
              value={minRating}
              onChange={(e) => {
                setMinRating(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="">Any rating</option>
              <option value="3.5">3.5+ stars</option>
              <option value="4">4.0+ stars</option>
              <option value="4.5">4.5+ stars</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="mob-r-price">Maximum price band</FieldLabel>
            <Select
              id="mob-r-price"
              value={maxPriceBand}
              onChange={(e) => {
                setMaxPriceBand(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="">Any price band</option>
              <option value="1">₹ — Budget</option>
              <option value="2">₹₹ — Moderate</option>
              <option value="3">₹₹₹ — Upscale</option>
              <option value="4">₹₹₹₹ — Fine dining</option>
            </Select>
          </div>
          <div>
            <FieldLabel htmlFor="mob-r-sort">Sort by</FieldLabel>
            <Select
              id="mob-r-sort"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value);
                setPage(1);
              }}
              className="mt-1.5"
            >
              <option value="rating:desc">Highest rated</option>
              <option value="name:asc">Name (A–Z)</option>
              <option value="priceBand:asc">Price: Low to high</option>
              <option value="priceBand:desc">Price: High to low</option>
            </Select>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-semibold text-foreground">
            <input
              type="checkbox"
              checked={isOpenOnly}
              onChange={(e) => {
                setIsOpenOnly(e.target.checked);
                setPage(1);
              }}
              className="h-4 w-4 accent-primary"
            />
            Open now only
          </label>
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
              Apply filters
            </Button>
          </div>
        </div>
      </Drawer>

      {/* Results */}
      <div className="mt-7">
        {isLoading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <RestaurantCardSkeleton key={idx} featured={idx === 0} />
            ))}
          </div>
        ) : error ? (
          <ErrorState
            title="Could not load restaurants"
            message={error}
            onRetry={() => void refetch()}
          />
        ) : restaurants.length === 0 ? (
          <EmptyState
            title="No restaurants match those filters"
            description="Try widening your rating, price band, or city selection to see more open kitchens."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset all filters
                </Button>
                <Link
                  href="/discover"
                  className={buttonVariants({ variant: "primary", size: "sm" })}
                >
                  Search food items
                </Link>
              </div>
            }
          />
        ) : (
          <>
            <StaggerGrid className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {restaurants.map((restaurant, idx) => (
                <StaggerItem
                  key={restaurant.id}
                  className={
                    page === 1 && idx === 0
                      ? "sm:col-span-2 lg:col-span-2"
                      : undefined
                  }
                >
                  <RestaurantCard
                    restaurant={restaurant}
                    featured={page === 1 && idx === 0}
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
    </div>
  );
}

export default function RestaurantsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-12 sm:px-6 lg:px-8">
          <Skeleton className="h-10 w-64" />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <RestaurantCardSkeleton featured />
            <RestaurantCardSkeleton />
          </div>
        </div>
      }
    >
      <RestaurantsContent />
    </Suspense>
  );
}
