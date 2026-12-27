import type { DishWithRestaurant } from "./api";

export type AdventureMode = "COMFORT" | "BALANCED" | "EXPLORER";
export type TraditionPreference = "TRADITIONAL" | "BALANCED" | "EXPERIMENTAL";
export type TasteFeedbackType =
  | "VIEW"
  | "LIKE"
  | "DISLIKE"
  | "ADD_TO_CART"
  | "ORDER_COMPLETED"
  | "RATING";

export interface TasteRadarAxis {
  axis: string;
  value: number;
  max: number;
  source: "explicit" | "inferred" | "unset";
}

export interface TasteCuisinePreference {
  cuisine: string;
  preferenceScore: number;
  explicitScore: number | null;
  inferredScore: number;
  source: "EXPLICIT" | "INFERRED" | "HYBRID";
}

export interface TasteFeedbackItem {
  id: string;
  dishId: string;
  dishName: string | null;
  cuisine: string | null;
  feedbackType: TasteFeedbackType;
  rating: number | null;
  source: string;
  createdAt: string;
}

export interface TasteSummary {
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
    topDimensions: Array<{
      label: string;
      value: number;
      source: "explicit" | "inferred" | "default";
    }>;
    estimatedNote: string;
  };
  radarAxes: TasteRadarAxis[];
  cuisines: TasteCuisinePreference[];
  recentFeedback: TasteFeedbackItem[];
  historyCount: number;
  stats: {
    likesCount: number;
    dislikesCount: number;
    ordersLearnedCount: number;
    ratingsCount: number;
  };
}

export interface TasteRecommendation {
  dish: DishWithRestaurant;
  matchScore: number;
  familiarity: "FAMILIAR" | "BALANCED" | "EXPLORATORY";
  matchingTraits: string[];
  reason: string;
  breakdown: {
    tasteMatch: number;
    cuisineMatch: number;
    historyMatch: number;
    ingredientMatch: number;
    explorationFit: number;
    qualityBonus: number;
    totalScore: number;
  };
  userFeedback: {
    liked: boolean;
    disliked: boolean;
    rating: number | null;
  };
}

export interface TasteRecommendationsResponse {
  adventureMode: AdventureMode;
  recommendations: TasteRecommendation[];
  filteredOutBySafety: number;
  filteredOutByDislikes: number;
  estimatedNote: string;
}

export interface TasteDnaUpdatePayload {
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
