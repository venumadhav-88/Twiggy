import { randomUUID } from "node:crypto";
import {
  OrderStatus,
  QuestStatus,
  QuestType,
  type Prisma,
  type PrismaClient,
} from "@twiggy-genie/database";
import { toAllergenArray } from "../../shared/utils/validation.js";
import type {
  AchievementEntity,
  QuestCandidateDish,
  QuestCompletionEntity,
  QuestRecommendedDish,
  QuestTemplateEntity,
  UserQuestEntity,
  UserStreakEntity,
  VerifiedOrderForQuests,
  XpTransactionEntity,
} from "./quests.types.js";

export interface CreateUserQuestData {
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
  xpReward: number;
  periodKey: string;
  dedupeKey: string;
  criteria: Record<string, unknown>;
  recommendedDishes: QuestRecommendedDish[];
  expiresAt: Date;
}

export interface RecordCompletionTxInput {
  userId: string;
  questId: string;
  orderId: string | null;
  qualifyingDishId: string | null;
  qualifyingCuisine: string | null;
  qualifyingTotal: number | null;
  xpAwarded: number;
  reason: string;
  idempotencyKey: string;
  verificationNotes: Record<string, unknown>;
  nextStreak: {
    currentStreak: number;
    longestStreak: number;
    lastActivityDate: string;
    exploredCuisinesCount: number;
  };
  newCompletedCount: number;
  now: Date;
}

export interface QuestsRepository {
  listTemplates(): Promise<QuestTemplateEntity[]>;
  listCandidateDishes(city?: string | null): Promise<QuestCandidateDish[]>;
  listDeliveredOrderHistory(userId: string): Promise<{
    deliveredRestaurantIds: Set<string>;
    cuisineOrderCounts: Map<string, number>;
    orderedDishIds: Set<string>;
  }>;
  getVerifiedOrderById(orderId: string): Promise<VerifiedOrderForQuests | null>;
  listUserQuests(userId: string): Promise<UserQuestEntity[]>;
  findQuestById(userId: string, questId: string): Promise<UserQuestEntity | null>;
  findQuestByDedupeKey(dedupeKey: string): Promise<UserQuestEntity | null>;
  createUserQuestIfAbsent(data: CreateUserQuestData): Promise<UserQuestEntity>;
  upsertBudgetQuest(data: CreateUserQuestData): Promise<UserQuestEntity>;
  expireStaleQuests(userId: string, now: Date): Promise<void>;
  listCompletions(userId: string, limit?: number): Promise<QuestCompletionEntity[]>;
  listXpTransactions(userId: string, limit?: number): Promise<XpTransactionEntity[]>;
  listAchievements(userId: string): Promise<AchievementEntity[]>;
  getStreak(userId: string): Promise<UserStreakEntity>;
  recordCompletionAndAwardXp(input: RecordCompletionTxInput): Promise<{
    awarded: boolean;
    streak: UserStreakEntity;
    completion: QuestCompletionEntity | null;
  }>;
  unlockAchievementIfAbsent(input: {
    userId: string;
    badgeCode: string;
    title: string;
    description: string;
    xpBonus: number;
    now: Date;
  }): Promise<{ unlocked: boolean; achievement: AchievementEntity | null }>;
  incrementQuestProgress(
    questId: string,
    nextCount: number,
    completed: boolean,
    now: Date,
  ): Promise<UserQuestEntity | null>;
}

export function levelFromXp(totalXp: number): number {
  return Math.max(1, 1 + Math.floor(totalXp / 250));
}

function mapRecommendedDishes(raw: unknown): QuestRecommendedDish[] {
  if (!Array.isArray(raw)) return [];
  return raw as QuestRecommendedDish[];
}

function mapQuestRow(row: {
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
  maxBudget: { toNumber(): number } | number | null;
  minRating: { toNumber(): number } | number | null;
  targetCount: number;
  currentCount: number;
  xpReward: number;
  status: QuestStatus;
  periodKey: string;
  dedupeKey: string;
  criteria: unknown;
  recommendedDishes: unknown;
  expiresAt: Date;
  completedAt: Date | null;
  claimedAt: Date | null;
  createdAt: Date;
}): UserQuestEntity {
  const toNum = (v: { toNumber(): number } | number | null) =>
    v === null ? null : typeof v === "number" ? v : v.toNumber();
  return {
    id: row.id,
    userId: row.userId,
    templateId: row.templateId,
    type: row.type,
    title: row.title,
    description: row.description,
    aiNarrative: row.aiNarrative,
    targetCuisine: row.targetCuisine,
    targetRestaurantId: row.targetRestaurantId,
    targetDishId: row.targetDishId,
    maxBudget: toNum(row.maxBudget),
    minRating: toNum(row.minRating),
    targetCount: row.targetCount,
    currentCount: row.currentCount,
    xpReward: row.xpReward,
    status: row.status,
    periodKey: row.periodKey,
    dedupeKey: row.dedupeKey,
    criteria:
      row.criteria && typeof row.criteria === "object"
        ? (row.criteria as Record<string, unknown>)
        : {},
    recommendedDishes: mapRecommendedDishes(row.recommendedDishes),
    expiresAt: row.expiresAt.toISOString(),
    completedAt: row.completedAt?.toISOString() ?? null,
    claimedAt: row.claimedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export class PrismaQuestsRepository implements QuestsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listTemplates(): Promise<QuestTemplateEntity[]> {
    const rows = await this.prisma.questTemplate.findMany({
      where: { isActive: true },
      orderBy: { slug: "asc" },
    });
    return rows.map((r) => ({
      id: r.id,
      slug: r.slug,
      type: r.type,
      title: r.title,
      description: r.description,
      xpReward: r.xpReward,
      targetCount: r.targetCount,
      maxBudget: r.maxBudget ? r.maxBudget.toNumber() : null,
      minRating: r.minRating ? r.minRating.toNumber() : null,
      cuisineRequired: r.cuisineRequired,
      newRestaurantRequired: r.newRestaurantRequired,
      isActive: r.isActive,
    }));
  }

  async listCandidateDishes(city?: string | null): Promise<QuestCandidateDish[]> {
    const rows = await this.prisma.dish.findMany({
      where: {
        restaurant: {
          isOpen: true,
          ...(city ? { city: { equals: city, mode: "insensitive" } } : {}),
        },
      },
      include: {
        restaurant: {
          select: { id: true, name: true, city: true, cuisine: true, isOpen: true },
        },
      },
      orderBy: { rating: "desc" },
      take: 800,
    });
    return rows.map((d) => ({
      id: d.id,
      name: d.name,
      price: d.price.toFixed(2),
      rating: d.rating.toFixed(2),
      spiceLevel: d.spiceLevel,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      allergens: toAllergenArray(d.allergens),
      prepMinutes: d.prepMinutes,
      restaurantId: d.restaurant.id,
      restaurantName: d.restaurant.name,
      restaurantCity: d.restaurant.city,
      cuisine: d.restaurant.cuisine,
      restaurantIsOpen: d.restaurant.isOpen,
    }));
  }

  async listDeliveredOrderHistory(userId: string) {
    const orders = await this.prisma.order.findMany({
      where: {
        userId,
        status: { not: OrderStatus.CANCELLED },
      },
      include: {
        restaurant: { select: { id: true, cuisine: true } },
        items: { select: { dishId: true } },
      },
    });
    const deliveredRestaurantIds = new Set<string>();
    const cuisineOrderCounts = new Map<string, number>();
    const orderedDishIds = new Set<string>();

    for (const o of orders) {
      deliveredRestaurantIds.add(o.restaurantId);
      const cuisine = o.restaurant.cuisine;
      cuisineOrderCounts.set(cuisine, (cuisineOrderCounts.get(cuisine) ?? 0) + 1);
      for (const item of o.items) {
        orderedDishIds.add(item.dishId);
      }
    }
    return { deliveredRestaurantIds, cuisineOrderCounts, orderedDishIds };
  }

  async getVerifiedOrderById(orderId: string): Promise<VerifiedOrderForQuests | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        restaurant: { select: { id: true, name: true, cuisine: true } },
        items: {
          include: {
            dish: { select: { rating: true } },
          },
        },
      },
    });
    if (!order) return null;
    return {
      orderId: order.id,
      userId: order.userId,
      restaurantId: order.restaurantId,
      restaurantName: order.restaurant.name,
      cuisine: order.restaurant.cuisine,
      status: order.status,
      total: order.total.toNumber(),
      items: order.items.map((i) => ({
        dishId: i.dishId,
        dishName: i.dishNameSnapshot,
        unitPrice: i.unitPriceSnapshot.toNumber(),
        quantity: i.quantity,
        rating: i.dish.rating.toNumber(),
      })),
      occurredAt: order.deliveredAt ?? order.updatedAt,
    };
  }

  async listUserQuests(userId: string): Promise<UserQuestEntity[]> {
    const rows = await this.prisma.userQuest.findMany({
      where: { userId },
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 60,
    });
    return rows.map(mapQuestRow);
  }

  async findQuestById(userId: string, questId: string): Promise<UserQuestEntity | null> {
    const row = await this.prisma.userQuest.findFirst({
      where: { id: questId, userId },
    });
    return row ? mapQuestRow(row) : null;
  }

  async findQuestByDedupeKey(dedupeKey: string): Promise<UserQuestEntity | null> {
    const row = await this.prisma.userQuest.findUnique({ where: { dedupeKey } });
    return row ? mapQuestRow(row) : null;
  }

  async createUserQuestIfAbsent(data: CreateUserQuestData): Promise<UserQuestEntity> {
    const existing = await this.prisma.userQuest.findUnique({
      where: { dedupeKey: data.dedupeKey },
    });
    if (existing) return mapQuestRow(existing);

    try {
      const created = await this.prisma.userQuest.create({
        data: {
          id: randomUUID(),
          userId: data.userId,
          templateId: data.templateId,
          type: data.type,
          title: data.title,
          description: data.description,
          aiNarrative: data.aiNarrative,
          targetCuisine: data.targetCuisine,
          targetRestaurantId: data.targetRestaurantId,
          targetDishId: data.targetDishId,
          maxBudget: data.maxBudget,
          minRating: data.minRating,
          targetCount: data.targetCount,
          currentCount: 0,
          xpReward: data.xpReward,
          status: QuestStatus.ACTIVE,
          periodKey: data.periodKey,
          dedupeKey: data.dedupeKey,
          criteria: data.criteria as Prisma.InputJsonValue,
          recommendedDishes: data.recommendedDishes as unknown as Prisma.InputJsonValue,
          expiresAt: data.expiresAt,
        },
      });
      return mapQuestRow(created);
    } catch {
      const retry = await this.prisma.userQuest.findUnique({
        where: { dedupeKey: data.dedupeKey },
      });
      if (retry) return mapQuestRow(retry);
      throw new Error("Could not create quest");
    }
  }

  async upsertBudgetQuest(data: CreateUserQuestData): Promise<UserQuestEntity> {
    const existing = await this.prisma.userQuest.findUnique({
      where: { dedupeKey: data.dedupeKey },
    });
    if (existing && existing.status !== QuestStatus.ACTIVE) {
      return mapQuestRow(existing);
    }
    if (existing) {
      const updated = await this.prisma.userQuest.update({
        where: { id: existing.id },
        data: {
          title: data.title,
          description: data.description,
          aiNarrative: data.aiNarrative,
          maxBudget: data.maxBudget,
          criteria: data.criteria as Prisma.InputJsonValue,
          recommendedDishes: data.recommendedDishes as unknown as Prisma.InputJsonValue,
          expiresAt: data.expiresAt,
        },
      });
      return mapQuestRow(updated);
    }
    return this.createUserQuestIfAbsent(data);
  }

  async expireStaleQuests(userId: string, now: Date): Promise<void> {
    await this.prisma.userQuest.updateMany({
      where: {
        userId,
        status: QuestStatus.ACTIVE,
        expiresAt: { lt: now },
      },
      data: { status: QuestStatus.EXPIRED },
    });
  }

  async listCompletions(userId: string, limit = 20): Promise<QuestCompletionEntity[]> {
    const rows = await this.prisma.questCompletion.findMany({
      where: { userId },
      orderBy: { completedAt: "desc" },
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      questId: r.questId,
      orderId: r.orderId,
      qualifyingDishId: r.qualifyingDishId,
      qualifyingCuisine: r.qualifyingCuisine,
      qualifyingTotal: r.qualifyingTotal ? r.qualifyingTotal.toNumber() : null,
      xpAwarded: r.xpAwarded,
      idempotencyKey: r.idempotencyKey,
      verificationNotes: (r.verificationNotes ?? {}) as Record<string, unknown>,
      completedAt: r.completedAt.toISOString(),
    }));
  }

  async listXpTransactions(userId: string, limit = 25): Promise<XpTransactionEntity[]> {
    const rows = await this.prisma.userXPTransaction.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      questId: r.questId,
      orderId: r.orderId,
      amount: r.amount,
      reason: r.reason,
      idempotencyKey: r.idempotencyKey,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  async listAchievements(userId: string): Promise<AchievementEntity[]> {
    const rows = await this.prisma.userAchievement.findMany({
      where: { userId },
      orderBy: { unlockedAt: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      badgeCode: r.badgeCode,
      title: r.title,
      description: r.description,
      xpBonus: r.xpBonus,
      unlockedAt: r.unlockedAt.toISOString(),
    }));
  }

  async getStreak(userId: string): Promise<UserStreakEntity> {
    const row = await this.prisma.userStreak.upsert({
      where: { userId },
      create: {
        id: randomUUID(),
        userId,
        currentStreak: 0,
        longestStreak: 0,
        totalXp: 0,
        level: 1,
        completedQuestsCount: 0,
        exploredCuisinesCount: 0,
      },
      update: {},
    });
    return {
      userId: row.userId,
      currentStreak: row.currentStreak,
      longestStreak: row.longestStreak,
      lastActivityDate: row.lastActivityDate,
      totalXp: row.totalXp,
      level: row.level,
      completedQuestsCount: row.completedQuestsCount,
      exploredCuisinesCount: row.exploredCuisinesCount,
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  async recordCompletionAndAwardXp(input: RecordCompletionTxInput) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.questCompletion.findFirst({
          where: {
            OR: [
              { questId: input.questId },
              { idempotencyKey: input.idempotencyKey },
            ],
          },
        });
        if (existing) {
          const streak = await tx.userStreak.findUnique({ where: { userId: input.userId } });
          return {
            awarded: false,
            completion: null,
            streak: streak
              ? {
                  userId: streak.userId,
                  currentStreak: streak.currentStreak,
                  longestStreak: streak.longestStreak,
                  lastActivityDate: streak.lastActivityDate,
                  totalXp: streak.totalXp,
                  level: streak.level,
                  completedQuestsCount: streak.completedQuestsCount,
                  exploredCuisinesCount: streak.exploredCuisinesCount,
                  updatedAt: streak.updatedAt.toISOString(),
                }
              : {
                  userId: input.userId,
                  currentStreak: 0,
                  longestStreak: 0,
                  lastActivityDate: null,
                  totalXp: 0,
                  level: 1,
                  completedQuestsCount: 0,
                  exploredCuisinesCount: 0,
                  updatedAt: input.now.toISOString(),
                },
          };
        }

        const updatedQuest = await tx.userQuest.updateMany({
          where: {
            id: input.questId,
            userId: input.userId,
            status: { in: [QuestStatus.ACTIVE, QuestStatus.COMPLETED] },
          },
          data: {
            currentCount: { increment: 1 },
            status: QuestStatus.CLAIMED,
            completedAt: input.now,
            claimedAt: input.now,
          },
        });

        if (updatedQuest.count === 0) {
          const s = await tx.userStreak.findUnique({ where: { userId: input.userId } });
          return {
            awarded: false,
            completion: null,
            streak: {
              userId: input.userId,
              currentStreak: s?.currentStreak ?? 0,
              longestStreak: s?.longestStreak ?? 0,
              lastActivityDate: s?.lastActivityDate ?? null,
              totalXp: s?.totalXp ?? 0,
              level: s?.level ?? 1,
              completedQuestsCount: s?.completedQuestsCount ?? 0,
              exploredCuisinesCount: s?.exploredCuisinesCount ?? 0,
              updatedAt: (s?.updatedAt ?? input.now).toISOString(),
            },
          };
        }

        const comp = await tx.questCompletion.create({
          data: {
            id: randomUUID(),
            userId: input.userId,
            questId: input.questId,
            orderId: input.orderId,
            qualifyingDishId: input.qualifyingDishId,
            qualifyingCuisine: input.qualifyingCuisine,
            qualifyingTotal: input.qualifyingTotal,
            xpAwarded: input.xpAwarded,
            idempotencyKey: input.idempotencyKey,
            verificationNotes: input.verificationNotes as Prisma.InputJsonValue,
            completedAt: input.now,
          },
        });

        await tx.userXPTransaction.create({
          data: {
            id: randomUUID(),
            userId: input.userId,
            questId: input.questId,
            orderId: input.orderId,
            amount: input.xpAwarded,
            reason: input.reason,
            idempotencyKey: `xp:${input.idempotencyKey}`,
            createdAt: input.now,
          },
        });

        const existingStreak = await tx.userStreak.findUnique({
          where: { userId: input.userId },
        });
        const newTotalXp = (existingStreak?.totalXp ?? 0) + input.xpAwarded;
        const newLevel = levelFromXp(newTotalXp);

        const streakRow = await tx.userStreak.upsert({
          where: { userId: input.userId },
          create: {
            id: randomUUID(),
            userId: input.userId,
            currentStreak: input.nextStreak.currentStreak,
            longestStreak: input.nextStreak.longestStreak,
            lastActivityDate: input.nextStreak.lastActivityDate,
            totalXp: newTotalXp,
            level: newLevel,
            completedQuestsCount: input.newCompletedCount,
            exploredCuisinesCount: input.nextStreak.exploredCuisinesCount,
          },
          update: {
            currentStreak: input.nextStreak.currentStreak,
            longestStreak: input.nextStreak.longestStreak,
            lastActivityDate: input.nextStreak.lastActivityDate,
            totalXp: newTotalXp,
            level: newLevel,
            completedQuestsCount: input.newCompletedCount,
            exploredCuisinesCount: input.nextStreak.exploredCuisinesCount,
          },
        });

        return {
          awarded: true,
          completion: {
            id: comp.id,
            userId: comp.userId,
            questId: comp.questId,
            orderId: comp.orderId,
            qualifyingDishId: comp.qualifyingDishId,
            qualifyingCuisine: comp.qualifyingCuisine,
            qualifyingTotal: comp.qualifyingTotal ? comp.qualifyingTotal.toNumber() : null,
            xpAwarded: comp.xpAwarded,
            idempotencyKey: comp.idempotencyKey,
            verificationNotes: (comp.verificationNotes ?? {}) as Record<string, unknown>,
            completedAt: comp.completedAt.toISOString(),
          },
          streak: {
            userId: streakRow.userId,
            currentStreak: streakRow.currentStreak,
            longestStreak: streakRow.longestStreak,
            lastActivityDate: streakRow.lastActivityDate,
            totalXp: streakRow.totalXp,
            level: streakRow.level,
            completedQuestsCount: streakRow.completedQuestsCount,
            exploredCuisinesCount: streakRow.exploredCuisinesCount,
            updatedAt: streakRow.updatedAt.toISOString(),
          },
        };
      });
    } catch {
      const s = await this.getStreak(input.userId);
      return { awarded: false, completion: null, streak: s };
    }
  }

  async unlockAchievementIfAbsent(input: {
    userId: string;
    badgeCode: string;
    title: string;
    description: string;
    xpBonus: number;
    now: Date;
  }) {
    const existing = await this.prisma.userAchievement.findUnique({
      where: {
        userId_badgeCode: { userId: input.userId, badgeCode: input.badgeCode },
      },
    });
    if (existing) return { unlocked: false, achievement: null };

    try {
      return await this.prisma.$transaction(async (tx) => {
        const ach = await tx.userAchievement.create({
          data: {
            id: randomUUID(),
            userId: input.userId,
            badgeCode: input.badgeCode,
            title: input.title,
            description: input.description,
            xpBonus: input.xpBonus,
            unlockedAt: input.now,
          },
        });
        if (input.xpBonus > 0) {
          await tx.userXPTransaction.create({
            data: {
              id: randomUUID(),
              userId: input.userId,
              questId: null,
              orderId: null,
              amount: input.xpBonus,
              reason: `Badge Unlocked: ${input.title}`,
              idempotencyKey: `badge:${input.userId}:${input.badgeCode}`,
              createdAt: input.now,
            },
          });
          const s = await tx.userStreak.findUnique({ where: { userId: input.userId } });
          const totalXp = (s?.totalXp ?? 0) + input.xpBonus;
          await tx.userStreak.upsert({
            where: { userId: input.userId },
            create: {
              id: randomUUID(),
              userId: input.userId,
              totalXp,
              level: levelFromXp(totalXp),
            },
            update: { totalXp, level: levelFromXp(totalXp) },
          });
        }
        return {
          unlocked: true,
          achievement: {
            id: ach.id,
            userId: ach.userId,
            badgeCode: ach.badgeCode,
            title: ach.title,
            description: ach.description,
            xpBonus: ach.xpBonus,
            unlockedAt: ach.unlockedAt.toISOString(),
          },
        };
      });
    } catch {
      return { unlocked: false, achievement: null };
    }
  }

  async incrementQuestProgress(
    questId: string,
    nextCount: number,
    completed: boolean,
    now: Date,
  ): Promise<UserQuestEntity | null> {
    const updated = await this.prisma.userQuest.update({
      where: { id: questId },
      data: {
        currentCount: nextCount,
        ...(completed ? { status: QuestStatus.COMPLETED, completedAt: now } : {}),
      },
    });
    return mapQuestRow(updated);
  }
}

/**
 * Deterministic in-memory repository for unit tests.
 */
export class InMemoryQuestsRepository implements QuestsRepository {
  private readonly quests = new Map<string, UserQuestEntity>();
  private readonly completions = new Map<string, QuestCompletionEntity>();
  private readonly idempotencyKeys = new Set<string>();
  private readonly xpTxs: XpTransactionEntity[] = [];
  private readonly achievements = new Map<string, AchievementEntity>();
  private readonly streaks = new Map<string, UserStreakEntity>();
  private readonly orders = new Map<string, VerifiedOrderForQuests>();

  constructor(
    private readonly candidates: QuestCandidateDish[] = [],
    private readonly templates: QuestTemplateEntity[] = [
      {
        id: "qt-1",
        slug: "daily-taste-match",
        type: QuestType.DAILY,
        title: "Daily Taste Pick",
        description: "Complete a verified order matching your Taste DNA.",
        xpReward: 80,
        targetCount: 1,
        maxBudget: null,
        minRating: 4.0,
        cuisineRequired: false,
        newRestaurantRequired: false,
        isActive: true,
      },
      {
        id: "qt-2",
        slug: "cuisine-explorer-weekly",
        type: QuestType.CUISINE_EXPLORER,
        title: "Explore a New Regional Cuisine",
        description: "Try a safe dish from an unexplored cuisine.",
        xpReward: 120,
        targetCount: 1,
        maxBudget: null,
        minRating: 3.8,
        cuisineRequired: true,
        newRestaurantRequired: false,
        isActive: true,
      },
      {
        id: "qt-3",
        slug: "budget-smart-meal",
        type: QuestType.BUDGET_CHALLENGE,
        title: "Smart Value Mission",
        description: "Order a safe meal under your budget ceiling.",
        xpReward: 100,
        targetCount: 1,
        maxBudget: 250,
        minRating: null,
        cuisineRequired: false,
        newRestaurantRequired: false,
        isActive: true,
      },
      {
        id: "qt-4",
        slug: "discover-new-kitchen",
        type: QuestType.SMART_DISCOVERY,
        title: "Unexplored Kitchen Discovery",
        description: "Try a restaurant you have not ordered from yet.",
        xpReward: 110,
        targetCount: 1,
        maxBudget: null,
        minRating: 4.0,
        cuisineRequired: false,
        newRestaurantRequired: true,
        isActive: true,
      },
    ],
  ) {}

  seedOrder(order: VerifiedOrderForQuests): void {
    this.orders.set(order.orderId, order);
  }

  async listTemplates() {
    return this.templates;
  }

  async listCandidateDishes(city?: string | null) {
    return this.candidates.filter(
      (c) =>
        c.restaurantIsOpen &&
        (!city || c.restaurantCity.toLowerCase() === city.toLowerCase()),
    );
  }

  async listDeliveredOrderHistory(userId: string) {
    const deliveredRestaurantIds = new Set<string>();
    const cuisineOrderCounts = new Map<string, number>();
    const orderedDishIds = new Set<string>();
    for (const o of this.orders.values()) {
      if (o.userId === userId && o.status !== "CANCELLED") {
        deliveredRestaurantIds.add(o.restaurantId);
        cuisineOrderCounts.set(o.cuisine, (cuisineOrderCounts.get(o.cuisine) ?? 0) + 1);
        for (const i of o.items) orderedDishIds.add(i.dishId);
      }
    }
    return { deliveredRestaurantIds, cuisineOrderCounts, orderedDishIds };
  }

  async getVerifiedOrderById(orderId: string) {
    return this.orders.get(orderId) ?? null;
  }

  async listUserQuests(userId: string) {
    return [...this.quests.values()].filter((q) => q.userId === userId);
  }

  async findQuestById(userId: string, questId: string) {
    const q = this.quests.get(questId);
    return q && q.userId === userId ? q : null;
  }

  async findQuestByDedupeKey(dedupeKey: string) {
    return [...this.quests.values()].find((q) => q.dedupeKey === dedupeKey) ?? null;
  }

  async createUserQuestIfAbsent(data: CreateUserQuestData) {
    const existing = await this.findQuestByDedupeKey(data.dedupeKey);
    if (existing) return existing;
    const entity: UserQuestEntity = {
      id: randomUUID(),
      userId: data.userId,
      templateId: data.templateId,
      type: data.type,
      title: data.title,
      description: data.description,
      aiNarrative: data.aiNarrative,
      targetCuisine: data.targetCuisine,
      targetRestaurantId: data.targetRestaurantId,
      targetDishId: data.targetDishId,
      maxBudget: data.maxBudget,
      minRating: data.minRating,
      targetCount: data.targetCount,
      currentCount: 0,
      xpReward: data.xpReward,
      status: QuestStatus.ACTIVE,
      periodKey: data.periodKey,
      dedupeKey: data.dedupeKey,
      criteria: data.criteria,
      recommendedDishes: data.recommendedDishes,
      expiresAt: data.expiresAt.toISOString(),
      completedAt: null,
      claimedAt: null,
      createdAt: new Date().toISOString(),
    };
    this.quests.set(entity.id, entity);
    return entity;
  }

  async upsertBudgetQuest(data: CreateUserQuestData) {
    const existing = await this.findQuestByDedupeKey(data.dedupeKey);
    if (existing && existing.status !== QuestStatus.ACTIVE) return existing;
    if (existing) {
      const updated = {
        ...existing,
        title: data.title,
        description: data.description,
        aiNarrative: data.aiNarrative,
        maxBudget: data.maxBudget,
        criteria: data.criteria,
        recommendedDishes: data.recommendedDishes,
        expiresAt: data.expiresAt.toISOString(),
      };
      this.quests.set(existing.id, updated);
      return updated;
    }
    return this.createUserQuestIfAbsent(data);
  }

  async expireStaleQuests(userId: string, now: Date) {
    for (const [id, q] of this.quests.entries()) {
      if (q.userId === userId && q.status === QuestStatus.ACTIVE && new Date(q.expiresAt) < now) {
        this.quests.set(id, { ...q, status: QuestStatus.EXPIRED });
      }
    }
  }

  async listCompletions(userId: string, limit = 20) {
    return [...this.completions.values()]
      .filter((c) => c.userId === userId)
      .slice(0, limit);
  }

  async listXpTransactions(userId: string, limit = 25) {
    return this.xpTxs.filter((t) => t.userId === userId).slice(0, limit);
  }

  async listAchievements(userId: string) {
    return [...this.achievements.values()].filter((a) => a.userId === userId);
  }

  async getStreak(userId: string): Promise<UserStreakEntity> {
    const existing = this.streaks.get(userId);
    if (existing) return existing;
    const created: UserStreakEntity = {
      userId,
      currentStreak: 0,
      longestStreak: 0,
      lastActivityDate: null,
      totalXp: 0,
      level: 1,
      completedQuestsCount: 0,
      exploredCuisinesCount: 0,
      updatedAt: new Date().toISOString(),
    };
    this.streaks.set(userId, created);
    return created;
  }

  async recordCompletionAndAwardXp(input: RecordCompletionTxInput) {
    if (
      this.completions.has(input.questId) ||
      this.idempotencyKeys.has(input.idempotencyKey)
    ) {
      return {
        awarded: false,
        completion: null,
        streak: await this.getStreak(input.userId),
      };
    }
    const q = this.quests.get(input.questId);
    if (!q || (q.status !== QuestStatus.ACTIVE && q.status !== QuestStatus.COMPLETED)) {
      return {
        awarded: false,
        completion: null,
        streak: await this.getStreak(input.userId),
      };
    }
    this.idempotencyKeys.add(input.idempotencyKey);
    this.quests.set(input.questId, {
      ...q,
      currentCount: q.currentCount + 1,
      status: QuestStatus.CLAIMED,
      completedAt: input.now.toISOString(),
      claimedAt: input.now.toISOString(),
    });
    const comp: QuestCompletionEntity = {
      id: randomUUID(),
      userId: input.userId,
      questId: input.questId,
      orderId: input.orderId,
      qualifyingDishId: input.qualifyingDishId,
      qualifyingCuisine: input.qualifyingCuisine,
      qualifyingTotal: input.qualifyingTotal,
      xpAwarded: input.xpAwarded,
      idempotencyKey: input.idempotencyKey,
      verificationNotes: input.verificationNotes,
      completedAt: input.now.toISOString(),
    };
    this.completions.set(input.questId, comp);
    this.xpTxs.unshift({
      id: randomUUID(),
      userId: input.userId,
      questId: input.questId,
      orderId: input.orderId,
      amount: input.xpAwarded,
      reason: input.reason,
      idempotencyKey: `xp:${input.idempotencyKey}`,
      createdAt: input.now.toISOString(),
    });
    const prev = await this.getStreak(input.userId);
    const totalXp = prev.totalXp + input.xpAwarded;
    const streak: UserStreakEntity = {
      userId: input.userId,
      currentStreak: input.nextStreak.currentStreak,
      longestStreak: input.nextStreak.longestStreak,
      lastActivityDate: input.nextStreak.lastActivityDate,
      totalXp,
      level: levelFromXp(totalXp),
      completedQuestsCount: input.newCompletedCount,
      exploredCuisinesCount: input.nextStreak.exploredCuisinesCount,
      updatedAt: input.now.toISOString(),
    };
    this.streaks.set(input.userId, streak);
    return { awarded: true, completion: comp, streak };
  }

  async unlockAchievementIfAbsent(input: {
    userId: string;
    badgeCode: string;
    title: string;
    description: string;
    xpBonus: number;
    now: Date;
  }) {
    const key = `${input.userId}:${input.badgeCode}`;
    if (this.achievements.has(key)) return { unlocked: false, achievement: null };
    const ach: AchievementEntity = {
      id: randomUUID(),
      userId: input.userId,
      badgeCode: input.badgeCode,
      title: input.title,
      description: input.description,
      xpBonus: input.xpBonus,
      unlockedAt: input.now.toISOString(),
    };
    this.achievements.set(key, ach);
    if (input.xpBonus > 0) {
      const prev = await this.getStreak(input.userId);
      const totalXp = prev.totalXp + input.xpBonus;
      this.streaks.set(input.userId, { ...prev, totalXp, level: levelFromXp(totalXp) });
    }
    return { unlocked: true, achievement: ach };
  }

  async incrementQuestProgress(
    questId: string,
    nextCount: number,
    completed: boolean,
    now: Date,
  ) {
    const q = this.quests.get(questId);
    if (!q) return null;
    const updated: UserQuestEntity = {
      ...q,
      currentCount: nextCount,
      ...(completed ? { status: QuestStatus.COMPLETED, completedAt: now.toISOString() } : {}),
    };
    this.quests.set(questId, updated);
    return updated;
  }
}
