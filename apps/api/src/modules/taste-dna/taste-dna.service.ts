import { AdventureMode, TasteFeedbackType } from "@twiggy-genie/database";
import { NotFoundError } from "../../shared/errors/app-error.js";
import type { FoodSafetyService } from "../food-safety/food-safety.service.js";
import type { ProfileRepository } from "../profile/profile.repository.js";
import type { TasteDnaRepository } from "./taste-dna.repository.js";
import type {
  TasteCandidateDish,
  TasteCuisinePrefEntity,
  TasteDnaUpdateInput,
  TasteFeedbackEntity,
  TasteFeedbackInput,
  TasteProfileEntity,
  TastePromptContext,
  TasteRecommendation,
  TasteScoreBreakdown,
  TasteSummaryResponse,
} from "./taste-dna.types.js";

const FEEDBACK_WEIGHTS: Record<TasteFeedbackType, number> = {
  [TasteFeedbackType.VIEW]: 1,
  [TasteFeedbackType.ADD_TO_CART]: 2,
  [TasteFeedbackType.ORDER_COMPLETED]: 5,
  [TasteFeedbackType.LIKE]: 6,
  [TasteFeedbackType.DISLIKE]: -10,
  [TasteFeedbackType.RATING]: 0, // computed dynamically from 1..5 rating
};

const MODE_WEIGHTS: Record<
  AdventureMode,
  {
    taste: number;
    cuisine: number;
    history: number;
    ingredient: number;
    exploration: number;
    quality: number;
  }
> = {
  [AdventureMode.COMFORT]: {
    taste: 24,
    cuisine: 34,
    history: 24,
    ingredient: 8,
    exploration: 4,
    quality: 6,
  },
  [AdventureMode.BALANCED]: {
    taste: 24,
    cuisine: 22,
    history: 16,
    ingredient: 10,
    exploration: 18,
    quality: 10,
  },
  [AdventureMode.EXPLORER]: {
    taste: 20,
    cuisine: 8,
    history: 8,
    ingredient: 10,
    exploration: 42,
    quality: 12,
  },
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function feedbackWeight(entry: TasteFeedbackEntity): number {
  if (entry.feedbackType === TasteFeedbackType.RATING) {
    const rating = entry.rating ?? 3;
    return (rating - 3) * 4; // 1=>-8, 2=>-4, 3=>0, 4=>+4, 5=>+8
  }
  return FEEDBACK_WEIGHTS[entry.feedbackType];
}

function deriveArchetype(
  profile: TasteProfileEntity,
  cuisines: TasteCuisinePrefEntity[],
): { archetype: string; summary: string } {
  const spice = profile.spicePreference ?? profile.inferredSpiceScore ?? 2.5;
  const topCuisine = cuisines[0]?.cuisine ?? null;

  if (profile.adventureMode === AdventureMode.EXPLORER || profile.explorationLevel >= 72) {
    return {
      archetype: spice >= 3.5 ? "Spice Trail Explorer" : "Culinary Wanderer",
      summary: topCuisine
        ? `Curiously explores fresh plates beyond ${topCuisine}, balancing bold discovery with your saved safety rules.`
        : "Enjoys discovering unfamiliar cuisines and dishes while keeping dietary guardrails locked.",
    };
  }
  if (profile.adventureMode === AdventureMode.COMFORT || profile.explorationLevel <= 32) {
    return {
      archetype: spice >= 3.5 ? "Bold Comfort Seeker" : "Classic Comfort Lover",
      summary: topCuisine
        ? `Prefers dependable ${topCuisine} favourites and familiar flavour rhythms you already know you enjoy.`
        : "Prioritizes familiar, well-loved comfort dishes tailored to your palate.",
    };
  }
  return {
    archetype: spice >= 3.5 ? "Heat-Balanced Foodie" : "Balanced Palate",
    summary: topCuisine
      ? `Pairs trusted ${topCuisine} picks with thoughtful new dishes matched to your spice and flavour cues.`
      : "Mixes reliable favourites with curated new recommendations inside your dietary profile.",
  };
}

function buildDedupeKey(userId: string, input: TasteFeedbackInput): string | null {
  const day = new Date().toISOString().slice(0, 10);
  switch (input.feedbackType) {
    case TasteFeedbackType.LIKE:
    case TasteFeedbackType.DISLIKE:
    case TasteFeedbackType.RATING:
      return `${userId}:${input.dishId}:${input.feedbackType}`;
    case TasteFeedbackType.VIEW:
    case TasteFeedbackType.ADD_TO_CART:
      return `${userId}:${input.dishId}:${input.feedbackType}:${day}`;
    case TasteFeedbackType.ORDER_COMPLETED:
      return `${userId}:${input.dishId}:ORDER:${input.source ?? day}`;
  }
}

function normalizeDishText(dish: TasteCandidateDish): string {
  return `${dish.name} ${dish.restaurant.cuisine} ${dish.allergens.join(" ")}`.toLowerCase();
}

export class TasteDnaService {
  constructor(
    private readonly repo: TasteDnaRepository,
    private readonly profileRepo: ProfileRepository,
    private readonly foodSafety: FoodSafetyService,
  ) {}

  private async ensureProfile(userId: string): Promise<TasteProfileEntity> {
    const existing = await this.repo.getProfile(userId);
    if (existing) return existing;
    return this.repo.upsertProfile(userId, {});
  }

  private async recomputeLearnedSignals(userId: string): Promise<void> {
    const feedback = await this.repo.listFeedback(userId, 200);
    const ordered = await this.repo.listOrderedDishIds(userId);
    const existingCuisines = await this.repo.listCuisinePrefs(userId);

    const inferredCuisineRaw = new Map<string, number>();
    let spiceWeightedSum = 0;
    let spiceWeightTotal = 0;

    for (const f of feedback) {
      const w = feedbackWeight(f);
      if (f.dish?.cuisine && w !== 0) {
        inferredCuisineRaw.set(
          f.dish.cuisine,
          (inferredCuisineRaw.get(f.dish.cuisine) ?? 0) + w,
        );
      }
      if (f.dish && w > 0) {
        spiceWeightedSum += f.dish.spiceLevel * w;
        spiceWeightTotal += w;
      }
    }

    for (const o of ordered) {
      inferredCuisineRaw.set(
        o.cuisine,
        (inferredCuisineRaw.get(o.cuisine) ?? 0) + Math.min(o.count * 3, 15),
      );
    }

    const allCuisineNames = new Set<string>([
      ...existingCuisines.map((c) => c.cuisine),
      ...inferredCuisineRaw.keys(),
    ]);

    for (const cuisine of allCuisineNames) {
      const existing = existingCuisines.find((c) => c.cuisine === cuisine);
      const rawInferred = inferredCuisineRaw.get(cuisine) ?? 0;
      const inferredScore = clamp(rawInferred * 3.5, -50, 50);
      const explicitScore = existing?.explicitScore ?? null;

      let combined: number;
      let source: "EXPLICIT" | "INFERRED" | "HYBRID";
      if (explicitScore !== null && Math.abs(inferredScore) > 0) {
        combined = clamp(explicitScore * 0.75 + (50 + inferredScore) * 0.25, 0, 100);
        source = "HYBRID";
      } else if (explicitScore !== null) {
        combined = explicitScore;
        source = "EXPLICIT";
      } else {
        combined = clamp(50 + inferredScore, 0, 100);
        source = "INFERRED";
      }

      await this.repo.upsertCuisinePref(userId, {
        cuisine,
        preferenceScore: Math.round(combined * 100) / 100,
        explicitScore,
        inferredScore: Math.round(inferredScore * 100) / 100,
        source,
      });
    }

    const inferredSpice =
      spiceWeightTotal > 0
        ? Math.round((spiceWeightedSum / spiceWeightTotal) * 100) / 100
        : null;

    await this.repo.upsertProfile(userId, {
      inferredSpiceScore: inferredSpice,
    });
  }

  async getSummary(userId: string): Promise<TasteSummaryResponse> {
    const profile = await this.ensureProfile(userId);
    const cuisines = await this.repo.listCuisinePrefs(userId);
    const feedback = await this.repo.listFeedback(userId, 50);
    const historyCount = await this.repo.countHistory(userId);
    const { archetype, summary } = deriveArchetype(profile, cuisines);

    const spiceVal =
      profile.spicePreference ??
      (profile.inferredSpiceScore !== null ? Math.round(profile.inferredSpiceScore) : 0);
    const spiceSource: "explicit" | "inferred" | "unset" =
      profile.spicePreference !== null
        ? "explicit"
        : profile.inferredSpiceScore !== null
          ? "inferred"
          : "unset";

    const radarAxes: TasteSummaryResponse["radarAxes"] = [
      { axis: "Spice", value: spiceVal, max: 5, source: spiceSource },
      {
        axis: "Sweet",
        value: profile.sweetnessPreference ?? 0,
        max: 5,
        source: profile.sweetnessPreference !== null ? "explicit" : "unset",
      },
      {
        axis: "Tangy",
        value: profile.tanginessPreference ?? 0,
        max: 5,
        source: profile.tanginessPreference !== null ? "explicit" : "unset",
      },
      {
        axis: "Savoury",
        value: profile.savouryPreference ?? 0,
        max: 5,
        source: profile.savouryPreference !== null ? "explicit" : "unset",
      },
      {
        axis: "Creamy",
        value: profile.creaminessPreference ?? 0,
        max: 5,
        source: profile.creaminessPreference !== null ? "explicit" : "unset",
      },
      {
        axis: "Adventure",
        value: Math.round((profile.explorationLevel / 100) * 5),
        max: 5,
        source: profile.explicitFields.includes("explorationLevel")
          ? "explicit"
          : "unset",
      },
    ];

    const topDimensions = radarAxes
      .filter((a) => a.source !== "unset")
      .sort((a, b) => b.value - a.value)
      .slice(0, 3)
      .map((a) => ({
        label: a.axis,
        value: a.value,
        source: (a.source === "unset" ? "default" : a.source) as
          | "explicit"
          | "inferred"
          | "default",
      }));

    return {
      profile: {
        onboardingCompleted: profile.onboardingCompleted,
        spicePreference: profile.spicePreference,
        sweetnessPreference: profile.sweetnessPreference,
        tanginessPreference: profile.tanginessPreference,
        savouryPreference: profile.savouryPreference,
        creaminessPreference: profile.creaminessPreference,
        explorationLevel: profile.explorationLevel,
        adventureMode: profile.adventureMode,
        traditionPreference: profile.traditionPreference,
        favouriteIngredients: profile.favouriteIngredients,
        dislikedIngredients: profile.dislikedIngredients,
        favouriteCategories: profile.favouriteCategories,
        inferredSpiceScore: profile.inferredSpiceScore,
        explicitFields: profile.explicitFields,
        updatedAt: profile.updatedAt.toISOString(),
      },
      personality: {
        archetype,
        summary,
        topDimensions,
        estimatedNote:
          "Estimated preference indicators based on your stated answers and recorded interactions — not scientific measurements.",
      },
      radarAxes,
      cuisines: cuisines.map((c) => ({
        cuisine: c.cuisine,
        preferenceScore: c.preferenceScore,
        explicitScore: c.explicitScore,
        inferredScore: c.inferredScore,
        source: c.source,
      })),
      recentFeedback: feedback.map((f) => ({
        id: f.id,
        dishId: f.dishId,
        dishName: f.dish?.name ?? null,
        cuisine: f.dish?.cuisine ?? null,
        feedbackType: f.feedbackType,
        rating: f.rating,
        source: f.source,
        createdAt: f.createdAt.toISOString(),
      })),
      historyCount,
      stats: {
        likesCount: feedback.filter((f) => f.feedbackType === TasteFeedbackType.LIKE)
          .length,
        dislikesCount: feedback.filter(
          (f) => f.feedbackType === TasteFeedbackType.DISLIKE,
        ).length,
        ordersLearnedCount: feedback.filter(
          (f) => f.feedbackType === TasteFeedbackType.ORDER_COMPLETED,
        ).length,
        ratingsCount: feedback.filter(
          (f) => f.feedbackType === TasteFeedbackType.RATING,
        ).length,
      },
    };
  }

  async updateProfile(
    userId: string,
    input: TasteDnaUpdateInput,
  ): Promise<TasteSummaryResponse> {
    const existing = await this.ensureProfile(userId);
    const explicitSet = new Set(existing.explicitFields);

    const track = (field: string, value: unknown) => {
      if (value !== undefined) explicitSet.add(field);
    };

    track("spicePreference", input.spicePreference);
    track("sweetnessPreference", input.sweetnessPreference);
    track("tanginessPreference", input.tanginessPreference);
    track("savouryPreference", input.savouryPreference);
    track("creaminessPreference", input.creaminessPreference);
    track("explorationLevel", input.explorationLevel);
    track("adventureMode", input.adventureMode);
    track("traditionPreference", input.traditionPreference);
    track("favouriteIngredients", input.favouriteIngredients);
    track("dislikedIngredients", input.dislikedIngredients);
    track("favouriteCategories", input.favouriteCategories);

    let derivedExploration = input.explorationLevel;
    if (derivedExploration === undefined && input.adventureMode !== undefined) {
      derivedExploration =
        input.adventureMode === AdventureMode.COMFORT
          ? 25
          : input.adventureMode === AdventureMode.EXPLORER
            ? 85
            : 50;
    }

    await this.repo.upsertProfile(userId, {
      onboardingCompleted:
        input.onboardingCompleted !== undefined
          ? input.onboardingCompleted
          : existing.onboardingCompleted,
      spicePreference: input.spicePreference,
      sweetnessPreference: input.sweetnessPreference,
      tanginessPreference: input.tanginessPreference,
      savouryPreference: input.savouryPreference,
      creaminessPreference: input.creaminessPreference,
      explorationLevel: derivedExploration,
      adventureMode: input.adventureMode,
      traditionPreference: input.traditionPreference,
      favouriteIngredients: input.favouriteIngredients,
      dislikedIngredients: input.dislikedIngredients,
      favouriteCategories: input.favouriteCategories,
      explicitFields: Array.from(explicitSet),
    });

    if (input.cuisines !== undefined) {
      const existingCuisines = await this.repo.listCuisinePrefs(userId);
      const existingByName = new Map(existingCuisines.map((c) => [c.cuisine, c]));
      const selectedNames = new Set(input.cuisines.map((c) => c.cuisine));

      // Clear explicitScore for cuisines removed by user while preserving inferred signals.
      for (const prev of existingCuisines) {
        if (!selectedNames.has(prev.cuisine) && prev.explicitScore !== null) {
          await this.repo.upsertCuisinePref(userId, {
            cuisine: prev.cuisine,
            explicitScore: null,
            inferredScore: prev.inferredScore,
            preferenceScore: clamp(50 + prev.inferredScore, 0, 100),
            source: "INFERRED",
          });
        }
      }

      for (const item of input.cuisines) {
        const prev = existingByName.get(item.cuisine);
        const inferred = prev?.inferredScore ?? 0;
        const combined =
          Math.abs(inferred) > 0
            ? clamp(item.score * 0.75 + (50 + inferred) * 0.25, 0, 100)
            : item.score;
        await this.repo.upsertCuisinePref(userId, {
          cuisine: item.cuisine,
          explicitScore: item.score,
          inferredScore: inferred,
          preferenceScore: Math.round(combined * 100) / 100,
          source: Math.abs(inferred) > 0 ? "HYBRID" : "EXPLICIT",
        });
      }
    }

    const preSnapshot = await this.getSummary(userId);
    await this.repo.addHistory(
      userId,
      input.onboardingCompleted && !existing.onboardingCompleted
        ? "ONBOARDING"
        : "PROFILE_UPDATE",
      {
        profile: preSnapshot.profile,
        cuisines: preSnapshot.cuisines,
      },
    );
    return this.getSummary(userId);
  }

  async setAdventureMode(
    userId: string,
    adventureMode: AdventureMode,
  ): Promise<TasteSummaryResponse> {
    const explorationLevel =
      adventureMode === AdventureMode.COMFORT
        ? 25
        : adventureMode === AdventureMode.EXPLORER
          ? 85
          : 50;
    const summary = await this.updateProfile(userId, {
      adventureMode,
      explorationLevel,
    });
    return summary;
  }

  async recordFeedback(
    userId: string,
    input: TasteFeedbackInput,
  ): Promise<{ feedback: TasteFeedbackEntity; summary: TasteSummaryResponse }> {
    const dish = await this.repo.findDishById(input.dishId);
    if (!dish) {
      throw new NotFoundError(`Dish "${input.dishId}" not found`);
    }

    const dedupeKey = input.dedupeKey ?? buildDedupeKey(userId, input);
    const replaceOppositeType =
      input.feedbackType === TasteFeedbackType.LIKE
        ? TasteFeedbackType.DISLIKE
        : input.feedbackType === TasteFeedbackType.DISLIKE
          ? TasteFeedbackType.LIKE
          : null;

    const feedback = await this.repo.upsertFeedback({
      userId,
      dishId: input.dishId,
      feedbackType: input.feedbackType,
      rating: input.rating ?? null,
      source: input.source ?? "USER",
      dedupeKey,
      replaceOppositeType,
    });

    await this.recomputeLearnedSignals(userId);
    const summary = await this.getSummary(userId);
    return { feedback, summary };
  }

  async removeFeedback(
    userId: string,
    feedbackId: string,
  ): Promise<TasteSummaryResponse> {
    const deleted = await this.repo.deleteFeedback(feedbackId, userId);
    if (!deleted) {
      throw new NotFoundError("Feedback entry not found");
    }
    await this.recomputeLearnedSignals(userId);
    return this.getSummary(userId);
  }

  async resetProfile(userId: string): Promise<TasteSummaryResponse> {
    const prev = await this.getSummary(userId);
    await this.repo.addHistory(userId, "RESET", {
      profile: prev.profile,
      cuisines: prev.cuisines,
    });
    await this.repo.deleteAllCuisinePrefs(userId);
    await this.repo.deleteAllFeedback(userId);
    await this.repo.upsertProfile(userId, {
      onboardingCompleted: false,
      spicePreference: null,
      sweetnessPreference: null,
      tanginessPreference: null,
      savouryPreference: null,
      creaminessPreference: null,
      explorationLevel: 50,
      adventureMode: AdventureMode.BALANCED,
      traditionPreference: null,
      favouriteIngredients: [],
      dislikedIngredients: [],
      favouriteCategories: [],
      inferredSpiceScore: null,
      explicitFields: [],
    });
    return this.getSummary(userId);
  }

  async getRecommendations(
    userId: string,
    options: {
      city?: string;
      limit?: number;
      onlyOpen?: boolean;
      maxPrice?: number;
      adventureMode?: AdventureMode;
    } = {},
  ): Promise<{
    adventureMode: AdventureMode;
    recommendations: TasteRecommendation[];
    filteredOutBySafety: number;
    filteredOutByDislikes: number;
    estimatedNote: string;
  }> {
    const limit = clamp(options.limit ?? 12, 1, 30);
    const taste = await this.ensureProfile(userId);
    const userProfile = await this.profileRepo.findByUserId(userId);
    const cuisines = await this.repo.listCuisinePrefs(userId);
    const feedback = await this.repo.listFeedback(userId, 200);
    const ordered = await this.repo.listOrderedDishIds(userId);

    const effectiveMode = options.adventureMode ?? taste.adventureMode;
    const weights = MODE_WEIGHTS[effectiveMode];
    const effectiveCity = options.city ?? userProfile?.preferredCity ?? undefined;
    const budgetCap =
      options.maxPrice !== undefined
        ? options.maxPrice
        : userProfile?.budget !== null && userProfile?.budget !== undefined
          ? Number(userProfile.budget)
          : undefined;

    const candidates = await this.repo.listCandidateDishes({
      city: effectiveCity,
      onlyOpen: options.onlyOpen,
      maxPrice: budgetCap,
    });

    const cuisineScoreMap = new Map(
      cuisines.map((c) => [c.cuisine.toLowerCase(), c.preferenceScore]),
    );
    const orderedCountMap = new Map(ordered.map((o) => [o.dishId, o.count]));
    const likedDishIds = new Set<string>();
    const dislikedDishIds = new Set<string>();
    const ratingDishMap = new Map<string, number>();

    for (const f of feedback) {
      if (f.feedbackType === TasteFeedbackType.LIKE) likedDishIds.add(f.dishId);
      if (f.feedbackType === TasteFeedbackType.DISLIKE) dislikedDishIds.add(f.dishId);
      if (f.feedbackType === TasteFeedbackType.RATING && f.rating !== null) {
        ratingDishMap.set(f.dishId, f.rating);
      }
    }

    const familiarCuisines = new Set<string>(
      cuisines
        .filter((c) => c.preferenceScore >= 60 || c.explicitScore !== null)
        .map((c) => c.cuisine.toLowerCase()),
    );
    for (const o of ordered) {
      familiarCuisines.add(o.cuisine.toLowerCase());
    }

    const targetSpice =
      taste.spicePreference ??
      taste.inferredSpiceScore ??
      userProfile?.spicePreference ??
      null;

    const likedIng = taste.favouriteIngredients.map((s) => s.toLowerCase());
    const dislikedIng = taste.dislikedIngredients.map((s) => s.toLowerCase());
    const favCategories = taste.favouriteCategories.map((s) => s.toLowerCase());

    let filteredOutBySafety = 0;
    let filteredOutByDislikes = 0;
    const scored: TasteRecommendation[] = [];

    for (const dish of candidates) {
      // HARD SAFETY GATE: Dietary + allergen restrictions ALWAYS override Taste DNA scores.
      if (userProfile) {
        const safety = this.foodSafety.evaluateDishSafety(
          {
            id: dish.id,
            name: dish.name,
            vegType: dish.vegType,
            jainFriendly: dish.jainFriendly,
            allergens: dish.allergens,
          },
          {
            diet: userProfile.diet,
            allergens: userProfile.allergens,
          },
        );
        if (!safety.safe) {
          filteredOutBySafety += 1;
          continue;
        }
      }

      // Skip explicitly disliked dishes.
      if (dislikedDishIds.has(dish.id)) {
        filteredOutByDislikes += 1;
        continue;
      }

      // Check explicitly disliked ingredients strictly against recorded name & allergens.
      const searchable = normalizeDishText(dish);
      if (dislikedIng.some((term) => term && searchable.includes(term))) {
        filteredOutByDislikes += 1;
        continue;
      }

      const cuisineKey = dish.restaurant.cuisine.toLowerCase();
      const cuisinePrefScore = cuisineScoreMap.get(cuisineKey) ?? 50;
      const isFamiliarCuisine = familiarCuisines.has(cuisineKey);
      const isPreviouslyOrdered = (orderedCountMap.get(dish.id) ?? 0) > 0;
      const isLiked = likedDishIds.has(dish.id);
      const dishRating = ratingDishMap.get(dish.id) ?? null;

      // 1. Taste match (spice preference vs actual dataset spiceLevel 0..5).
      let tasteRatio = 0.65;
      const matchingTraits: string[] = [];
      if (targetSpice !== null) {
        const diff = Math.abs(dish.spiceLevel - targetSpice);
        tasteRatio = clamp(1 - diff / 5, 0, 1);
        if (diff <= 1) {
          matchingTraits.push(
            targetSpice >= 3 ? "Matches your spice preference" : "Gentle spice match",
          );
        }
      }

      // 2. Cuisine match.
      const cuisineRatio = clamp(cuisinePrefScore / 100, 0, 1);
      if (cuisinePrefScore >= 65) {
        matchingTraits.push(`${dish.restaurant.cuisine} favourite`);
      }

      // 3. History match (orders, likes, ratings).
      let historyRatio = 0.2;
      if (isLiked) historyRatio = Math.max(historyRatio, 0.9);
      if (isPreviouslyOrdered) historyRatio = Math.max(historyRatio, 0.85);
      if (dishRating !== null) {
        historyRatio = clamp((dishRating - 1) / 4, 0, 1);
      }

      // 4. Recorded ingredient & category match.
      let ingredientRatio = 0.35;
      if (likedIng.some((term) => term && searchable.includes(term))) {
        ingredientRatio = 0.95;
        matchingTraits.push("Matches favourite ingredient");
      } else if (favCategories.some((cat) => cat && searchable.includes(cat))) {
        ingredientRatio = 0.85;
        matchingTraits.push("Favourite category");
      }

      // 5. Exploration fit based on live Adventure Dial mode.
      const isFamiliarDish = isFamiliarCuisine || isPreviouslyOrdered || isLiked;
      let explorationRatio: number;
      if (effectiveMode === AdventureMode.COMFORT) {
        explorationRatio = isFamiliarDish ? 0.95 : 0.15;
      } else if (effectiveMode === AdventureMode.EXPLORER) {
        explorationRatio = !isFamiliarDish ? 1.0 : 0.1;
      } else {
        explorationRatio = isFamiliarDish ? 0.65 : 0.72;
      }

      // 6. Real dish rating quality factor.
      const qualityRatio = clamp((Number(dish.rating) - 2.5) / 2.5, 0, 1);

      const breakdown: TasteScoreBreakdown = {
        tasteMatch: Math.round(tasteRatio * weights.taste * 10) / 10,
        cuisineMatch: Math.round(cuisineRatio * weights.cuisine * 10) / 10,
        historyMatch: Math.round(historyRatio * weights.history * 10) / 10,
        ingredientMatch: Math.round(ingredientRatio * weights.ingredient * 10) / 10,
        explorationFit: Math.round(explorationRatio * weights.exploration * 10) / 10,
        qualityBonus: Math.round(qualityRatio * weights.quality * 10) / 10,
        totalScore: 0,
      };
      breakdown.totalScore = Math.round(
        breakdown.tasteMatch +
          breakdown.cuisineMatch +
          breakdown.historyMatch +
          breakdown.ingredientMatch +
          breakdown.explorationFit +
          breakdown.qualityBonus,
      );

      const familiarity: TasteRecommendation["familiarity"] = isFamiliarDish
        ? effectiveMode === AdventureMode.BALANCED
          ? "FAMILIAR"
          : "FAMILIAR"
        : effectiveMode === AdventureMode.EXPLORER
          ? "EXPLORATORY"
          : "BALANCED";

      // Honest, grounded explanation referencing ONLY real signals.
      const reasons: string[] = [];
      if (isLiked) {
        reasons.push("you liked this dish");
      } else if (dishRating !== null && dishRating >= 4) {
        reasons.push(`you rated it ${dishRating}/5`);
      } else if (isPreviouslyOrdered) {
        reasons.push("you ordered it before");
      }
      if (effectiveMode === AdventureMode.EXPLORER && !isFamiliarDish) {
        reasons.push(
          `it's an exploratory ${dish.restaurant.cuisine} pick outside your usual favourites`,
        );
      } else if (cuisinePrefScore >= 65) {
        reasons.push(`you enjoy ${dish.restaurant.cuisine} food`);
      }
      if (targetSpice !== null && Math.abs(dish.spiceLevel - targetSpice) <= 1) {
        reasons.push(
          `its spice level (${dish.spiceLevel}/5) matches your preference`,
        );
      }
      if (reasons.length === 0) {
        reasons.push(
          `it is a well-rated ${dish.restaurant.cuisine} dish (${dish.rating}★) matching your dietary guardrails`,
        );
      }

      const reason = `Genie recommends this dish because ${reasons.join(" and ")}.`;

      scored.push({
        dish,
        matchScore: clamp(breakdown.totalScore, 1, 99),
        familiarity,
        matchingTraits: matchingTraits.slice(0, 3),
        reason,
        breakdown,
        userFeedback: {
          liked: isLiked,
          disliked: false,
          rating: dishRating,
        },
      });
    }

    // Sort descending by explainable score, diversifying restaurants so results feel rich.
    scored.sort((a, b) => b.breakdown.totalScore - a.breakdown.totalScore);

    const results: TasteRecommendation[] = [];
    const seenPerRestaurant = new Map<string, number>();
    for (const item of scored) {
      if (results.length >= limit) break;
      const count = seenPerRestaurant.get(item.dish.restaurantId) ?? 0;
      if (count >= 2 && scored.length > limit * 2) continue;
      seenPerRestaurant.set(item.dish.restaurantId, count + 1);
      results.push(item);
    }

    return {
      adventureMode: effectiveMode,
      recommendations: results,
      filteredOutBySafety,
      filteredOutByDislikes,
      estimatedNote:
        "Match indicators are estimated from your Taste DNA preferences and recorded menu metadata; dietary and allergen safety rules are always enforced first.",
    };
  }

  async getPromptContext(userId: string): Promise<TastePromptContext | null> {
    try {
      const summary = await this.getSummary(userId);
      const recs = await this.getRecommendations(userId, { limit: 4, onlyOpen: true });
      return {
        adventureMode: summary.profile.adventureMode,
        archetype: summary.personality.archetype,
        spicePreference: summary.profile.spicePreference,
        inferredSpiceScore: summary.profile.inferredSpiceScore,
        topCuisines: summary.cuisines.slice(0, 4).map((c) => c.cuisine),
        dislikedIngredients: summary.profile.dislikedIngredients,
        favouriteCategories: summary.profile.favouriteCategories,
        topRecommendations: recs.recommendations.map((r) => ({
          dishId: r.dish.id,
          dishName: r.dish.name,
          restaurantId: r.dish.restaurantId,
          restaurantName: r.dish.restaurant.name,
          cuisine: r.dish.restaurant.cuisine,
          price: r.dish.price,
          familiarity: r.familiarity,
          reason: r.reason,
        })),
      };
    } catch {
      return null;
    }
  }
}
