"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SUPPORTED_CITIES } from "@/lib/constants";

/**
 * Unified location selector + restaurant search bar inspired by high-converting
 * Indian food-delivery platforms, styled in Twiggy Genie's editorial palette.
 */
export function HeroSearchBar() {
  const router = useRouter();
  const [city, setCity] = useState("Bengaluru");
  const [query, setQuery] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city) params.set("city", city);
    if (query.trim()) params.set("search", query.trim());
    router.push(`/discover?${params.toString()}`);
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mt-7 flex flex-col gap-2 rounded-xl border border-border-strong bg-surface-elevated p-2 shadow-[var(--tg-shadow-md)] sm:flex-row sm:items-center"
      role="search"
      aria-label="Search restaurants by city and name"
    >
      <div className="relative flex items-center border-b border-border pb-2 sm:w-44 sm:shrink-0 sm:border-r sm:border-b-0 sm:pr-2 sm:pb-0">
        <MapPin
          className="pointer-events-none ml-2.5 h-4 w-4 shrink-0 text-accent"
          aria-hidden="true"
        />
        <select
          aria-label="Select city"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="h-10 w-full cursor-pointer appearance-none bg-transparent pr-3 pl-2 text-sm font-semibold leading-10 text-foreground focus:outline-none"
        >
          <option value="">All cities</option>
          {SUPPORTED_CITIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>

      <div className="relative flex flex-1 items-center">
        <Search
          className="pointer-events-none ml-2.5 h-4 w-4 shrink-0 text-subtle-foreground"
          aria-hidden="true"
        />
        <input
          type="search"
          aria-label="Search restaurants or dishes"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search biryani, dosa, Chaat Hub…"
          className="h-10 w-full bg-transparent pr-3 pl-2.5 text-sm text-foreground placeholder:text-subtle-foreground focus:outline-none"
        />
      </div>

      <Button type="submit" variant="primary" size="md" className="w-full sm:w-auto">
        Find food
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </Button>
    </form>
  );
}
