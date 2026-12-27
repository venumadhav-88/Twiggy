import { Prisma, type PrismaClient, type VegType } from "@twiggy-genie/database";
import { toAllergenArray } from "../../shared/utils/validation.js";
import type {
  DishEntity,
  DishWithRestaurant,
  GlobalDishSearchFilter,
  MenuFilter,
} from "./menu.types.js";

export interface MenuRepository {
  getRestaurantMenu(
    restaurantId: string,
    filter: MenuFilter,
  ): Promise<{ items: DishEntity[]; total: number }>;
  findDishById(id: string): Promise<DishWithRestaurant | null>;
  searchDishes(
    filter: GlobalDishSearchFilter,
  ): Promise<{ items: DishWithRestaurant[]; total: number }>;
}

function mapDish(row: {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: Prisma.JsonValue;
  price: Prisma.Decimal;
  prepMinutes: number;
  rating: Prisma.Decimal;
}): DishEntity {
  return {
    id: row.id,
    restaurantId: row.restaurantId,
    name: row.name,
    vegType: row.vegType,
    jainFriendly: row.jainFriendly,
    spiceLevel: row.spiceLevel,
    allergens: toAllergenArray(row.allergens),
    price: row.price.toFixed(2),
    prepMinutes: row.prepMinutes,
    rating: row.rating.toFixed(2),
  };
}

function buildDishWhere(
  filter: MenuFilter,
  extra?: { restaurantId?: string; city?: string; onlyOpen?: boolean },
): Prisma.DishWhereInput {
  const andClauses: Prisma.DishWhereInput[] = [];

  if (extra?.restaurantId) {
    andClauses.push({ restaurantId: extra.restaurantId });
  }
  if (extra?.city || extra?.onlyOpen !== undefined) {
    const restaurantWhere: Prisma.RestaurantWhereInput = {};
    if (extra.city) {
      restaurantWhere.city = { equals: extra.city, mode: "insensitive" };
    }
    if (extra.onlyOpen !== undefined) restaurantWhere.isOpen = extra.onlyOpen;
    andClauses.push({ restaurant: restaurantWhere });
  }

  if (filter.vegType !== undefined) {
    andClauses.push({ vegType: filter.vegType });
  }
  if (filter.jainFriendly !== undefined) {
    andClauses.push({ jainFriendly: filter.jainFriendly });
  }
  if (filter.spiceLevel !== undefined) {
    andClauses.push({ spiceLevel: filter.spiceLevel });
  } else if (filter.maxSpiceLevel !== undefined) {
    andClauses.push({ spiceLevel: { lte: filter.maxSpiceLevel } });
  }

  if (filter.minPrice !== undefined || filter.maxPrice !== undefined) {
    const priceFilter: Prisma.DecimalFilter = {};
    if (filter.minPrice !== undefined) {
      priceFilter.gte = new Prisma.Decimal(filter.minPrice.toFixed(2));
    }
    if (filter.maxPrice !== undefined) {
      priceFilter.lte = new Prisma.Decimal(filter.maxPrice.toFixed(2));
    }
    andClauses.push({ price: priceFilter });
  }

  if (filter.search !== undefined) {
    andClauses.push({ name: { contains: filter.search, mode: "insensitive" } });
  }

  // Push allergen exclusions down to JSONB array checks (normalized lowercase).
  for (const allergen of filter.excludeAllergens) {
    andClauses.push({
      NOT: {
        allergens: {
          array_contains: allergen,
        },
      },
    });
  }

  return andClauses.length > 0 ? { AND: andClauses } : {};
}

export class PrismaMenuRepository implements MenuRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getRestaurantMenu(
    restaurantId: string,
    filter: MenuFilter,
  ): Promise<{ items: DishEntity[]; total: number }> {
    const where = buildDishWhere(filter, { restaurantId });
    const skip = (filter.page - 1) * filter.limit;
    const orderBy: Prisma.DishOrderByWithRelationInput[] = [
      { [filter.sortBy]: filter.sortOrder },
      { id: "asc" },
    ];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.dish.findMany({
        where,
        orderBy,
        skip,
        take: filter.limit,
        select: {
          id: true,
          restaurantId: true,
          name: true,
          vegType: true,
          jainFriendly: true,
          spiceLevel: true,
          allergens: true,
          price: true,
          prepMinutes: true,
          rating: true,
        },
      }),
      this.prisma.dish.count({ where }),
    ]);

    return {
      items: rows.map(mapDish),
      total,
    };
  }

  async findDishById(id: string): Promise<DishWithRestaurant | null> {
    const row = await this.prisma.dish.findUnique({
      where: { id },
      select: {
        id: true,
        restaurantId: true,
        name: true,
        vegType: true,
        jainFriendly: true,
        spiceLevel: true,
        allergens: true,
        price: true,
        prepMinutes: true,
        rating: true,
        restaurant: {
          select: {
            id: true,
            name: true,
            city: true,
            cuisine: true,
            isOpen: true,
            rating: true,
          },
        },
      },
    });
    if (!row) return null;

    return {
      ...mapDish(row),
      restaurant: {
        id: row.restaurant.id,
        name: row.restaurant.name,
        city: row.restaurant.city,
        cuisine: row.restaurant.cuisine,
        isOpen: row.restaurant.isOpen,
        rating: row.restaurant.rating.toFixed(2),
      },
    };
  }

  async searchDishes(
    filter: GlobalDishSearchFilter,
  ): Promise<{ items: DishWithRestaurant[]; total: number }> {
    const where = buildDishWhere(filter, {
      city: filter.city,
      onlyOpen: filter.onlyOpen,
    });
    const skip = (filter.page - 1) * filter.limit;
    const orderBy: Prisma.DishOrderByWithRelationInput[] = [
      { [filter.sortBy]: filter.sortOrder },
      { id: "asc" },
    ];

    const [rows, total] = await this.prisma.$transaction([
      this.prisma.dish.findMany({
        where,
        orderBy,
        skip,
        take: filter.limit,
        select: {
          id: true,
          restaurantId: true,
          name: true,
          vegType: true,
          jainFriendly: true,
          spiceLevel: true,
          allergens: true,
          price: true,
          prepMinutes: true,
          rating: true,
          restaurant: {
            select: {
              id: true,
              name: true,
              city: true,
              cuisine: true,
              isOpen: true,
              rating: true,
            },
          },
        },
      }),
      this.prisma.dish.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        ...mapDish(row),
        restaurant: {
          id: row.restaurant.id,
          name: row.restaurant.name,
          city: row.restaurant.city,
          cuisine: row.restaurant.cuisine,
          isOpen: row.restaurant.isOpen,
          rating: row.restaurant.rating.toFixed(2),
        },
      })),
      total,
    };
  }
}
