"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Dna,
  Edit3,
  Heart,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  ThumbsDown,
  ThumbsUp,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { AnimatedValue, TG_EASE } from "@/components/animation/motion-primitives";
import { FloatingCartBar } from "@/components/cart/floating-cart-bar";
import { ProtectedRoute } from "@/components/feedback/protected-route";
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
import { AdventureDial } from "@/components/taste-dna/adventure-dial";
import { TasteOnboarding } from "@/components/taste-dna/taste-onboarding";
import { TasteRadarChart } from "@/components/taste-dna/taste-radar-chart";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FoodImage } from "@/components/ui/food-image";
import { useAuth } from "@/hooks/use-auth";
import { useCart } from "@/hooks/use-cart";
import { api, ApiError } from "@/lib/api-client";
import { getCuisineMedia } from "@/lib/cuisine-media";
import { formatDateTime, formatInr } from "@/lib/formatters";
import { cn } from "@/lib/utils";
import { useToast } from "@/providers/toast-provider";
import type {
  AdventureMode,
  TasteDnaUpdatePayload,
  TasteRecommendationsResponse,
  TasteSummary,
} from "@/types/taste-dna";

function TasteDnaDashboard() {
  const { profile: authProfile } = useAuth();
  const { cart, addItem, updateItem, removeItem, replaceRestaurant, isMutating } =
    useCart();
  const { notify } = useToast();

  const [summary, setSummary] = useState<TasteSummary | null>(null);
  const [recsData, setRecsData] = useState<TasteRecommendationsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingRecs, setIsLoadingRecs] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUpdatingDial, setIsUpdatingDial] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addingDishId, setAddingDishId] = useState<string | null>(null);
  const [pendingReplace, setPendingReplace] = useState<{
    dishId: string;
    dishName: string;
    message: string;
  } | null>(null);

  const loadRecommendations = useCallback(async (mode?: AdventureMode) => {
    setIsLoadingRecs(true);
    try {
      const data = await api.tasteDna.recommendations({
        limit: 9,
        adventureMode: mode,
      });
      setRecsData(data);
    } catch {
      // handled gracefully by summary load
    } finally {
      setIsLoadingRecs(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const sum = await api.tasteDna.get();
      setSummary(sum);
      setShowOnboarding(!sum.profile.onboardingCompleted);
      await loadRecommendations(sum.profile.adventureMode);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : "Could not load your Taste DNA.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [loadRecommendations]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleSaveOnboarding(payload: TasteDnaUpdatePayload) {
    setIsSaving(true);
    try {
      const updated = await api.tasteDna.update(payload);
      setSummary(updated);
      setShowOnboarding(false);
      await loadRecommendations(updated.profile.adventureMode);
      notify({
        tone: "success",
        title: "Taste DNA updated",
        description: "Recommendations now reflect your preferences.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not save Taste DNA",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleDialChange(mode: AdventureMode) {
    setIsUpdatingDial(true);
    try {
      const updated = await api.tasteDna.setAdventureMode(mode);
      setSummary(updated);
      await loadRecommendations(mode);
      notify({
        tone: "info",
        title: `Adventure Dial: ${mode.charAt(0) + mode.slice(1).toLowerCase()}`,
        description: "Re-ranked personalized recommendations.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not switch Adventure Dial",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setIsUpdatingDial(false);
    }
  }

  async function handleFeedback(dishId: string, feedbackType: "LIKE" | "DISLIKE") {
    try {
      const { summary: updated } = await api.tasteDna.recordFeedback({
        dishId,
        feedbackType,
        source: "TASTE_DNA",
      });
      setSummary(updated);
      await loadRecommendations(updated.profile.adventureMode);
      notify({
        tone: feedbackType === "LIKE" ? "success" : "info",
        title: feedbackType === "LIKE" ? "Saved to liked dishes" : "Noted — hidden from picks",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Feedback failed",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  async function handleRemoveFeedback(id: string) {
    try {
      const updated = await api.tasteDna.removeFeedback(id);
      setSummary(updated);
      await loadRecommendations(updated.profile.adventureMode);
      notify({ tone: "info", title: "Feedback removed" });
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not remove feedback",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  async function handleReset() {
    setIsSaving(true);
    try {
      const updated = await api.tasteDna.reset();
      setSummary(updated);
      setResetOpen(false);
      setShowOnboarding(true);
      await loadRecommendations(updated.profile.adventureMode);
      notify({
        tone: "info",
        title: "Taste DNA reset",
        description: "Previous profile archived safely in history.",
      });
    } catch (err) {
      notify({
        tone: "error",
        title: "Reset failed",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  async function handleAddDish(dishId: string, dishName: string) {
    setAddingDishId(dishId);
    try {
      await addItem(dishId, 1);
      // Record subtle add-to-cart learning signal without blocking UI
      void api.tasteDna
        .recordFeedback({ dishId, feedbackType: "ADD_TO_CART", source: "TASTE_DNA" })
        .catch(() => {});
      notify({ tone: "success", title: `Added ${dishName} to cart` });
    } catch (err) {
      if (err instanceof ApiError && err.code === "CART_RESTAURANT_CONFLICT") {
        setPendingReplace({ dishId, dishName, message: err.message });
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
    try {
      await replaceRestaurant(pendingReplace.dishId, 1);
      notify({
        tone: "success",
        title: `Started new cart with ${pendingReplace.dishName}`,
      });
      setPendingReplace(null);
    } catch (err) {
      notify({
        tone: "error",
        title: "Could not replace cart",
        description: err instanceof ApiError ? err.message : "Please try again.",
      });
    }
  }

  if (isLoading) {
    return (
      <div className="mx-auto max-w-[var(--tg-container-max)] px-4 py-10 sm:px-6 lg:px-8">
        <Skeleton className="h-10 w-72" />
        <div className="mt-8 grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-80 rounded-2xl lg:col-span-6" />
          <Skeleton className="h-80 rounded-2xl lg:col-span-6" />
        </div>
        <div className="mt-8 grid gap-5 md:grid-cols-3">
          <DishRowSkeleton />
          <DishRowSkeleton />
          <DishRowSkeleton />
        </div>
      </div>
    );
  }

  if (error || !summary) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <ErrorState
          title="Could not load Taste DNA"
          message={error ?? "Unable to reach the Taste DNA service."}
          onRetry={() => void loadAll()}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[var(--tg-container-max)] px-4 pt-8 pb-28 sm:px-6 sm:pt-10 lg:px-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-accent">
            <Dna className="h-3.5 w-3.5" aria-hidden="true" />
            Genie Taste DNA
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-foreground sm:text-4xl">
            {summary.personality.archetype}
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {summary.personality.summary}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowOnboarding((p) => !p)}
          >
            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
            {showOnboarding ? "Back to dashboard" : "Edit preferences"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setResetOpen(true)}
            className="text-error hover:bg-error-soft hover:text-error"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
        </div>
      </div>

      {/* Hard safety guardrail notice */}
      {authProfile ? (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/20 bg-primary-soft/65 px-4 py-2.5 text-xs text-primary">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            Hard guardrails enforced first: <strong>{authProfile.diet}</strong>
            {authProfile.allergens.length > 0
              ? ` · Excluding ${authProfile.allergens.join(", ")}`
              : ""}
            {authProfile.budget !== null ? ` · Budget ≤ ₹${authProfile.budget}` : ""}
          </span>
          {recsData && recsData.filteredOutBySafety > 0 ? (
            <span className="font-semibold">
              {recsData.filteredOutBySafety} unsafe dish(es) blocked
            </span>
          ) : null}
        </div>
      ) : null}

      <AnimatePresence mode="wait">
        {showOnboarding ? (
          <motion.div
            key="onboarding"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: TG_EASE }}
            className="mt-8"
          >
            <TasteOnboarding
              initial={{
                spicePreference: summary.profile.spicePreference,
                sweetnessPreference: summary.profile.sweetnessPreference,
                tanginessPreference: summary.profile.tanginessPreference,
                savouryPreference: summary.profile.savouryPreference,
                creaminessPreference: summary.profile.creaminessPreference,
                traditionPreference: summary.profile.traditionPreference,
                favouriteCategories: summary.profile.favouriteCategories,
                dislikedIngredients: summary.profile.dislikedIngredients,
                adventureMode: summary.profile.adventureMode,
                cuisines: summary.cuisines
                  .filter((c) => c.explicitScore !== null)
                  .map((c) => ({ cuisine: c.cuisine, score: c.explicitScore ?? 85 })),
              }}
              isSaving={isSaving}
              onComplete={(payload) => void handleSaveOnboarding(payload)}
              onSkipAll={() => setShowOnboarding(false)}
            />
          </motion.div>
        ) : (
          <motion.div
            key="dashboard"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.25, ease: TG_EASE }}
            className="mt-8 space-y-10"
          >
            {/* Visualization + Adventure Dial */}
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-border-strong bg-surface p-6 shadow-[var(--tg-shadow-xs)] lg:col-span-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-accent">
                  Palate Map
                </p>
                <h2 className="mt-1 font-display text-xl font-medium text-foreground">
                  Your Taste DNA profile
                </h2>
                <div className="mt-3">
                  <TasteRadarChart axes={summary.radarAxes} />
                </div>
              </div>

              <div className="flex flex-col gap-6 lg:col-span-6">
                <AdventureDial
                  value={summary.profile.adventureMode}
                  isUpdating={isUpdatingDial}
                  onChange={(mode) => void handleDialChange(mode)}
                />

                {/* Top cuisines & learning stats */}
                <div className="rounded-2xl border border-border bg-surface p-5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-medium text-foreground">
                      Cuisine affinities
                    </h3>
                    <span className="text-[11px] text-subtle-foreground">
                      {summary.stats.likesCount} likes · {summary.stats.ordersLearnedCount} orders learned
                    </span>
                  </div>

                  {summary.cuisines.length === 0 ? (
                    <p className="mt-3 text-xs text-muted-foreground">
                      No cuisines saved yet — edit preferences or like a dish to teach Genie.
                    </p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {summary.cuisines.slice(0, 6).map((c) => (
                        <div key={c.cuisine}>
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-semibold text-foreground">
                              {c.cuisine}
                            </span>
                            <span className="inline-flex items-center gap-2 text-[10px] text-muted-foreground">
                              <Badge tone="neutral">{c.source}</Badge>
                              <span className="font-mono tabular-price">
                                {Math.round(c.preferenceScore)}/100
                              </span>
                            </span>
                          </div>
                          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-secondary">
                            <motion.div
                              initial={false}
                              animate={{ width: `${Math.min(100, Math.max(4, c.preferenceScore))}%` }}
                              transition={{ duration: 0.45, ease: TG_EASE }}
                              className={cn(
                                "h-full rounded-full",
                                c.source === "EXPLICIT"
                                  ? "bg-accent"
                                  : c.source === "INFERRED"
                                    ? "bg-olive"
                                    : "bg-primary",
                              )}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Explainable Personalized Recommendations */}
            <section>
              <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-accent">
                    Personalized For You
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-medium text-foreground sm:text-3xl">
                    Explainable Taste DNA picks
                  </h2>
                </div>
                <Link
                  href="/chat?q=Suggest%20something%20different%20today%20based%20on%20my%20Taste%20DNA."
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <Sparkles className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                  Ask Genie why
                </Link>
              </div>

              {isLoadingRecs ? (
                <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <DishRowSkeleton />
                  <DishRowSkeleton />
                  <DishRowSkeleton />
                </div>
              ) : !recsData || recsData.recommendations.length === 0 ? (
                <EmptyState
                  className="mt-6"
                  title="No safe dishes matched your current filters"
                  description="Your dietary, allergen, dislike, or budget constraints filtered out all candidate dishes."
                />
              ) : (
                <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {recsData.recommendations.map((rec) => {
                    const media = getCuisineMedia(rec.dish.restaurant.cuisine);
                    const cartItem =
                      cart.items.find((i) => i.dishId === rec.dish.id) ?? null;
                    const busy = isMutating || addingDishId === rec.dish.id;

                    return (
                      <article
                        key={rec.dish.id}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-surface tg-card-interactive"
                      >
                        <div className="relative">
                          <FoodImage
                            src={media.src}
                            alt={media.alt}
                            width={520}
                            height={280}
                            zoomOnHover
                            containerClassName="aspect-[16/9] w-full"
                            className="h-full w-full object-cover"
                            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          />
                          <div className="absolute top-2.5 right-2.5 left-2.5 flex items-center justify-between gap-2">
                            <Badge
                              tone={
                                rec.familiarity === "EXPLORATORY"
                                  ? "warning"
                                  : rec.familiarity === "FAMILIAR"
                                    ? "success"
                                    : "info"
                              }
                            >
                              {rec.familiarity === "EXPLORATORY"
                                ? "Exploratory"
                                : rec.familiarity === "FAMILIAR"
                                  ? "Familiar"
                                  : "Balanced"}
                            </Badge>
                            <span className="rounded-full bg-surface-elevated/95 px-2.5 py-0.5 text-xs font-bold text-primary shadow-[var(--tg-shadow-xs)] tabular-price">
                              {rec.matchScore} est. fit
                            </span>
                          </div>
                        </div>

                        <div className="flex flex-1 flex-col justify-between p-4">
                          <div>
                            <DietaryMark
                              vegType={rec.dish.vegType}
                              jainFriendly={rec.dish.jainFriendly}
                            />
                            <div className="mt-2 flex items-start justify-between gap-2">
                              <h3 className="font-display text-lg font-medium leading-snug text-foreground">
                                {rec.dish.name}
                              </h3>
                              <span className="shrink-0 text-base font-bold text-foreground tabular-price">
                                {formatInr(rec.dish.price)}
                              </span>
                            </div>
                            <Link
                              href={`/restaurants/${encodeURIComponent(rec.dish.restaurantId)}`}
                              className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-primary"
                            >
                              <Store className="h-3.5 w-3.5 text-accent" aria-hidden="true" />
                              {rec.dish.restaurant.name} · {rec.dish.restaurant.city}
                            </Link>

                            {/* Explainability reason */}
                            <p className="mt-2.5 rounded-lg border border-border bg-surface-muted/65 p-2.5 text-[11px] leading-relaxed text-foreground">
                              {rec.reason}
                            </p>

                            <div className="mt-2.5 flex flex-wrap items-center gap-3">
                              <SpiceIndicator level={rec.dish.spiceLevel} />
                              <AllergenList allergens={rec.dish.allergens} />
                            </div>
                          </div>

                          <div className="mt-4 flex items-center justify-between gap-2 border-t border-border pt-3">
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                aria-label={`Like ${rec.dish.name}`}
                                onClick={() => void handleFeedback(rec.dish.id, "LIKE")}
                                className={cn(
                                  "flex h-8 w-8 items-center justify-center rounded-md border transition",
                                  rec.userFeedback.liked
                                    ? "border-success bg-success-soft text-success"
                                    : "border-border text-muted-foreground hover:border-success hover:text-success",
                                )}
                              >
                                <ThumbsUp className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Dislike ${rec.dish.name}`}
                                onClick={() => void handleFeedback(rec.dish.id, "DISLIKE")}
                                className="flex h-8 w-8 items-center justify-center rounded-md border border-border text-muted-foreground transition hover:border-error hover:text-error"
                              >
                                <ThumbsDown className="h-3.5 w-3.5" aria-hidden="true" />
                              </button>
                            </div>

                            {cartItem ? (
                              <div className="inline-flex items-center gap-1 rounded-md border border-primary bg-primary-soft p-0.5">
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void (cartItem.quantity - 1 <= 0
                                      ? removeItem(cartItem.id)
                                      : updateItem(cartItem.id, cartItem.quantity - 1))
                                  }
                                  className="flex h-7 w-7 items-center justify-center rounded text-primary hover:bg-white"
                                  aria-label={`Decrease quantity of ${rec.dish.name}`}
                                >
                                  <Minus className="h-3 w-3" aria-hidden="true" />
                                </button>
                                <span className="min-w-6 text-center text-xs font-bold text-primary tabular-price">
                                  <AnimatedValue value={cartItem.quantity} />
                                </span>
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void updateItem(cartItem.id, cartItem.quantity + 1)
                                  }
                                  className="flex h-7 w-7 items-center justify-center rounded text-primary hover:bg-white"
                                  aria-label={`Increase quantity of ${rec.dish.name}`}
                                >
                                  <Plus className="h-3 w-3" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <Button
                                size="sm"
                                disabled={!rec.dish.restaurant.isOpen || busy}
                                isLoading={addingDishId === rec.dish.id}
                                onClick={() =>
                                  void handleAddDish(rec.dish.id, rec.dish.name)
                                }
                              >
                                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                                Add
                              </Button>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Feedback & Learning History */}
            <section className="rounded-2xl border border-border bg-surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Heart className="h-4 w-4 text-accent" aria-hidden="true" />
                  <h2 className="font-display text-xl font-medium text-foreground">
                    Learned signals &amp; feedback
                  </h2>
                </div>
                <span className="text-xs text-subtle-foreground">
                  {summary.recentFeedback.length} recorded interaction(s)
                </span>
              </div>

              {summary.recentFeedback.length === 0 ? (
                <p className="mt-3 text-xs text-muted-foreground">
                  Like, dislike, or order dishes and Genie will refine your recommendations automatically.
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-border">
                  {summary.recentFeedback.slice(0, 12).map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-semibold text-foreground">
                          {item.dishName ?? item.dishId}
                        </span>
                        {item.cuisine ? (
                          <span className="ml-2 text-muted-foreground">· {item.cuisine}</span>
                        ) : null}
                        <span className="ml-2 text-subtle-foreground">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Badge
                          tone={
                            item.feedbackType === "DISLIKE"
                              ? "error"
                              : item.feedbackType === "LIKE" ||
                                  item.feedbackType === "ORDER_COMPLETED"
                                ? "success"
                                : "neutral"
                          }
                        >
                          {item.feedbackType.replace(/_/g, " ")}
                        </Badge>
                        <button
                          type="button"
                          aria-label={`Remove feedback for ${item.dishName ?? item.dishId}`}
                          onClick={() => void handleRemoveFeedback(item.id)}
                          className="rounded p-1 text-subtle-foreground hover:bg-error-soft hover:text-error"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </motion.div>
        )}
      </AnimatePresence>

      <FloatingCartBar />

      {/* Reset confirmation dialog */}
      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset your Taste DNA?"
        description="This clears your explicit answers and learned feedback signals. Your dietary profile & allergy safety settings are NOT changed."
      >
        <div className="flex justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={() => setResetOpen(false)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            size="sm"
            isLoading={isSaving}
            onClick={() => void handleReset()}
          >
            Reset Taste DNA
          </Button>
        </div>
      </Dialog>

      {/* Replace restaurant confirmation dialog */}
      <Dialog
        open={Boolean(pendingReplace)}
        onClose={() => setPendingReplace(null)}
        title="Replace your current cart?"
        description="Your cart contains items from another restaurant."
      >
        <p className="text-sm text-muted-foreground">{pendingReplace?.message}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <Button variant="outline" size="sm" onClick={() => setPendingReplace(null)}>
            Keep current
          </Button>
          <Button variant="accent" size="sm" onClick={() => void handleConfirmReplace()}>
            Replace &amp; add
          </Button>
        </div>
      </Dialog>
    </div>
  );
}

export default function TasteDnaPage() {
  return (
    <ProtectedRoute>
      <TasteDnaDashboard />
    </ProtectedRoute>
  );
}
