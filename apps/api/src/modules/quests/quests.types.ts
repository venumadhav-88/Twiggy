import type { QuestStatus, QuestType, VegType } from "@twiggy-genie/database";

export interface QuestRecommendedDish {
  id: string;
  name: string;
  price: string;
  rating: string;
  spiceLevel: number;
  vegType: VegType;
  jainFriendly: boolean;
  allergens: string[];
  prepMinutes: number;
  restaurantId: string;
  restaurantName: string;
  restaurantCity: string;
  cuisine: string;
}

export interface QuestCandidateDish extends QuestRecommendedDish {
  restaurantIsOpen: boolean;
}

export interface QuestTemplateEntity {
  id: string;
  slug: string;
  type: QuestType;
  title: string;
  description: string;
  xpReward: number;
  targetCount: number;
  maxBudget: number | null;
  minRating: number | null;
  cuisineRequired: boolean;
  newRestaurantRequired: boolean;
  isActive: boolean;
}

export interface UserQuestEntity {
  id: string;
  userId: string;
  templateId: string | null;
  type: QuestType;
  title: string;
  description: string;
  aiNarrative: string | null;
  targetCuisine: string | null;
  targetRestaurantId: string | null;
  targetDishId: string | null;
  maxBudget: number | null;
  minRating: number | null;
  targetCount: number;
  currentCount: number;
  xpReward: number;
  status: QuestStatus;
  periodKey: string;
  dedupeKey: string;
  criteria: Record<string, unknown>;
  recommendedDishes: QuestRecommendedDish[];
  expiresAt: string;
  completedAt: string | null;
  claimedAt: string | null;
  createdAt: string;
}

export interface QuestCompletionEntity {
  id: string;
  userId: string;
  questId: string;
  orderId: string | null;
  qualifyingDishId: string | null;
  qualifyingCuisine: string | null;
  qualifyingTotal: number | null;
  xpAwarded: number;
  idempotencyKey: string;
  verificationNotes: Record<string, unknown>;
  completedAt: string;
}

export interface XpTransactionEntity {
  id: string;
  userId: string;
  questId: string | null;
  orderId: string | null;
  amount: number;
  reason: string;
  idempotencyKey: string;
  createdAt: string;
}

export interface AchievementEntity {
  id: string;
  userId: string;
  badgeCode: string;
  title: string;
  description: string;
  xpBonus: number;
  unlockedAt: string;
}

export interface AchievementCatalogItem {
  badgeCode: string;
  title: string;
  description: string;
  xpBonus: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface UserStreakEntity {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: string | null;
  totalXp: number;
  level: number;
  completedQuestsCount: number;
  exploredCuisinesCount: number;
  updatedAt: string;
}

export interface CuisineExplorerItem {
  cuisine: string;
  explored: boolean;
  orderCount: number;
  availableRestaurants: number;
  starterDishes: QuestRecommendedDish[];
}

export interface VerifiedOrderForQuests {
  orderId: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  cuisine: string;
  status: string;
  total: number;
  items: Array<{
    dishId: string;
    dishName: string;
    unitPrice: number;
    quantity: number;
    rating?: number;
  }>;
  occurredAt: Date;
}

export interface QuestVerificationResult {
  orderId: string;
  verified: boolean;
  reason?: string;
  completedQuests: Array<{
    questId: string;
    title: string;
    xpAwarded: number;
  }>;
  xpAwardedTotal: number;
  unlockedBadges: string[];
}

export interface QuestsDashboardResponse {
  streak: {
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: string | null;
    totalXp: number;
    level: number;
    xpIntoCurrentLevel: number;
    xpForNextLevel: number;
    levelProgressPercent: number;
    completedQuestsCount: number;
    exploredCuisinesCount: number;
  };
  safetyContext: {
    diet: string;
    allergens: string[];
    preferredCity: string | null;
    budget: number | null;
  };
  tasteContext: {
    archetype: string;
    adventureMode: string;
    spicePreference: number | null;
  };
  activeQuests: UserQuestEntity[];
  completedQuests: UserQuestEntity[];
  recentCompletions: QuestCompletionEntity[];
  xpTransactions: XpTransactionEntity[];
  achievements: AchievementCatalogItem[];
  cuisineExplorer: {
    exploredCount: number;
    totalCuisines: number;
    cuisines: CuisineExplorerItem[];
  };
}
