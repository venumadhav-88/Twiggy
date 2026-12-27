import { Diet, QuestStatus, QuestType } from "@twiggy-genie/database";
import { ConflictError, NotFoundError } from "../../shared/errors/app-error.js";
import type { FoodSafetyService } from "../food-safety/food-safety.service.js";
import type { ProfileRepository } from "../profile/profile.repository.js";
import type { TasteDnaService } from "../taste-dna/taste-dna.service.js";
import type { QuestsAiService } from "./quests-ai.service.js";
import { levelFromXp, type QuestsRepository } from "./quests.repository.js";
import type {
  AchievementCatalogItem,
  CuisineExplorerItem,
  QuestCandidateDish,
  QuestRecommendedDish,
  QuestsDashboardResponse,
  QuestVerificationResult,
  UserQuestEntity,
} from "./quests.types.js";

const XP_PER_LEVEL = 250;

const ACHIEVEMENT_CATALOG = [
  {
    badgeCode: "first-quest",
    title: "First Mission Complete",
    description: "Complete and verify your very first Genie Food Quest.",
    xpBonus: 50,
  },
  {
    badgeCode: "cuisine-hopper-3",
    title: "Cuisine Hopper",
    description: "Explore 3 distinct cuisines through verified orders.",
    xpBonus: 100,
  },
  {
    badgeCode: "budget-master",
    title: "Smart Value Tactician",
    description: "Complete a Budget Challenge within your chosen meal limit.",
    xpBonus: 60,
  },
  {
    badgeCode: "streak-3",
    title: "3-Day Flavour Streak",
    description: "Complete quests on 3 consecutive days.",
    xpBonus: 90,
  },
  {
    badgeCode: "explorer-5",
    title: "Taste Trailblazer",
    description: "Complete 5 verified Genie Food Quests.",
    xpBonus: 150,
  },
  {
    badgeCode: "level-3",
    title: "Culinary Adventurer",
    description: "Reach Level 3 through verified food missions.",
    xpBonus: 100,
  },
] as const;

function dayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function weekKey(date = new Date()): string {
  const target = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((target.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

function endOfDayUtc(date = new Date()): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
  );
}

function endOfWeekUtc(date = new Date()): Date {
  const day = date.getUTCDay() || 7;
  const daysLeft = 7 - day;
  return new Date(
    Date.UTC(
      date.getUTCFullYear(),
      date.getUTCMonth(),
      date.getUTCDate() + daysLeft,
      23,
      59,
      59,
      999,
    ),
  );
}

function daysBetweenDateKeys(prev: string, next: string): number {
  const p = Date.parse(`${prev}T00:00:00Z`);
  const n = Date.parse(`${next}T00:00:00Z`);
  return Math.round((n - p) / 86400000);
}

function toRec(d: QuestCandidateDish): QuestRecommendedDish {
  return {
    id: d.id,
    name: d.name,
    price: d.price,
    rating: d.rating,
    spiceLevel: d.spiceLevel,
    vegType: d.vegType,
    jainFriendly: d.jainFriendly,
    allergens: d.allergens,
    prepMinutes: d.prepMinutes,
    restaurantId: d.restaurantId,
    restaurantName: d.restaurantName,
    restaurantCity: d.restaurantCity,
    cuisine: d.cuisine,
  };
}

export class QuestsService {
  constructor(
    private readonly repo: QuestsRepository,
    private readonly profileRepo: ProfileRepository,
    private readonly foodSafety: FoodSafetyService,
    private readonly tasteDnaService: TasteDnaService,
    private readonly aiService: QuestsAiService,
  ) {}

  private async getSafetyProfile(userId: string) {
    const profile = await this.profileRepo.findByUserId(userId);
    return {
      diet: profile?.diet ?? Diet.VEG,
      allergens: profile?.allergens ?? [],
      preferredCity: profile?.preferredCity ?? null,
      budget: profile?.budget !== null && profile?.budget !== undefined ? Number(profile.budget) : null,
    };
  }

  private filterSafeDishes(
    dishes: QuestCandidateDish[],
    safety: { diet: Diet; allergens: string[] },
    maxBudget?: number | null,
  ): QuestCandidateDish[] {
    return dishes.filter((d) => {
      const check = this.foodSafety.evaluateDishSafety(
        {
          id: d.id,
          name: d.name,
          vegType: d.vegType,
          jainFriendly: d.jainFriendly,
          allergens: d.allergens,
        },
        {
          diet: safety.diet,
          allergens: safety.allergens,
        },
      );
      if (!check.safe) return false;
      if (maxBudget !== null && maxBudget !== undefined && Number(d.price) > maxBudget) {
        return false;
      }
      return true;
    });
  }

  private buildCuisineExplorer(
    safeDishes: QuestCandidateDish[],
    cuisineOrderCounts: Map<string, number>,
  ): { exploredCount: number; totalCuisines: number; cuisines: CuisineExplorerItem[] } {
    const byCuisine = new Map<
      string,
      { restaurants: Set<string>; dishes: QuestCandidateDish[] }
    >();

    for (const d of safeDishes) {
      const bucket = byCuisine.get(d.cuisine) ?? {
        restaurants: new Set<string>(),
        dishes: [],
      };
      bucket.restaurants.add(d.restaurantId);
      bucket.dishes.push(d);
      byCuisine.set(d.cuisine, bucket);
    }

    const cuisines: CuisineExplorerItem[] = [...byCuisine.entries()]
      .map(([cuisine, bucket]) => {
        const orderCount = cuisineOrderCounts.get(cuisine) ?? 0;
        return {
          cuisine,
          explored: orderCount > 0,
          orderCount,
          availableRestaurants: bucket.restaurants.size,
          starterDishes: bucket.dishes
            .sort((a, b) => Number(b.rating) - Number(a.rating))
            .slice(0, 3)
            .map(toRec),
        };
      })
      .sort((a, b) => {
        if (a.explored !== b.explored) return a.explored ? 1 : -1;
        return b.availableRestaurants - a.availableRestaurants;
      });

    const exploredCount = cuisines.filter((c) => c.explored).length;
    return { exploredCount, totalCuisines: cuisines.length, cuisines };
  }

  async generateQuests(
    userId: string,
    options: { budgetInr?: number; includeAiCopy?: boolean; now?: Date } = {},
  ): Promise<UserQuestEntity[]> {
    const now = options.now ?? new Date();
    const today = dayKey(now);
    const week = weekKey(now);
    await this.repo.expireStaleQuests(userId, now);

    const [safety, taste, templates, history, rawDishes] = await Promise.all([
      this.getSafetyProfile(userId),
      this.tasteDnaService.getSummary(userId),
      this.repo.listTemplates(),
      this.repo.listDeliveredOrderHistory(userId),
      this.repo.listCandidateDishes(null),
    ]);

    const cityCandidates = safety.preferredCity
      ? rawDishes.filter(
          (d) => d.restaurantCity.toLowerCase() === safety.preferredCity!.toLowerCase(),
        )
      : rawDishes;
    const basePool = cityCandidates.length >= 12 ? cityCandidates : rawDishes;
    const safeDishes = this.filterSafeDishes(basePool, safety, null);
    const preferredBudget = options.budgetInr ?? safety.budget ?? 250;
    const useAi = options.includeAiCopy !== false;

    const templateByType = new Map(templates.map((t) => [t.type, t]));
    const created: UserQuestEntity[] = [];

    // 1. DAILY FOOD QUEST (Taste DNA aligned)
    if (safeDishes.length > 0) {
      const targetSpice = taste.profile.spicePreference ?? 3;
      const dailySorted = [...safeDishes].sort((a, b) => {
        const diffA = Math.abs(a.spiceLevel - targetSpice);
        const diffB = Math.abs(b.spiceLevel - targetSpice);
        if (diffA !== diffB) return diffA - diffB;
        return Number(b.rating) - Number(a.rating);
      });
      const picks = dailySorted.slice(0, 3);
      const top = picks[0]!;
      const tpl = templateByType.get(QuestType.DAILY);
      const title = `Daily Pick: ${top.cuisine} Flavour Match`;
      const narrative = useAi
        ? await this.aiService.generateMissionNarrative({
            questType: QuestType.DAILY,
            title,
            targetCuisine: top.cuisine,
            maxBudget: safety.budget,
            archetype: taste.personality.archetype,
            sampleDishName: top.name,
            sampleRestaurantName: top.restaurantName,
            diet: safety.diet,
          })
        : null;

      created.push(
        await this.repo.createUserQuestIfAbsent({
          userId,
          templateId: tpl?.id ?? null,
          type: QuestType.DAILY,
          title,
          description: `Order any verified ${safety.diet.toLowerCase()}-safe dish rated 4.0★ or higher to match your ${taste.personality.archetype} palate.`,
          aiNarrative: narrative,
          targetCuisine: null,
          targetRestaurantId: null,
          targetDishId: top.id,
          maxBudget: safety.budget,
          minRating: 4.0,
          targetCount: 1,
          xpReward: tpl?.xpReward ?? 80,
          periodKey: today,
          dedupeKey: `${userId}:DAILY:${today}:primary`,
          criteria: { minRating: 4.0, diet: safety.diet, spiceTarget: targetSpice },
          recommendedDishes: picks.map(toRec),
          expiresAt: endOfDayUtc(now),
        }),
      );
    }

    // 2. CUISINE EXPLORER (Unexplored cuisine from live DB)
    const explorer = this.buildCuisineExplorer(safeDishes, history.cuisineOrderCounts);
    const unexplored = explorer.cuisines.find((c) => !c.explored && c.starterDishes.length > 0);
    if (unexplored) {
      const tpl = templateByType.get(QuestType.CUISINE_EXPLORER);
      const title = `Explore ${unexplored.cuisine} Cuisine`;
      const sample = unexplored.starterDishes[0]!;
      const narrative = useAi
        ? await this.aiService.generateMissionNarrative({
            questType: QuestType.CUISINE_EXPLORER,
            title,
            targetCuisine: unexplored.cuisine,
            maxBudget: safety.budget,
            archetype: taste.personality.archetype,
            sampleDishName: sample.name,
            sampleRestaurantName: sample.restaurantName,
            diet: safety.diet,
          })
        : null;

      created.push(
        await this.repo.createUserQuestIfAbsent({
          userId,
          templateId: tpl?.id ?? null,
          type: QuestType.CUISINE_EXPLORER,
          title,
          description: `Step outside your usual picks and complete a verified ${unexplored.cuisine} order matching your ${safety.diet} profile.`,
          aiNarrative: narrative,
          targetCuisine: unexplored.cuisine,
          targetRestaurantId: null,
          targetDishId: sample.id,
          maxBudget: safety.budget,
          minRating: 3.8,
          targetCount: 1,
          xpReward: tpl?.xpReward ?? 120,
          periodKey: week,
          dedupeKey: `${userId}:CUISINE_EXPLORER:${week}:primary`,
          criteria: { targetCuisine: unexplored.cuisine, minRating: 3.8 },
          recommendedDishes: unexplored.starterDishes.slice(0, 3),
          expiresAt: endOfWeekUtc(now),
        }),
      );
    }

    // 3. BUDGET CHALLENGE (strictly <= preferredBudget)
    const budgetPool = safeDishes
      .filter((d) => Number(d.price) <= preferredBudget)
      .sort((a, b) => Number(b.rating) - Number(a.rating));
    if (budgetPool.length > 0) {
      const tpl = templateByType.get(QuestType.BUDGET_CHALLENGE);
      const picks = budgetPool.slice(0, 3);
      const title = `Smart Meal Under ₹${Math.round(preferredBudget)}`;
      const narrative = useAi
        ? await this.aiService.generateMissionNarrative({
            questType: QuestType.BUDGET_CHALLENGE,
            title,
            targetCuisine: picks[0]!.cuisine,
            maxBudget: Math.round(preferredBudget),
            archetype: taste.personality.archetype,
            sampleDishName: picks[0]!.name,
            sampleRestaurantName: picks[0]!.restaurantName,
            diet: safety.diet,
          })
        : null;

      created.push(
        await this.repo.createUserQuestIfAbsent({
          userId,
          templateId: tpl?.id ?? null,
          type: QuestType.BUDGET_CHALLENGE,
          title,
          description: `Complete a verified dietary-safe order with total ≤ ₹${Math.round(preferredBudget)}. Value first, never overspend.`,
          aiNarrative: narrative,
          targetCuisine: null,
          targetRestaurantId: null,
          targetDishId: picks[0]!.id,
          maxBudget: Math.round(preferredBudget),
          minRating: null,
          targetCount: 1,
          xpReward: tpl?.xpReward ?? 100,
          periodKey: week,
          dedupeKey: `${userId}:BUDGET_CHALLENGE:${week}:primary`,
          criteria: { maxOrderTotal: Math.round(preferredBudget) },
          recommendedDishes: picks.map(toRec),
          expiresAt: endOfWeekUtc(now),
        }),
      );
    }

    // 4. SMART DISCOVERY (Unexplored restaurant)
    const newKitchenDishes = safeDishes
      .filter((d) => !history.deliveredRestaurantIds.has(d.restaurantId) && Number(d.rating) >= 4.0)
      .sort((a, b) => Number(b.rating) - Number(a.rating));
    if (newKitchenDishes.length > 0) {
      const tpl = templateByType.get(QuestType.SMART_DISCOVERY);
      const uniqueByRest: QuestCandidateDish[] = [];
      const seenR = new Set<string>();
      for (const d of newKitchenDishes) {
        if (seenR.has(d.restaurantId)) continue;
        seenR.add(d.restaurantId);
        uniqueByRest.push(d);
        if (uniqueByRest.length >= 3) break;
      }
      const lead = uniqueByRest[0]!;
      const title = `Try a New Kitchen: ${lead.restaurantName}`;
      const narrative = useAi
        ? await this.aiService.generateMissionNarrative({
            questType: QuestType.SMART_DISCOVERY,
            title,
            targetCuisine: lead.cuisine,
            maxBudget: safety.budget,
            archetype: taste.personality.archetype,
            sampleDishName: lead.name,
            sampleRestaurantName: lead.restaurantName,
            diet: safety.diet,
          })
        : null;

      created.push(
        await this.repo.createUserQuestIfAbsent({
          userId,
          templateId: tpl?.id ?? null,
          type: QuestType.SMART_DISCOVERY,
          title,
          description: `Order a verified meal from any restaurant you have never ordered from before (${lead.restaurantName} is a top safe pick).`,
          aiNarrative: narrative,
          targetCuisine: null,
          targetRestaurantId: null,
          targetDishId: lead.id,
          maxBudget: safety.budget,
          minRating: 4.0,
          targetCount: 1,
          xpReward: tpl?.xpReward ?? 110,
          periodKey: week,
          dedupeKey: `${userId}:SMART_DISCOVERY:${week}:primary`,
          criteria: { newRestaurantRequired: true, minRating: 4.0 },
          recommendedDishes: uniqueByRest.map(toRec),
          expiresAt: endOfWeekUtc(now),
        }),
      );
    }

    return created;
  }

  async createOrUpdateBudgetChallenge(
    userId: string,
    budgetInr: number,
    now = new Date(),
  ): Promise<UserQuestEntity> {
    const safeBudget = Math.max(100, Math.min(5000, Math.round(budgetInr)));
    const week = weekKey(now);
    const [safety, taste, templates, rawDishes] = await Promise.all([
      this.getSafetyProfile(userId),
      this.tasteDnaService.getSummary(userId),
      this.repo.listTemplates(),
      this.repo.listCandidateDishes(null),
    ]);

    const preferred = safety.preferredCity
      ? rawDishes.filter(
          (d) => d.restaurantCity.toLowerCase() === safety.preferredCity!.toLowerCase(),
        )
      : rawDishes;
    const pool = preferred.length >= 8 ? preferred : rawDishes;
    const safeUnderBudget = this.filterSafeDishes(pool, safety, safeBudget).sort(
      (a, b) => Number(b.rating) - Number(a.rating),
    );
    if (safeUnderBudget.length === 0) {
      throw new NotFoundError(
        `No ${safety.diet}-safe dishes found under ₹${safeBudget}. Try increasing your budget slightly.`,
      );
    }

    const picks = safeUnderBudget.slice(0, 4);
    const tpl = templates.find((t) => t.type === QuestType.BUDGET_CHALLENGE);
    const title = `Smart Meal Under ₹${safeBudget}`;
    const narrative = await this.aiService.generateMissionNarrative({
      questType: QuestType.BUDGET_CHALLENGE,
      title,
      targetCuisine: picks[0]!.cuisine,
      maxBudget: safeBudget,
      archetype: taste.personality.archetype,
      sampleDishName: picks[0]!.name,
      sampleRestaurantName: picks[0]!.restaurantName,
      diet: safety.diet,
    });

    return this.repo.upsertBudgetQuest({
      userId,
      templateId: tpl?.id ?? null,
      type: QuestType.BUDGET_CHALLENGE,
      title,
      description: `Complete a verified dietary-safe order with total ≤ ₹${safeBudget}.`,
      aiNarrative: narrative,
      targetCuisine: null,
      targetRestaurantId: null,
      targetDishId: picks[0]!.id,
      maxBudget: safeBudget,
      minRating: null,
      targetCount: 1,
      xpReward: tpl?.xpReward ?? 100,
      periodKey: week,
      dedupeKey: `${userId}:BUDGET_CHALLENGE:${week}:primary`,
      criteria: { maxOrderTotal: safeBudget },
      recommendedDishes: picks.map(toRec),
      expiresAt: endOfWeekUtc(now),
    });
  }

  async getCuisineExplorer(userId: string, city?: string) {
    const safety = await this.getSafetyProfile(userId);
    const [history, rawDishes] = await Promise.all([
      this.repo.listDeliveredOrderHistory(userId),
      this.repo.listCandidateDishes(city ?? safety.preferredCity),
    ]);
    const safeDishes = this.filterSafeDishes(rawDishes, safety, null);
    return this.buildCuisineExplorer(safeDishes, history.cuisineOrderCounts);
  }

  async getDashboard(userId: string, now = new Date()): Promise<QuestsDashboardResponse> {
    await this.repo.expireStaleQuests(userId, now);
    let quests = await this.repo.listUserQuests(userId);
    const activeCount = quests.filter((q) => q.status === QuestStatus.ACTIVE).length;
    if (activeCount === 0) {
      await this.generateQuests(userId, { includeAiCopy: false, now });
      quests = await this.repo.listUserQuests(userId);
    }

    const [
      streak,
      safety,
      taste,
      completions,
      xpTransactions,
      unlockedAchievements,
      cuisineExplorer,
    ] = await Promise.all([
      this.repo.getStreak(userId),
      this.getSafetyProfile(userId),
      this.tasteDnaService.getSummary(userId),
      this.repo.listCompletions(userId, 20),
      this.repo.listXpTransactions(userId, 25),
      this.repo.listAchievements(userId),
      this.getCuisineExplorer(userId),
    ]);

    const unlockedMap = new Map(unlockedAchievements.map((a) => [a.badgeCode, a]));
    const achievements: AchievementCatalogItem[] = ACHIEVEMENT_CATALOG.map((cat) => {
      const hit = unlockedMap.get(cat.badgeCode);
      return {
        ...cat,
        unlocked: Boolean(hit),
        unlockedAt: hit?.unlockedAt ?? null,
      };
    });

    const level = levelFromXp(streak.totalXp);
    const xpIntoCurrentLevel = streak.totalXp % XP_PER_LEVEL;

    return {
      streak: {
        currentStreak: streak.currentStreak,
        longestStreak: streak.longestStreak,
        lastActivityDate: streak.lastActivityDate,
        totalXp: streak.totalXp,
        level,
        xpIntoCurrentLevel,
        xpForNextLevel: XP_PER_LEVEL,
        levelProgressPercent: Math.round((xpIntoCurrentLevel / XP_PER_LEVEL) * 100),
        completedQuestsCount: streak.completedQuestsCount,
        exploredCuisinesCount: Math.max(
          streak.exploredCuisinesCount,
          cuisineExplorer.exploredCount,
        ),
      },
      safetyContext: safety,
      tasteContext: {
        archetype: taste.personality.archetype,
        adventureMode: taste.profile.adventureMode,
        spicePreference: taste.profile.spicePreference,
      },
      activeQuests: quests.filter(
        (q) => q.status === QuestStatus.ACTIVE || q.status === QuestStatus.COMPLETED,
      ),
      completedQuests: quests.filter((q) => q.status === QuestStatus.CLAIMED),
      recentCompletions: completions,
      xpTransactions,
      achievements,
      cuisineExplorer,
    };
  }

  /**
   * Trusted backend-only verifier triggered on verified DELIVERED orders.
   * Never awards XP for cancelled, unverified, or duplicate orders.
   */
  async verifyAndRewardOrder(orderId: string, now = new Date()): Promise<QuestVerificationResult> {
    const order = await this.repo.getVerifiedOrderById(orderId);
    if (!order) {
      return {
        orderId,
        verified: false,
        reason: "Order not found.",
        completedQuests: [],
        xpAwardedTotal: 0,
        unlockedBadges: [],
      };
    }

    if (order.status !== "DELIVERED") {
      return {
        orderId,
        verified: false,
        reason: `Order status "${order.status}" is not eligible for quest rewards.`,
        completedQuests: [],
        xpAwardedTotal: 0,
        unlockedBadges: [],
      };
    }

    await this.repo.expireStaleQuests(order.userId, now);
    const [quests, history, currentStreak] = await Promise.all([
      this.repo.listUserQuests(order.userId),
      this.repo.listDeliveredOrderHistory(order.userId),
      this.repo.getStreak(order.userId),
    ]);

    const activeQuests = quests.filter((q) => q.status === QuestStatus.ACTIVE);
    if (activeQuests.length === 0) {
      return {
        orderId,
        verified: true,
        reason: "No active quests to evaluate.",
        completedQuests: [],
        xpAwardedTotal: 0,
        unlockedBadges: [],
      };
    }

    const today = dayKey(now);
    const maxItemRating = order.items.reduce(
      (max, item) => Math.max(max, item.rating ?? 0),
      0,
    );
    const prevOrdersAtSameRest = history.deliveredRestaurantIds.has(order.restaurantId);
    const exploredCuisinesCount = history.cuisineOrderCounts.size;

    const completedQuests: QuestVerificationResult["completedQuests"] = [];
    const unlockedBadges: string[] = [];
    let xpAwardedTotal = 0;
    let runningCompletedCount = currentStreak.completedQuestsCount;
    let runningStreak = currentStreak.currentStreak;
    let runningLongest = currentStreak.longestStreak;
    let lastDate = currentStreak.lastActivityDate;
    let budgetQuestCompleted = false;

    for (const quest of activeQuests) {
      let qualifies = true;
      const notes: Record<string, unknown> = { orderId: order.orderId, total: order.total };

      if (quest.minRating !== null && maxItemRating < quest.minRating) {
        qualifies = false;
      }
      if (quest.maxBudget !== null && order.total > quest.maxBudget) {
        qualifies = false;
      }
      if (
        quest.targetCuisine &&
        order.cuisine.toLowerCase() !== quest.targetCuisine.toLowerCase()
      ) {
        qualifies = false;
      }
      if (
        quest.type === QuestType.SMART_DISCOVERY &&
        Boolean(quest.criteria.newRestaurantRequired) &&
        prevOrdersAtSameRest &&
        history.deliveredRestaurantIds.size > 1
      ) {
        qualifies = false;
      }
      if (!qualifies) continue;

      if (lastDate === null) {
        runningStreak = 1;
      } else {
        const diff = daysBetweenDateKeys(lastDate, today);
        if (diff === 1) runningStreak += 1;
        else if (diff > 1) runningStreak = 1;
      }
      runningLongest = Math.max(runningLongest, runningStreak);
      lastDate = today;
      runningCompletedCount += 1;

      const idempotencyKey = `quest:${quest.id}:order:${order.orderId}`;
      const txResult = await this.repo.recordCompletionAndAwardXp({
        userId: order.userId,
        questId: quest.id,
        orderId: order.orderId,
        qualifyingDishId: order.items[0]?.dishId ?? null,
        qualifyingCuisine: order.cuisine,
        qualifyingTotal: order.total,
        xpAwarded: quest.xpReward,
        reason: `Quest Completed: ${quest.title}`,
        idempotencyKey,
        verificationNotes: notes,
        nextStreak: {
          currentStreak: runningStreak,
          longestStreak: runningLongest,
          lastActivityDate: today,
          exploredCuisinesCount,
        },
        newCompletedCount: runningCompletedCount,
        now,
      });

      if (txResult.awarded) {
        xpAwardedTotal += quest.xpReward;
        completedQuests.push({
          questId: quest.id,
          title: quest.title,
          xpAwarded: quest.xpReward,
        });
        if (quest.type === QuestType.BUDGET_CHALLENGE) budgetQuestCompleted = true;
      }
    }

    // Unlock milestone achievements idempotently
    const latestStreak = await this.repo.getStreak(order.userId);
    const checks: Array<{ badgeCode: string; condition: boolean }> = [
      { badgeCode: "first-quest", condition: latestStreak.completedQuestsCount >= 1 },
      { badgeCode: "cuisine-hopper-3", condition: exploredCuisinesCount >= 3 },
      { badgeCode: "budget-master", condition: budgetQuestCompleted },
      { badgeCode: "streak-3", condition: latestStreak.currentStreak >= 3 },
      { badgeCode: "explorer-5", condition: latestStreak.completedQuestsCount >= 5 },
      { badgeCode: "level-3", condition: latestStreak.level >= 3 },
    ];

    for (const c of checks) {
      if (!c.condition) continue;
      const meta = ACHIEVEMENT_CATALOG.find((a) => a.badgeCode === c.badgeCode);
      if (!meta) continue;
      const unlocked = await this.repo.unlockAchievementIfAbsent({
        userId: order.userId,
        badgeCode: meta.badgeCode,
        title: meta.title,
        description: meta.description,
        xpBonus: meta.xpBonus,
        now,
      });
      if (unlocked.unlocked) {
        unlockedBadges.push(meta.badgeCode);
        xpAwardedTotal += meta.xpBonus;
      }
    }

    return {
      orderId: order.orderId,
      verified: true,
      completedQuests,
      xpAwardedTotal,
      unlockedBadges,
    };
  }

  /**
   * Claims a quest that has ALREADY been verified as COMPLETED by backend order logic.
   * Never lets users self-complete ACTIVE quests.
   */
  async claimCompletedQuest(userId: string, questId: string, now = new Date()) {
    const quest = await this.repo.findQuestById(userId, questId);
    if (!quest) throw new NotFoundError("Quest not found.");
    if (quest.status === QuestStatus.CLAIMED) {
      throw new ConflictError("Quest reward has already been claimed.");
    }
    if (quest.status === QuestStatus.EXPIRED) {
      throw new ConflictError("Quest has expired and cannot be claimed.");
    }
    if (quest.status !== QuestStatus.COMPLETED) {
      throw new ConflictError(
        "Complete a verified qualifying order before claiming this quest reward.",
      );
    }

    const streak = await this.repo.getStreak(userId);
    const today = dayKey(now);
    const result = await this.repo.recordCompletionAndAwardXp({
      userId,
      questId: quest.id,
      orderId: null,
      qualifyingDishId: quest.targetDishId,
      qualifyingCuisine: quest.targetCuisine,
      qualifyingTotal: null,
      xpAwarded: quest.xpReward,
      reason: `Quest Claimed: ${quest.title}`,
      idempotencyKey: `quest:${quest.id}:claim`,
      verificationNotes: { claimedViaEndpoint: true },
      nextStreak: {
        currentStreak: streak.currentStreak || 1,
        longestStreak: Math.max(streak.longestStreak, streak.currentStreak || 1),
        lastActivityDate: today,
        exploredCuisinesCount: streak.exploredCuisinesCount,
      },
      newCompletedCount: streak.completedQuestsCount + 1,
      now,
    });

    if (!result.awarded) {
      throw new ConflictError("Quest reward was already claimed.");
    }
    return {
      claimed: true,
      xpAwarded: quest.xpReward,
      streak: result.streak,
    };
  }
}
