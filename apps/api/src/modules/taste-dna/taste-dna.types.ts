import type { AdventureMode, TasteFeedbackType, VegType } from "@twiggy-genie/database";

export type TraditionPreference = "TRADITIONAL" | "BALANCED" | "EXPERIMENTAL";

export interface TasteCuisinePrefEntity {
  id: string;
  userId: string;
  cuisine: string;
  preferenceScore: number;
  explicitScore: number | null;
  inferredScore: number;
  source: "EXPLICIT" | "INFERRED" | "HYBRID";
  updatedAt: Date;
}

export interface TasteProfileEntity {
  id: string;
  userId: string;
  onboardingCompleted: boolean;
  spicePreference: number | null;
  sweetnessPreference: number | null;
  tanginessPreference: number | null;
  savouryPreference: number | null;
  creaminessPreference: number | null;
  explorationLevel: number;
  adventureMode: AdventureMode;
  traditionPreference: TraditionPreference | null;
  favouriteIngredients: string[];
  dislikedIngredients: string[];
  favouriteCategories: string[];
  inferredSpiceScore: number | null;
  explicitFields: string[];
  createdAt: Date;
  updatedAt: Date;
}

export interface TasteFeedbackEntity {
  id: string;
  userId: string;
  dishId: string;
  feedbackType: TasteFeedbackType;
  rating: number | null;
  source: string;
  dedupeKey: string | null;
  createdAt: Date;
  dish?: {
    id: string;
    name: string;
    vegType: VegType;
    jainFriendly: boolean;
    spiceLevel: number;
    price: string;
    restaurantId: string;
    restaurantName: string;
    cuisine: string;
    city: string;
  };
}

export interface TasteProfileHistoryEntity {
  id: string;
  userId: string;
  reason: string;
  profileSnapshot: Record<string, unknown>;
  createdAt: Date;
}

export interface TasteCandidateDish {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: string;
  prepMinutes: number;
  rating: string;
  restaurant: {
    id: string;
    name: string;
    city: string;
    cuisine: string;
    isOpen: boolean;
    rating: string;
  };
}

export interface TasteScoreBreakdown {
  tasteMatch: number;
  cuisineMatch: number;
  historyMatch: number;
  ingredientMatch: number;
  explorationFit: number;
  qualityBonus: number;
  totalScore: number;
}

export interface TasteRecommendation {
  dish: TasteCandidateDish;
  matchScore: number;
  familiarity: "FAMILIAR" | "BALANCED" | "EXPLORATORY";
  matchingTraits: string[];
  reason: string;
  breakdown: TasteScoreBreakdown;
  userFeedback: {
    liked: boolean;
    disliked: boolean;
    rating: number | null;
  };
}

export interface TasteSummaryResponse {
  profile: {
    onboardingCompleted: boolean;
    spicePreference: number | null;
    sweetnessPreference: number | null;
    tanginessPreference: number | null;
    savouryPreference: number | null;
    creaminessPreference: number | null;
    explorationLevel: number;
    adventureMode: AdventureMode;
    traditionPreference: TraditionPreference | null;
    favouriteIngredients: string[];
    dislikedIngredients: string[];
    favouriteCategories: string[];
    inferredSpiceScore: number | null;
    explicitFields: string[];
    updatedAt: string;
  };
  personality: {
    archetype: string;
    summary: string;
    topDimensions: Array<{ label: string; value: number; source: "explicit" | "inferred" | "default" }>;
    estimatedNote: string;
  };
  radarAxes: Array<{
    axis: string;
    value: number;
    max: number;
    source: "explicit" | "inferred" | "unset";
  }>;
  cuisines: Array<{
    cuisine: string;
    preferenceScore: number;
    explicitScore: number | null;
    inferredScore: number;
    source: "EXPLICIT" | "INFERRED" | "HYBRID";
  }>;
  recentFeedback: Array<{
    id: string;
    dishId: string;
    dishName: string | null;
    cuisine: string | null;
    feedbackType: TasteFeedbackType;
    rating: number | null;
    source: string;
    createdAt: string;
  }>;
  historyCount: number;
  stats: {
    likesCount: number;
    dislikesCount: number;
    ordersLearnedCount: number;
    ratingsCount: number;
  };
}

export interface TasteDnaUpdateInput {
  onboardingCompleted?: boolean;
  spicePreference?: number | null;
  sweetnessPreference?: number | null;
  tanginessPreference?: number | null;
  savouryPreference?: number | null;
  creaminessPreference?: number | null;
  explorationLevel?: number;
  adventureMode?: AdventureMode;
  traditionPreference?: TraditionPreference | null;
  favouriteIngredients?: string[];
  dislikedIngredients?: string[];
  favouriteCategories?: string[];
  cuisines?: Array<{ cuisine: string; score: number }>;
}

export interface TasteFeedbackInput {
  dishId: string;
  feedbackType: TasteFeedbackType;
  rating?: number | null;
  source?: string;
  dedupeKey?: string | null;
}

export interface TastePromptContext {
  adventureMode: AdventureMode;
  archetype: string;
  spicePreference: number | null;
  inferredSpiceScore: number | null;
  topCuisines: string[];
  dislikedIngredients: string[];
  favouriteCategories: string[];
  topRecommendations: Array<{
    dishId: string;
    dishName: string;
    restaurantId: string;
    restaurantName: string;
    cuisine: string;
    price: string;
    familiarity: "FAMILIAR" | "BALANCED" | "EXPLORATORY";
    reason: string;
  }>;
}
