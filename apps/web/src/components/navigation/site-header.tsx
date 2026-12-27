"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Compass,
  Dna,
  LogOut,
  MapPin,
  Menu,
  Package,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/branding/brand-logo";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { AnimatedValue, TG_SPRING } from "@/components/animation/motion-primitives";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { cn } from "@/lib/utils";

const PRIMARY_LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "/restaurants", label: "Restaurants" },
  { href: "/taste-dna", label: "Taste DNA" },
  { href: "/quests", label: "Quests" },
  { href: "/chat", label: "AI Genie" },
  { href: "/orders", label: "Orders", requiresAuth: true },
] as const;

export function SiteHeader() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isAuthenticated, logout } = useAuth();
  const { cart } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const accountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 10);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(e.target as Node)) {
        setAccountOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const isActive = (href: string) => {
    if (href === "/restaurants") {
      return pathname === "/restaurants" || pathname.startsWith("/restaurants/");
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  async function handleLogout() {
    await logout();
    setAccountOpen(false);
    router.push("/");
  }

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-[var(--tg-nav-height)] border-b bg-background/95 backdrop-blur-md transition-[border-color,box-shadow] duration-200",
        scrolled
          ? "border-border-strong shadow-[var(--tg-shadow-sm)]"
          : "border-border",
      )}
    >
      <div className="mx-auto flex h-full max-w-[var(--tg-container-max)] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="rounded-md py-1 focus-visible:outline-2 focus-visible:outline-primary"
          aria-label="Twiggy Genie Home"
        >
          <BrandLogo />
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
          {PRIMARY_LINKS.map((item) => {
            if ("requiresAuth" in item && item.requiresAuth && !isAuthenticated) {
              return null;
            }
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative whitespace-nowrap rounded-md px-3.5 py-2 text-sm font-medium transition-colors",
                  active
                    ? "text-primary font-semibold"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <span className="inline-flex items-center gap-1.5">
                  {item.href === "/chat" ? (
                    <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  ) : null}
                  {item.label}
                </span>
                {active ? (
                  <motion.span
                    layoutId="tg-nav-underline"
                    className="absolute right-3.5 bottom-0 left-3.5 h-[2px] rounded-full bg-primary"
                    transition={{ duration: 0.22, ease: "easeOut" }}
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {isAuthenticated && user?.role === "ADMIN" ? (
            <Link
              href="/admin"
              className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-primary/30 bg-primary px-3 text-xs font-semibold text-primary-foreground transition hover:bg-primary-hover lg:inline-flex"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Admin Portal
            </Link>
          ) : isAuthenticated && user?.role === "RESTAURANT" ? (
            <Link
              href="/restaurant"
              className="hidden h-9 items-center gap-1.5 whitespace-nowrap rounded-md border border-accent/30 bg-accent px-3 text-xs font-semibold text-accent-foreground transition hover:bg-accent-hover lg:inline-flex"
            >
              <Store className="h-3.5 w-3.5" aria-hidden="true" />
              Partner Hub
            </Link>
          ) : null}
          <NotificationBell />
          <Link
            href="/cart"
            aria-label={`Shopping cart${cart.itemCount > 0 ? `, ${cart.itemCount} items` : ", empty"}`}
            className={cn(
              "relative inline-flex h-10 items-center gap-2 rounded-md border px-3 text-sm font-semibold transition-colors",
              isActive("/cart")
                ? "border-primary bg-primary-soft text-primary"
                : "border-border-strong bg-surface text-foreground hover:bg-surface-muted",
            )}
          >
            <ShoppingBag className="h-4 w-4" aria-hidden="true" />
            <span className="hidden sm:inline">Cart</span>
            <span
              className={cn(
                "inline-flex min-w-5 h-5 items-center justify-center overflow-hidden rounded-full px-1.5 text-[11px] font-bold tabular-price transition-colors",
                cart.itemCount > 0
                  ? "bg-accent text-accent-foreground"
                  : "bg-secondary text-muted-foreground",
              )}
            >
              <AnimatedValue value={cart.itemCount} />
            </span>
          </Link>

          {isAuthenticated && user ? (
            <div ref={accountRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                className="inline-flex h-10 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 text-sm font-medium text-foreground transition hover:bg-surface-muted"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-primary-foreground">
                  {user.fullName.charAt(0).toUpperCase()}
                </span>
                <span className="max-w-[110px] truncate">{user.fullName.split(" ")[0]}</span>
                <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
              </button>
              <AnimatePresence>
                {accountOpen ? (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-56 rounded-lg border border-border-strong bg-surface p-1.5 shadow-[var(--tg-shadow-md)]"
                  >
                    <div className="border-b border-border px-3 py-2">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {user.fullName}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{user.email}</p>
                    </div>
                    <Link
                      role="menuitem"
                      href="/profile"
                      className="mt-1 flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground transition hover:bg-surface-muted"
                    >
                      <User className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Profile & Diet
                    </Link>
                    {user.role === "ADMIN" ? (
                      <Link
                        role="menuitem"
                        href="/admin"
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold text-primary transition hover:bg-primary-soft"
                      >
                        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                        Admin Portal
                      </Link>
                    ) : null}
                    {user.role === "RESTAURANT" ? (
                      <Link
                        role="menuitem"
                        href="/restaurant"
                        className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-semibold text-accent transition hover:bg-accent-soft"
                      >
                        <Store className="h-4 w-4" aria-hidden="true" />
                        Partner Hub
                      </Link>
                    ) : null}
                    <Link
                      role="menuitem"
                      href="/addresses"
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground transition hover:bg-surface-muted"
                    >
                      <MapPin className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Addresses
                    </Link>
                    <Link
                      role="menuitem"
                      href="/orders"
                      className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm text-foreground transition hover:bg-surface-muted"
                    >
                      <Package className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                      Order History
                    </Link>
                    <div className="my-1 border-t border-border" />
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-error transition hover:bg-error-soft"
                    >
                      <LogOut className="h-4 w-4" aria-hidden="true" />
                      Sign out
                    </button>
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : (
            <div className="hidden items-center gap-2 md:flex">
              <Link href="/login" className={buttonVariants({ variant: "ghost", size: "sm" })}>
                Sign in
              </Link>
              <Link href="/register" className={buttonVariants({ variant: "primary", size: "sm" })}>
                Get started
              </Link>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border-strong bg-surface text-foreground md:hidden"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {menuOpen ? (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-b border-border bg-surface shadow-[var(--tg-shadow-md)] md:hidden"
          >
            <nav aria-label="Mobile menu" className="flex flex-col gap-1 px-4 py-4">
              <Link
                href="/discover"
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
                Discover
              </Link>
              <Link
                href="/restaurants"
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                Restaurants
              </Link>
              <Link
                href="/taste-dna"
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                <Dna className="h-4 w-4 text-accent" aria-hidden="true" />
                Taste DNA
              </Link>
              <Link
                href="/chat"
                className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
              >
                <Sparkles className="h-4 w-4 text-accent" aria-hidden="true" />
                AI Genie
              </Link>
              {isAuthenticated ? (
                <>
                  <Link
                    href="/orders"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
                  >
                    <Package className="h-4 w-4 text-primary" aria-hidden="true" />
                    Orders
                  </Link>
                  <Link
                    href="/profile"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
                  >
                    <User className="h-4 w-4 text-primary" aria-hidden="true" />
                    Profile & Diet
                  </Link>
                  <Link
                    href="/addresses"
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium text-foreground hover:bg-surface-muted"
                  >
                    <MapPin className="h-4 w-4 text-primary" aria-hidden="true" />
                    Addresses
                  </Link>
                  <div className="my-2 border-t border-border" />
                  <button
                    type="button"
                    onClick={() => void handleLogout()}
                    className="flex items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium text-error hover:bg-error-soft"
                  >
                    <LogOut className="h-4 w-4" aria-hidden="true" />
                    Sign out
                  </button>
                </>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2 border-t border-border pt-3">
                  <Link href="/login" className={buttonVariants({ variant: "outline", size: "md" })}>
                    Sign in
                  </Link>
                  <Link href="/register" className={buttonVariants({ variant: "primary", size: "md" })}>
                    Get started
                  </Link>
                </div>
              )}
            </nav>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </header>
  );
}

export function MobileBottomNav() {
  const pathname = usePathname();
  const { cart } = useCart();

  const items = [
    { href: "/discover", label: "Discover", icon: Compass },
    { href: "/chat", label: "Genie", icon: Sparkles },
    { href: "/cart", label: "Cart", icon: ShoppingBag, badge: cart.itemCount },
    { href: "/orders", label: "Orders", icon: Package },
    { href: "/profile", label: "Profile", icon: User },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed right-0 bottom-0 left-0 z-30 border-t border-border bg-surface/98 backdrop-blur-sm md:hidden"
    >
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex min-h-[60px] flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors",
                  active ? "text-primary font-semibold" : "text-muted-foreground",
                )}
              >
                <span className="relative">
                  {active ? (
                    <motion.span
                      layoutId="tg-bottom-nav-pill"
                      transition={TG_SPRING}
                      className="absolute -inset-x-3 -inset-y-1 rounded-full bg-primary-soft"
                      aria-hidden="true"
                    />
                  ) : null}
                  <Icon
                    className={cn(
                      "relative z-10 h-5 w-5",
                      item.href === "/chat" && active && "text-accent",
                    )}
                    aria-hidden="true"
                  />
                  {item.badge && item.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 z-10 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground tabular-price">
                      {item.badge}
                    </span>
                  ) : null}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
