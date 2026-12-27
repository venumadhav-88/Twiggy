import { randomUUID } from "node:crypto";
import {
  AdventureMode,
  type Prisma,
  type PrismaClient,
  type TasteFeedbackType,
} from "@twiggy-genie/database";
import { toAllergenArray } from "../../shared/utils/validation.js";
import type {
  TasteCandidateDish,
  TasteCuisinePrefEntity,
  TasteFeedbackEntity,
  TasteProfileEntity,
  TasteProfileHistoryEntity,
  TraditionPreference,
} from "./taste-dna.types.js";

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

function toNum(value: { toNumber(): number } | number | string | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value);
  return value.toNumber();
}

export interface TasteDnaRepository {
  getProfile(userId: string): Promise<TasteProfileEntity | null>;
  upsertProfile(
    userId: string,
    patch: Partial<Omit<TasteProfileEntity, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<TasteProfileEntity>;
  listCuisinePrefs(userId: string): Promise<TasteCuisinePrefEntity[]>;
  upsertCuisinePref(
    userId: string,
    pref: {
      cuisine: string;
      preferenceScore: number;
      explicitScore: number | null;
      inferredScore: number;
      source: "EXPLICIT" | "INFERRED" | "HYBRID";
    },
  ): Promise<TasteCuisinePrefEntity>;
  deleteAllCuisinePrefs(userId: string): Promise<void>;
  listFeedback(userId: string, limit?: number): Promise<TasteFeedbackEntity[]>;
  findFeedbackById(id: string, userId: string): Promise<TasteFeedbackEntity | null>;
  findDishById(dishId: string): Promise<TasteCandidateDish | null>;
  upsertFeedback(input: {
    userId: string;
    dishId: string;
    feedbackType: TasteFeedbackType;
    rating: number | null;
    source: string;
    dedupeKey: string | null;
    replaceOppositeType?: TasteFeedbackType | null;
  }): Promise<TasteFeedbackEntity>;
  deleteFeedback(id: string, userId: string): Promise<boolean>;
  deleteAllFeedback(userId: string): Promise<void>;
  addHistory(
    userId: string,
    reason: string,
    snapshot: Record<string, unknown>,
  ): Promise<TasteProfileHistoryEntity>;
  countHistory(userId: string): Promise<number>;
  listCandidateDishes(options: {
    city?: string;
    onlyOpen?: boolean;
    maxPrice?: number;
  }): Promise<TasteCandidateDish[]>;
  listOrderedDishIds(userId: string): Promise<Array<{ dishId: string; cuisine: string; count: number }>>;
}

export class PrismaTasteDnaRepository implements TasteDnaRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private mapProfile(row: {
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
    traditionPreference: string | null;
    favouriteIngredients: unknown;
    dislikedIngredients: unknown;
    favouriteCategories: unknown;
    inferredSpiceScore: { toNumber(): number } | null;
    explicitFields: unknown;
    createdAt: Date;
    updatedAt: Date;
  }): TasteProfileEntity {
    return {
      id: row.id,
      userId: row.userId,
      onboardingCompleted: row.onboardingCompleted,
      spicePreference: row.spicePreference,
      sweetnessPreference: row.sweetnessPreference,
      tanginessPreference: row.tanginessPreference,
      savouryPreference: row.savouryPreference,
      creaminessPreference: row.creaminessPreference,
      explorationLevel: row.explorationLevel,
      adventureMode: row.adventureMode,
      traditionPreference:
        (row.traditionPreference as TraditionPreference | null) ?? null,
      favouriteIngredients: toStringArray(row.favouriteIngredients),
      dislikedIngredients: toStringArray(row.dislikedIngredients),
      favouriteCategories: toStringArray(row.favouriteCategories),
      inferredSpiceScore: toNum(row.inferredSpiceScore),
      explicitFields: toStringArray(row.explicitFields),
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
    };
  }

  async getProfile(userId: string): Promise<TasteProfileEntity | null> {
    const row = await this.prisma.tasteProfile.findUnique({ where: { userId } });
    return row ? this.mapProfile(row) : null;
  }

  async upsertProfile(
    userId: string,
    patch: Partial<Omit<TasteProfileEntity, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<TasteProfileEntity> {
    const data: Prisma.TasteProfileUpdateInput = {
      ...(patch.onboardingCompleted !== undefined && {
        onboardingCompleted: patch.onboardingCompleted,
      }),
      ...(patch.spicePreference !== undefined && {
        spicePreference: patch.spicePreference,
      }),
      ...(patch.sweetnessPreference !== undefined && {
        sweetnessPreference: patch.sweetnessPreference,
      }),
      ...(patch.tanginessPreference !== undefined && {
        tanginessPreference: patch.tanginessPreference,
      }),
      ...(patch.savouryPreference !== undefined && {
        savouryPreference: patch.savouryPreference,
      }),
      ...(patch.creaminessPreference !== undefined && {
        creaminessPreference: patch.creaminessPreference,
      }),
      ...(patch.explorationLevel !== undefined && {
        explorationLevel: patch.explorationLevel,
      }),
      ...(patch.adventureMode !== undefined && {
        adventureMode: patch.adventureMode,
      }),
      ...(patch.traditionPreference !== undefined && {
        traditionPreference: patch.traditionPreference,
      }),
      ...(patch.favouriteIngredients !== undefined && {
        favouriteIngredients: patch.favouriteIngredients,
      }),
      ...(patch.dislikedIngredients !== undefined && {
        dislikedIngredients: patch.dislikedIngredients,
      }),
      ...(patch.favouriteCategories !== undefined && {
        favouriteCategories: patch.favouriteCategories,
      }),
      ...(patch.inferredSpiceScore !== undefined && {
        inferredSpiceScore: patch.inferredSpiceScore,
      }),
      ...(patch.explicitFields !== undefined && {
        explicitFields: patch.explicitFields,
      }),
    };

    const row = await this.prisma.tasteProfile.upsert({
      where: { userId },
      create: {
        id: randomUUID(),
        userId,
        onboardingCompleted: patch.onboardingCompleted ?? false,
        spicePreference: patch.spicePreference ?? null,
        sweetnessPreference: patch.sweetnessPreference ?? null,
        tanginessPreference: patch.tanginessPreference ?? null,
        savouryPreference: patch.savouryPreference ?? null,
        creaminessPreference: patch.creaminessPreference ?? null,
        explorationLevel: patch.explorationLevel ?? 50,
        adventureMode: patch.adventureMode ?? AdventureMode.BALANCED,
        traditionPreference: patch.traditionPreference ?? null,
        favouriteIngredients: patch.favouriteIngredients ?? [],
        dislikedIngredients: patch.dislikedIngredients ?? [],
        favouriteCategories: patch.favouriteCategories ?? [],
        inferredSpiceScore: patch.inferredSpiceScore ?? null,
        explicitFields: patch.explicitFields ?? [],
      },
      update: data,
    });
    return this.mapProfile(row);
  }

  async listCuisinePrefs(userId: string): Promise<TasteCuisinePrefEntity[]> {
    const rows = await this.prisma.tasteCuisinePreference.findMany({
      where: { userId },
      orderBy: { preferenceScore: "desc" },
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      cuisine: r.cuisine,
      preferenceScore: toNum(r.preferenceScore) ?? 50,
      explicitScore: toNum(r.explicitScore),
      inferredScore: toNum(r.inferredScore) ?? 0,
      source: r.source as "EXPLICIT" | "INFERRED" | "HYBRID",
      updatedAt: r.updatedAt,
    }));
  }

  async upsertCuisinePref(
    userId: string,
    pref: {
      cuisine: string;
      preferenceScore: number;
      explicitScore: number | null;
      inferredScore: number;
      source: "EXPLICIT" | "INFERRED" | "HYBRID";
    },
  ): Promise<TasteCuisinePrefEntity> {
    const row = await this.prisma.tasteCuisinePreference.upsert({
      where: { userId_cuisine: { userId, cuisine: pref.cuisine } },
      create: {
        id: randomUUID(),
        userId,
        cuisine: pref.cuisine,
        preferenceScore: pref.preferenceScore,
        explicitScore: pref.explicitScore,
        inferredScore: pref.inferredScore,
        source: pref.source,
      },
      update: {
        preferenceScore: pref.preferenceScore,
        explicitScore: pref.explicitScore,
        inferredScore: pref.inferredScore,
        source: pref.source,
      },
    });
    return {
      id: row.id,
      userId: row.userId,
      cuisine: row.cuisine,
      preferenceScore: toNum(row.preferenceScore) ?? 50,
      explicitScore: toNum(row.explicitScore),
      inferredScore: toNum(row.inferredScore) ?? 0,
      source: row.source as "EXPLICIT" | "INFERRED" | "HYBRID",
      updatedAt: row.updatedAt,
    };
  }

  async deleteAllCuisinePrefs(userId: string): Promise<void> {
    await this.prisma.tasteCuisinePreference.deleteMany({ where: { userId } });
  }

  async listFeedback(userId: string, limit = 100): Promise<TasteFeedbackEntity[]> {
    const rows = await this.prisma.tasteFeedback.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        dish: {
          include: {
            restaurant: true,
          },
        },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      userId: r.userId,
      dishId: r.dishId,
      feedbackType: r.feedbackType,
      rating: r.rating,
      source: r.source,
      dedupeKey: r.dedupeKey,
      createdAt: r.createdAt,
      dish: r.dish
        ? {
            id: r.dish.id,
            name: r.dish.name,
            vegType: r.dish.vegType,
            jainFriendly: r.dish.jainFriendly,
            spiceLevel: r.dish.spiceLevel,
            price: r.dish.price.toFixed(2),
            restaurantId: r.dish.restaurantId,
            restaurantName: r.dish.restaurant.name,
            cuisine: r.dish.restaurant.cuisine,
            city: r.dish.restaurant.city,
          }
        : undefined,
    }));
  }

  async findFeedbackById(
    id: string,
    userId: string,
  ): Promise<TasteFeedbackEntity | null> {
    const row = await this.prisma.tasteFeedback.findFirst({
      where: { id, userId },
    });
    if (!row) return null;
    return {
      id: row.id,
      userId: row.userId,
      dishId: row.dishId,
      feedbackType: row.feedbackType,
      rating: row.rating,
      source: row.source,
      dedupeKey: row.dedupeKey,
      createdAt: row.createdAt,
    };
  }

  async findDishById(dishId: string): Promise<TasteCandidateDish | null> {
    const d = await this.prisma.dish.findUnique({
      where: { id: dishId },
      include: { restaurant: true },
    });
    if (!d) return null;
    return {
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: toAllergenArray(d.allergens),
      price: d.price.toFixed(2),
      prepMinutes: d.prepMinutes,
      rating: d.rating.toFixed(2),
      restaurant: {
        id: d.restaurant.id,
        name: d.restaurant.name,
        city: d.restaurant.city,
        cuisine: d.restaurant.cuisine,
        isOpen: d.restaurant.isOpen,
        rating: d.restaurant.rating.toFixed(2),
      },
    };
  }

  async upsertFeedback(input: {
    userId: string;
    dishId: string;
    feedbackType: TasteFeedbackType;
    rating: number | null;
    source: string;
    dedupeKey: string | null;
    replaceOppositeType?: TasteFeedbackType | null;
  }): Promise<TasteFeedbackEntity> {
    return this.prisma.$transaction(async (tx) => {
      if (input.replaceOppositeType) {
        await tx.tasteFeedback.deleteMany({
          where: {
            userId: input.userId,
            dishId: input.dishId,
            feedbackType: input.replaceOppositeType,
          },
        });
      }

      if (input.dedupeKey) {
        const existing = await tx.tasteFeedback.findUnique({
          where: { dedupeKey: input.dedupeKey },
        });
        if (existing) {
          const updated = await tx.tasteFeedback.update({
            where: { id: existing.id },
            data: {
              rating: input.rating,
              source: input.source,
              createdAt: new Date(),
            },
          });
          return {
            id: updated.id,
            userId: updated.userId,
            dishId: updated.dishId,
            feedbackType: updated.feedbackType,
            rating: updated.rating,
            source: updated.source,
            dedupeKey: updated.dedupeKey,
            createdAt: updated.createdAt,
          };
        }
      }

      const created = await tx.tasteFeedback.create({
        data: {
          id: randomUUID(),
          userId: input.userId,
          dishId: input.dishId,
          feedbackType: input.feedbackType,
          rating: input.rating,
          source: input.source,
          dedupeKey: input.dedupeKey,
        },
      });
      return {
        id: created.id,
        userId: created.userId,
        dishId: created.dishId,
        feedbackType: created.feedbackType,
        rating: created.rating,
        source: created.source,
        dedupeKey: created.dedupeKey,
        createdAt: created.createdAt,
      };
    });
  }

  async deleteFeedback(id: string, userId: string): Promise<boolean> {
    const res = await this.prisma.tasteFeedback.deleteMany({
      where: { id, userId },
    });
    return res.count > 0;
  }

  async deleteAllFeedback(userId: string): Promise<void> {
    await this.prisma.tasteFeedback.deleteMany({ where: { userId } });
  }

  async addHistory(
    userId: string,
    reason: string,
    snapshot: Record<string, unknown>,
  ): Promise<TasteProfileHistoryEntity> {
    const row = await this.prisma.tasteProfileHistory.create({
      data: {
        id: randomUUID(),
        userId,
        reason,
        profileSnapshot: snapshot as Prisma.InputJsonValue,
      },
    });
    return {
      id: row.id,
      userId: row.userId,
      reason: row.reason,
      profileSnapshot: snapshot,
      createdAt: row.createdAt,
    };
  }

  async countHistory(userId: string): Promise<number> {
    return this.prisma.tasteProfileHistory.count({ where: { userId } });
  }

  async listCandidateDishes(options: {
    city?: string;
    onlyOpen?: boolean;
    maxPrice?: number;
  }): Promise<TasteCandidateDish[]> {
    const where: Prisma.DishWhereInput = {};
    if (options.maxPrice !== undefined) {
      where.price = { lte: options.maxPrice };
    }
    const restaurantWhere: Prisma.RestaurantWhereInput = {};
    if (options.city) {
      restaurantWhere.city = { equals: options.city, mode: "insensitive" };
    }
    if (options.onlyOpen) {
      restaurantWhere.isOpen = true;
    }
    if (Object.keys(restaurantWhere).length > 0) {
      where.restaurant = restaurantWhere;
    }

    const rows = await this.prisma.dish.findMany({
      where,
      include: { restaurant: true },
      orderBy: { rating: "desc" },
      take: 600,
    });
    return rows.map((d) => ({
      id: d.id,
      restaurantId: d.restaurantId,
      name: d.name,
      vegType: d.vegType,
      jainFriendly: d.jainFriendly,
      spiceLevel: d.spiceLevel,
      allergens: toAllergenArray(d.allergens),
      price: d.price.toFixed(2),
      prepMinutes: d.prepMinutes,
      rating: d.rating.toFixed(2),
      restaurant: {
        id: d.restaurant.id,
        name: d.restaurant.name,
        city: d.restaurant.city,
        cuisine: d.restaurant.cuisine,
        isOpen: d.restaurant.isOpen,
        rating: d.restaurant.rating.toFixed(2),
      },
    }));
  }

  async listOrderedDishIds(
    userId: string,
  ): Promise<Array<{ dishId: string; cuisine: string; count: number }>> {
    const items = await this.prisma.orderItem.findMany({
      where: {
        order: {
          userId,
          status: { not: "CANCELLED" },
        },
      },
      include: {
        dish: {
          include: {
            restaurant: true,
          },
        },
      },
      take: 300,
    });
    const counts = new Map<string, { dishId: string; cuisine: string; count: number }>();
    for (const item of items) {
      const existing = counts.get(item.dishId);
      if (existing) {
        existing.count += item.quantity;
      } else {
        counts.set(item.dishId, {
          dishId: item.dishId,
          cuisine: item.dish.restaurant.cuisine,
          count: item.quantity,
        });
      }
    }
    return Array.from(counts.values());
  }
}

export class InMemoryTasteDnaRepository implements TasteDnaRepository {
  private profiles = new Map<string, TasteProfileEntity>();
  private cuisines = new Map<string, TasteCuisinePrefEntity[]>();
  private feedbacks = new Map<string, TasteFeedbackEntity[]>();
  private history = new Map<string, TasteProfileHistoryEntity[]>();
  private dishes: TasteCandidateDish[];
  private orders = new Map<string, Array<{ dishId: string; cuisine: string; count: number }>>();

  constructor(dishes: TasteCandidateDish[] = []) {
    this.dishes = dishes;
  }

  setDishes(dishes: TasteCandidateDish[]): void {
    this.dishes = dishes;
  }

  setOrders(userId: string, items: Array<{ dishId: string; cuisine: string; count: number }>): void {
    this.orders.set(userId, items);
  }

  async getProfile(userId: string): Promise<TasteProfileEntity | null> {
    return this.profiles.get(userId) ?? null;
  }

  async upsertProfile(
    userId: string,
    patch: Partial<Omit<TasteProfileEntity, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<TasteProfileEntity> {
    const existing = this.profiles.get(userId);
    const now = new Date();
    const next: TasteProfileEntity = {
      id: existing?.id ?? randomUUID(),
      userId,
      onboardingCompleted:
        patch.onboardingCompleted ?? existing?.onboardingCompleted ?? false,
      spicePreference:
        patch.spicePreference !== undefined
          ? patch.spicePreference
          : (existing?.spicePreference ?? null),
      sweetnessPreference:
        patch.sweetnessPreference !== undefined
          ? patch.sweetnessPreference
          : (existing?.sweetnessPreference ?? null),
      tanginessPreference:
        patch.tanginessPreference !== undefined
          ? patch.tanginessPreference
          : (existing?.tanginessPreference ?? null),
      savouryPreference:
        patch.savouryPreference !== undefined
          ? patch.savouryPreference
          : (existing?.savouryPreference ?? null),
      creaminessPreference:
        patch.creaminessPreference !== undefined
          ? patch.creaminessPreference
          : (existing?.creaminessPreference ?? null),
      explorationLevel:
        patch.explorationLevel ?? existing?.explorationLevel ?? 50,
      adventureMode:
        patch.adventureMode ?? existing?.adventureMode ?? AdventureMode.BALANCED,
      traditionPreference:
        patch.traditionPreference !== undefined
          ? patch.traditionPreference
          : (existing?.traditionPreference ?? null),
      favouriteIngredients:
        patch.favouriteIngredients ?? existing?.favouriteIngredients ?? [],
      dislikedIngredients:
        patch.dislikedIngredients ?? existing?.dislikedIngredients ?? [],
      favouriteCategories:
        patch.favouriteCategories ?? existing?.favouriteCategories ?? [],
      inferredSpiceScore:
        patch.inferredSpiceScore !== undefined
          ? patch.inferredSpiceScore
          : (existing?.inferredSpiceScore ?? null),
      explicitFields: patch.explicitFields ?? existing?.explicitFields ?? [],
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };
    this.profiles.set(userId, next);
    return next;
  }

  async listCuisinePrefs(userId: string): Promise<TasteCuisinePrefEntity[]> {
    return [...(this.cuisines.get(userId) ?? [])].sort(
      (a, b) => b.preferenceScore - a.preferenceScore,
    );
  }

  async upsertCuisinePref(
    userId: string,
    pref: {
      cuisine: string;
      preferenceScore: number;
      explicitScore: number | null;
      inferredScore: number;
      source: "EXPLICIT" | "INFERRED" | "HYBRID";
    },
  ): Promise<TasteCuisinePrefEntity> {
    const list = this.cuisines.get(userId) ?? [];
    const idx = list.findIndex((item) => item.cuisine === pref.cuisine);
    const entity: TasteCuisinePrefEntity = {
      id: idx >= 0 ? list[idx]!.id : randomUUID(),
      userId,
      ...pref,
      updatedAt: new Date(),
    };
    if (idx >= 0) {
      list[idx] = entity;
    } else {
      list.push(entity);
    }
    this.cuisines.set(userId, list);
    return entity;
  }

  async deleteAllCuisinePrefs(userId: string): Promise<void> {
    this.cuisines.delete(userId);
  }

  async listFeedback(userId: string, limit = 100): Promise<TasteFeedbackEntity[]> {
    return [...(this.feedbacks.get(userId) ?? [])]
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, limit);
  }

  async findFeedbackById(id: string, userId: string): Promise<TasteFeedbackEntity | null> {
    return (this.feedbacks.get(userId) ?? []).find((f) => f.id === id) ?? null;
  }

  async findDishById(dishId: string): Promise<TasteCandidateDish | null> {
    return this.dishes.find((d) => d.id === dishId) ?? null;
  }

  async upsertFeedback(input: {
    userId: string;
    dishId: string;
    feedbackType: TasteFeedbackType;
    rating: number | null;
    source: string;
    dedupeKey: string | null;
    replaceOppositeType?: TasteFeedbackType | null;
  }): Promise<TasteFeedbackEntity> {
    let list = this.feedbacks.get(input.userId) ?? [];
    if (input.replaceOppositeType) {
      list = list.filter(
        (f) => !(f.dishId === input.dishId && f.feedbackType === input.replaceOppositeType),
      );
    }
    const dish = this.dishes.find((d) => d.id === input.dishId);
    if (input.dedupeKey) {
      const existing = list.find((f) => f.dedupeKey === input.dedupeKey);
      if (existing) {
        existing.rating = input.rating;
        existing.source = input.source;
        existing.createdAt = new Date();
        this.feedbacks.set(input.userId, list);
        return existing;
      }
    }
    const created: TasteFeedbackEntity = {
      id: randomUUID(),
      userId: input.userId,
      dishId: input.dishId,
      feedbackType: input.feedbackType,
      rating: input.rating,
      source: input.source,
      dedupeKey: input.dedupeKey,
      createdAt: new Date(),
      dish: dish
        ? {
            id: dish.id,
            name: dish.name,
            vegType: dish.vegType,
            jainFriendly: dish.jainFriendly,
            spiceLevel: dish.spiceLevel,
            price: dish.price,
            restaurantId: dish.restaurantId,
            restaurantName: dish.restaurant.name,
            cuisine: dish.restaurant.cuisine,
            city: dish.restaurant.city,
          }
        : undefined,
    };
    list.push(created);
    this.feedbacks.set(input.userId, list);
    return created;
  }

  async deleteFeedback(id: string, userId: string): Promise<boolean> {
    const list = this.feedbacks.get(userId) ?? [];
    const next = list.filter((f) => f.id !== id);
    this.feedbacks.set(userId, next);
    return next.length < list.length;
  }

  async deleteAllFeedback(userId: string): Promise<void> {
    this.feedbacks.delete(userId);
  }

  async addHistory(
    userId: string,
    reason: string,
    snapshot: Record<string, unknown>,
  ): Promise<TasteProfileHistoryEntity> {
    const list = this.history.get(userId) ?? [];
    const entry: TasteProfileHistoryEntity = {
      id: randomUUID(),
      userId,
      reason,
      profileSnapshot: snapshot,
      createdAt: new Date(),
    };
    list.push(entry);
    this.history.set(userId, list);
    return entry;
  }

  async countHistory(userId: string): Promise<number> {
    return (this.history.get(userId) ?? []).length;
  }

  async listCandidateDishes(options: {
    city?: string;
    onlyOpen?: boolean;
    maxPrice?: number;
  }): Promise<TasteCandidateDish[]> {
    return this.dishes.filter((d) => {
      if (options.city && d.restaurant.city.toLowerCase() !== options.city.toLowerCase()) {
        return false;
      }
      if (options.onlyOpen && !d.restaurant.isOpen) return false;
      if (options.maxPrice !== undefined && Number(d.price) > options.maxPrice) {
        return false;
      }
      return true;
    });
  }

  async listOrderedDishIds(
    userId: string,
  ): Promise<Array<{ dishId: string; cuisine: string; count: number }>> {
    return this.orders.get(userId) ?? [];
  }
}
