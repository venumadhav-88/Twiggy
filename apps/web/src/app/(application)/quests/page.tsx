"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  Clock,
  Compass,
  Dna,
  Flame,
  Gift,
  History,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  Trophy,
  Wallet,
} from "lucide-react";
import { TG_SPRING } from "@/components/animation/motion-primitives";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { api, ApiError } from "@/lib/api-client";
import { formatDateTime, formatInr } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useToast } from "@/providers/toast-provider";
import type { QuestsDashboard, QuestType } from "@/types/api";

type QuestTab = "missions" | "cuisines" | "achievements" | "history";

const QUEST_TYPE_META: Record<
  QuestType,
  {
    label: string;
    tone: "primary" | "accent" | "success" | "info";
    icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  }
> = {
  DAILY: { label: "Daily Mission", tone: "accent", icon: Flame },
  CUISINE_EXPLORER: { label: "Cuisine Explorer", tone: "primary", icon: Compass },
  BUDGET_CHALLENGE: { label: "Budget Challenge", tone: "success", icon: Wallet },
  SMART_DISCOVERY: { label: "Smart Discovery", tone: "info", icon: Target },
};

const BUDGET_PRESETS = [150, 200, 250, 350, 500];

function timeRemainingLabel(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const totalHours = Math.floor(diffMs / 3600000);
  if (totalHours >= 24) {
    return `${Math.floor(totalHours / 24)}d ${totalHours % 24}h left`;
  }
  const mins = Math.floor((diffMs % 3600000) / 60000);
  return `${totalHours}h ${mins}m left`;
}

export default function QuestsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { addItem } = useCart();
  const { notify } = useToast();

  const [tab, setTab] = useState<QuestTab>("missions");
  const [dashboard, setDashboard] = useState<QuestsDashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [budgetInput, setBudgetInput] = useState("250");
  const [savingBudget, setSavingBudget] = useState(false);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.quests.dashboard();
      setDashboard(data);
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not load Food Quests",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (authLoading || !user) return;
    void loadDashboard();
  }, [authLoading, user, loadDashboard]);

  if (authLoading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-4xl items-center justify-center px-4">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <div className="rounded-3xl border border-border-strong bg-surface p-10 shadow-[var(--tg-shadow-md)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-soft text-primary">
            <Trophy className="h-7 w-7" aria-hidden={true} />
          </div>
          <h1 className="mt-5 font-display text-3xl font-semibold text-foreground">
            Start Your First Food Quest
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Sign in to unlock personalized daily meal missions, Cuisine Explorer tracking,
            smart budget challenges, verified XP rewards, and achievements tailored to your Taste DNA.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/login" className={buttonVariants({ variant: "primary", size: "lg" })}>
              Sign In to Play
            </Link>
            <Link href="/register" className={buttonVariants({ variant: "outline", size: "lg" })}>
              Create Free Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  async function handleGenerateMissions() {
    setGenerating(true);
    try {
      const data = await api.quests.generate({
        includeAiCopy: true,
        ...(Number(budgetInput) >= 100 ? { budgetInr: Number(budgetInput) } : {}),
      });
      setDashboard(data);
      notify({
        tone: "success",
        title: "Missions refreshed",
        description: "Personalized with your Taste DNA and safety rules.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not refresh missions",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setGenerating(false);
    }
  }

  async function handleSetBudget(amount: number) {
    setBudgetInput(String(amount));
    setSavingBudget(true);
    try {
      await api.quests.createBudgetChallenge(amount);
      notify({
        tone: "success",
        title: `Budget Mission updated to ₹${amount}`,
        description: "Showing safe catalog meals within your chosen limit.",
      });
      await loadDashboard();
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not set budget mission",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setSavingBudget(false);
    }
  }

  async function handleClaim(questId: string) {
    try {
      const res = await api.quests.claim(questId);
      notify({
        tone: "success",
        title: `+${res.xpAwarded} XP Claimed!`,
        description: "Your quest reward has been added to your verified XP ledger.",
      });
      await loadDashboard();
    } catch (err) {
      notify({
        tone: "error",
        title: "Claim unavailable",
        description: err instanceof ApiError ? err.message : undefined,
      });
    }
  }

  async function handleAddDishToCart(dishId: string, dishName: string) {
    setAddingDishId(dishId);
    try {
      await addItem(dishId, 1);
      notify({ tone: "success", title: `Added ${dishName} to cart` });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not add dish",
        description: err instanceof ApiError ? err.message : undefined,
      });
    } finally {
      setAddingDishId(null);
    }
  }

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-8 sm:px-6 lg:px-8">
      {/* Hero Banner */}
      <div className="overflow-hidden rounded-3xl border border-border-strong bg-surface-ink p-6 text-[#FAF6F0] sm:p-8">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF6F0]/10 px-3 py-1 text-xs font-semibold text-[#F2A06E]">
                <Trophy className="h-3.5 w-3.5" aria-hidden={true} />
                Genie Food Quests
              </span>
              {dashboard ? (
                <Link
                  href="/taste-dna"
                  className="inline-flex items-center gap-1.5 rounded-full border border-[#FAF6F0]/20 px-3 py-1 text-xs font-medium text-[#FAF6F0]/90 transition hover:bg-[#FAF6F0]/10"
                >
                  <Dna className="h-3.5 w-3.5" aria-hidden={true} />
                  {dashboard.tasteContext.archetype}
                </Link>
              ) : null}
              {dashboard ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/40 px-3 py-1 text-xs font-medium text-[#FAF6F0]">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden={true} />
                  {dashboard.safetyContext.diet}
                  {dashboard.safetyContext.allergens.length > 0
                    ? ` · Excludes ${dashboard.safetyContext.allergens.join(", ")}`
                    : ""}
                </span>
              ) : null}
            </div>
            <h1 className="mt-4 font-display text-3xl font-medium tracking-tight sm:text-4xl">
              Smart Meal Missions
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#FAF6F0]/80">
              AI-personalized missions built from your Taste DNA and real catalog menus.
              XP and badges are awarded only after verified delivered orders — never cancelled or duplicate claims.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={generating}
              onClick={() => void handleGenerateMissions()}
            >
              <RefreshCw
                className={cn("h-4 w-4", generating && "animate-spin")}
                aria-hidden={true}
              />
              {generating ? "Personalizing..." : "Refresh Missions"}
            </Button>
            <Link
              href="/taste-dna"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#FAF6F0]/25 px-3 text-sm font-medium text-[#FAF6F0] transition hover:bg-[#FAF6F0]/10"
            >
              <Dna className="h-4 w-4" aria-hidden={true} />
              Edit Taste DNA
            </Link>
          </div>
        </div>

        {/* XP / Level / Streak Strip */}
        {dashboard ? (
          <div className="mt-7 grid gap-4 border-t border-[#FAF6F0]/15 pt-6 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <div className="flex items-end justify-between text-xs font-medium text-[#FAF6F0]/80">
                <span>
                  Level {dashboard.streak.level} ·{" "}
                  <strong className="text-[#FAF6F0]">{dashboard.streak.totalXp} XP</strong>
                </span>
                <span>
                  {dashboard.streak.xpIntoCurrentLevel} / {dashboard.streak.xpForNextLevel} XP to Level{" "}
                  {dashboard.streak.level + 1}
                </span>
              </div>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-[#FAF6F0]/15">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${dashboard.streak.levelProgressPercent}%` }}
                  transition={{ duration: 0.6, ease: "easeOut" }}
                  className="h-full rounded-full bg-accent"
                />
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-[#FAF6F0]/5 px-4 py-2.5">
              <Flame className="h-5 w-5 text-accent" aria-hidden={true} />
              <div>
                <p className="text-lg font-semibold leading-none">{dashboard.streak.currentStreak}d</p>
                <p className="mt-0.5 text-[11px] text-[#FAF6F0]/70">
                  Streak (Best {dashboard.streak.longestStreak}d)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-[#FAF6F0]/5 px-4 py-2.5">
              <Compass className="h-5 w-5 text-primary-soft" aria-hidden={true} />
              <div>
                <p className="text-lg font-semibold leading-none">
                  {dashboard.cuisineExplorer.exploredCount}/{dashboard.cuisineExplorer.totalCuisines}
                </p>
                <p className="mt-0.5 text-[11px] text-[#FAF6F0]/70">Cuisines Explored</p>
              </div>
            </div>
          </div>
        ) : null}
      </div>

      {/* Tabs */}
      <div className="mt-6 flex gap-1 overflow-x-auto rounded-xl border border-border bg-surface-muted p-1">
        {(
          [
            { id: "missions", label: "Active Missions", icon: Target },
            { id: "cuisines", label: "Cuisine Explorer", icon: Compass },
            { id: "achievements", label: "Achievements", icon: Award },
            { id: "history", label: "XP Ledger", icon: History },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={cn(
                "relative flex shrink-0 items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {active ? (
                <motion.span
                  layoutId="quests-active-tab"
                  transition={TG_SPRING}
                  className="absolute inset-0 rounded-lg border border-border-strong bg-surface shadow-[var(--tg-shadow-xs)]"
                  aria-hidden={true}
                />
              ) : null}
              <Icon className="relative z-10 h-4 w-4" aria-hidden={true} />
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {loading && !dashboard ? (
        <div className="py-20 text-center text-sm text-muted-foreground">
          Loading your personalized Food Quests...
        </div>
      ) : null}

      {/* MISSIONS TAB */}
      {tab === "missions" && dashboard ? (
        <div className="mt-6 space-y-6">
          {/* Interactive Budget Challenge Control */}
          <div className="rounded-2xl border border-border bg-surface p-5">
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 className="flex items-center gap-2 font-display text-lg font-semibold text-foreground">
                  <Wallet className="h-5 w-5 text-success" aria-hidden={true} />
                  Set Your Budget Challenge
                </h2>
                <p className="mt-1 text-xs text-muted-foreground">
                  Choose a comfortable meal ceiling. Genie picks only verified dietary-safe dishes at or under this limit.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {BUDGET_PRESETS.map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    disabled={savingBudget}
                    onClick={() => void handleSetBudget(amt)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                      Number(budgetInput) === amt
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border-strong bg-surface hover:bg-surface-muted",
                    )}
                  >
                    Under ₹{amt}
                  </button>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const v = Number(budgetInput);
                    if (v >= 100 && v <= 5000) void handleSetBudget(v);
                  }}
                  className="flex items-center gap-1.5"
                >
                  <Input
                    type="number"
                    min={100}
                    max={5000}
                    value={budgetInput}
                    onChange={(e) => setBudgetInput(e.target.value)}
                    aria-label="Custom budget in INR"
                    className="h-8 w-24 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline" disabled={savingBudget}>
                    Apply
                  </Button>
                </form>
              </div>
            </div>
          </div>

          {/* Active Quests Grid */}
          <div className="grid gap-5 lg:grid-cols-2">
            {dashboard.activeQuests.map((quest) => {
              const meta = QUEST_TYPE_META[quest.type];
              const Icon = meta.icon;
              const pct = Math.min(
                100,
                Math.round((quest.currentCount / Math.max(1, quest.targetCount)) * 100),
              );
              return (
                <article
                  key={quest.id}
                  className="flex flex-col justify-between rounded-2xl border border-border-strong bg-surface p-6 shadow-[var(--tg-shadow-xs)]"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Badge tone={meta.tone}>
                        <Icon className="h-3 w-3" aria-hidden={true} />
                        {meta.label}
                      </Badge>
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-semibold text-accent">
                          <Sparkles className="h-3.5 w-3.5" aria-hidden={true} />
                          +{quest.xpReward} XP
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" aria-hidden={true} />
                          {timeRemainingLabel(quest.expiresAt)}
                        </span>
                      </div>
                    </div>

                    <h3 className="mt-3 font-display text-xl font-semibold text-foreground">
                      {quest.title}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                      {quest.aiNarrative || quest.description}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {quest.targetCuisine ? (
                        <Badge tone="neutral">Cuisine: {quest.targetCuisine}</Badge>
                      ) : null}
                      {quest.maxBudget !== null ? (
                        <Badge tone="success">Max {formatInr(quest.maxBudget)}</Badge>
                      ) : null}
                      {quest.minRating !== null ? (
                        <Badge tone="primary">Min ★ {quest.minRating.toFixed(1)}</Badge>
                      ) : null}
                    </div>

                    {/* Progress */}
                    <div className="mt-4">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <span>Progress</span>
                        <span>
                          {quest.currentCount} / {quest.targetCount}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Eligible Real Dishes */}
                    {quest.recommendedDishes.length > 0 ? (
                      <div className="mt-5 space-y-2 border-t border-border pt-4">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Verified Eligible Picks
                        </p>
                        {quest.recommendedDishes.slice(0, 3).map((dish) => (
                          <div
                            key={dish.id}
                            className="flex items-center justify-between gap-3 rounded-xl bg-surface-muted/70 px-3 py-2"
                          >
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {dish.name}
                              </p>
                              <p className="truncate text-xs text-muted-foreground">
                                {dish.restaurantName} · {dish.cuisine} · ★ {dish.rating}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-xs font-semibold text-foreground">
                                {formatInr(dish.price)}
                              </span>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={addingDishId === dish.id}
                                onClick={() => void handleAddDishToCart(dish.id, dish.name)}
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden={true} />
                                Add
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {quest.status === "COMPLETED" ? (
                    <Button
                      className="mt-5 w-full"
                      variant="primary"
                      onClick={() => void handleClaim(quest.id)}
                    >
                      <Gift className="h-4 w-4" aria-hidden={true} />
                      Claim +{quest.xpReward} XP Reward
                    </Button>
                  ) : (
                    <p className="mt-5 rounded-lg bg-primary-soft/60 px-3 py-2 text-center text-xs font-medium text-primary">
                      Reward auto-verifies when a qualifying order is marked Delivered
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* CUISINE EXPLORER TAB */}
      {tab === "cuisines" && dashboard ? (
        <div className="mt-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl font-semibold text-foreground">
                Cuisine Discovery Map
              </h2>
              <p className="text-sm text-muted-foreground">
                {dashboard.cuisineExplorer.exploredCount} of{" "}
                {dashboard.cuisineExplorer.totalCuisines} cuisines explored from your verified order history.
              </p>
            </div>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {dashboard.cuisineExplorer.cuisines.map((c) => (
              <div
                key={c.cuisine}
                className={cn(
                  "rounded-2xl border p-5",
                  c.explored
                    ? "border-primary/40 bg-primary-soft/35"
                    : "border-border bg-surface",
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {c.cuisine}
                  </h3>
                  <Badge tone={c.explored ? "success" : "neutral"}>
                    {c.explored ? `Explored (${c.orderCount})` : "Unexplored"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">
                  {c.availableRestaurants} open kitchen{c.availableRestaurants === 1 ? "" : "s"}
                </p>
                {c.starterDishes.length > 0 ? (
                  <div className="mt-4 space-y-1.5 border-t border-border pt-3">
                    {c.starterDishes.slice(0, 2).map((d) => (
                      <div key={d.id} className="flex items-center justify-between text-xs">
                        <span className="truncate pr-2 text-foreground">{d.name}</span>
                        <span className="shrink-0 font-semibold text-primary">
                          {formatInr(d.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* ACHIEVEMENTS TAB */}
      {tab === "achievements" && dashboard ? (
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {dashboard.achievements.map((badge) => (
            <div
              key={badge.badgeCode}
              className={cn(
                "rounded-2xl border p-5 transition",
                badge.unlocked
                  ? "border-accent/50 bg-accent-soft/40"
                  : "border-border bg-surface opacity-75",
              )}
            >
              <div className="flex items-center justify-between">
                <div
                  className={cn(
                    "flex h-10 w-10 items-center justify-center rounded-xl",
                    badge.unlocked
                      ? "bg-accent text-white"
                      : "bg-surface-muted text-muted-foreground",
                  )}
                >
                  {badge.unlocked ? (
                    <Award className="h-5 w-5" aria-hidden={true} />
                  ) : (
                    <Lock className="h-5 w-5" aria-hidden={true} />
                  )}
                </div>
                <Badge tone={badge.unlocked ? "success" : "neutral"}>
                  +{badge.xpBonus} XP
                </Badge>
              </div>
              <h3 className="mt-4 font-display text-lg font-semibold text-foreground">
                {badge.title}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                {badge.description}
              </p>
              {badge.unlocked && badge.unlockedAt ? (
                <p className="mt-3 text-[11px] font-medium text-primary">
                  Unlocked {formatDateTime(badge.unlockedAt)}
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}

      {/* XP LEDGER TAB */}
      {tab === "history" && dashboard ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Completed Missions ({dashboard.completedQuests.length})
            </h2>
            <div className="mt-4 space-y-2.5">
              {dashboard.completedQuests.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No completed missions yet. Place a qualifying order to earn verified XP!
                </p>
              ) : (
                dashboard.completedQuests.map((q) => (
                  <div
                    key={q.id}
                    className="flex items-center justify-between rounded-xl bg-surface-muted/70 px-4 py-3 text-sm"
                  >
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 text-success" aria-hidden={true} />
                      <div>
                        <p className="font-medium text-foreground">{q.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {q.claimedAt ? formatDateTime(q.claimedAt) : ""}
                        </p>
                      </div>
                    </div>
                    <Badge tone="success">+{q.xpReward} XP</Badge>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5">
            <h2 className="font-display text-lg font-semibold text-foreground">
              Verified XP Ledger
            </h2>
            <div className="mt-4 space-y-2">
              {dashboard.xpTransactions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No XP transactions recorded yet.</p>
              ) : (
                dashboard.xpTransactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl border border-border px-4 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-foreground">{tx.reason}</p>
                      <p className="text-muted-foreground">{formatDateTime(tx.createdAt)}</p>
                    </div>
                    <span className="font-semibold text-primary">+{tx.amount} XP</span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
