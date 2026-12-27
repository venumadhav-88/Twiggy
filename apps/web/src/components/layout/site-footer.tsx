import React from "react";
import Link from "next/link";
import { BrandLogo } from "@/components/branding/brand-logo";
import { SUPPORTED_CITIES } from "@/lib/constants";

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-surface-ink text-[var(--tg-text-on-ink)]">
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5">
            <BrandLogo tone="light" size="md" />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-[var(--tg-text-muted-on-ink)]">
              Thoughtful food discovery across six Indian cities. Dietary-aware filtering,
              transparent pricing, and explicit confirmation before every order.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {SUPPORTED_CITIES.map((city) => (
                <Link
                  key={city}
                  href={`/restaurants?city=${encodeURIComponent(city)}`}
                  className="rounded-sm border border-white/15 px-2.5 py-1 text-xs text-[var(--tg-text-muted-on-ink)] transition hover:border-white/40 hover:text-white"
                >
                  {city}
                </Link>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 md:col-start-7">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-white">
              Explore
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--tg-text-muted-on-ink)]">
              <li>
                <Link href="/discover" className="transition hover:text-white">
                  Discover
                </Link>
              </li>
              <li>
                <Link href="/restaurants" className="transition hover:text-white">
                  Restaurants
                </Link>
              </li>
              <li>
                <Link href="/chat" className="transition hover:text-white">
                  AI Genie
                </Link>
              </li>
              <li>
                <Link href="/cart" className="transition hover:text-white">
                  Your Cart
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-white">
              Account
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--tg-text-muted-on-ink)]">
              <li>
                <Link href="/login" className="transition hover:text-white">
                  Sign in
                </Link>
              </li>
              <li>
                <Link href="/register" className="transition hover:text-white">
                  Create account
                </Link>
              </li>
              <li>
                <Link href="/orders" className="transition hover:text-white">
                  Order history
                </Link>
              </li>
              <li>
                <Link href="/profile" className="transition hover:text-white">
                  Dietary profile
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="font-sans text-xs font-semibold uppercase tracking-[0.14em] text-white">
              Platform
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-[var(--tg-text-muted-on-ink)]">
              <li>
                <Link href="/#how-it-works" className="transition hover:text-white">
                  About
                </Link>
              </li>
              <li>
                <Link href="/#safety" className="transition hover:text-white">
                  Trust & Safety
                </Link>
              </li>
              <li>
                <span className="text-[var(--tg-text-muted-on-ink)]/70">
                  Privacy Policy (placeholder)
                </span>
              </li>
              <li>
                <span className="text-[var(--tg-text-muted-on-ink)]/70">
                  Terms of Service (placeholder)
                </span>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-3 border-t border-white/10 pt-6 text-xs text-[var(--tg-text-muted-on-ink)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Twiggy Genie. All rights reserved.</p>
          <p>
            Dietary and allergen checks reflect recorded menu metadata and are not medical advice.
          </p>
        </div>
      </div>
    </footer>
  );
}
